import { headers } from "next/headers";

const MAX_IP_LENGTH = 45;

function isValidIPv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) {
    return false;
  }

  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) {
      return false;
    }
    if (part.length > 1 && part.startsWith("0")) {
      return false;
    }
    const octet = Number(part);
    return octet >= 0 && octet <= 255;
  });
}

function isHexGroup(value: string): boolean {
  return /^[0-9a-fA-F]{1,4}$/.test(value);
}

function isValidIPv6(value: string): boolean {
  if (value.length > MAX_IP_LENGTH || !value.includes(":")) {
    return false;
  }

  let normalized = value;

  if (normalized.includes(".")) {
    const lastColon = normalized.lastIndexOf(":");
    if (lastColon < 0) {
      return false;
    }

    const ipv4 = normalized.slice(lastColon + 1);
    if (!isValidIPv4(ipv4)) {
      return false;
    }

    normalized = `${normalized.slice(0, lastColon + 1)}0:0`;
  }

  const firstCompression = normalized.indexOf("::");
  if (firstCompression !== -1 && firstCompression !== normalized.lastIndexOf("::")) {
    return false;
  }

  if (firstCompression !== -1) {
    const [left, right] = normalized.split("::");
    const leftParts = left.length > 0 ? left.split(":") : [];
    const rightParts = right.length > 0 ? right.split(":") : [];

    if (!leftParts.every(isHexGroup) || !rightParts.every(isHexGroup)) {
      return false;
    }

    return leftParts.length + rightParts.length <= 7;
  }

  const parts = normalized.split(":");
  return parts.length === 8 && parts.every(isHexGroup);
}

function isPlausibleIpLiteral(value: string): boolean {
  const candidate = value.trim();
  if (candidate.length === 0 || candidate.length > MAX_IP_LENGTH) {
    return false;
  }

  return isValidIPv4(candidate) || isValidIPv6(candidate);
}

// This is only trustworthy while the origin accepts traffic only from Cloudflare.
export async function getClientIp(): Promise<string | undefined> {
  const requestHeaders = await headers();

  const cfConnectingIp = requestHeaders.get("cf-connecting-ip")?.trim();
  if (cfConnectingIp) {
    return isPlausibleIpLiteral(cfConnectingIp) ? cfConnectingIp : undefined;
  }

  const forwardedFor = requestHeaders.get("x-forwarded-for");
  if (!forwardedFor) {
    return undefined;
  }

  const first = forwardedFor.split(",")[0]?.trim();
  if (!first) {
    return undefined;
  }

  return isPlausibleIpLiteral(first) ? first : undefined;
}

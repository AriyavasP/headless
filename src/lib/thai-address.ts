export type ThaiAddress = { subdistrict: string; district: string; province: string; postcode: string };
export type ThaiAddressField = "subdistrict" | "district" | "postcode";

let cachedPromise: Promise<ThaiAddress[]> | null = null;

export function resetThaiAddressCache() {
  cachedPromise = null;
}

export async function loadThaiAddresses(fetchImpl: typeof fetch = fetch): Promise<ThaiAddress[]> {
  if (!cachedPromise) {
    cachedPromise = fetchImpl('/data/th-address.json')
      .then(res => {
        if (!res.ok) throw new Error(`Failed to load addresses: ${res.status}`);
        return res.json();
      })
      .then((data: { p: string[]; d: [string, number][]; s: [string, number, string][] }) => {
        const provinces = data.p;
        const districts = data.d;
        const subdistricts = data.s;
        return subdistricts.map(([subdistrict, districtIndex, postcode]) => {
          const district = districts[districtIndex];
          const provinceIndex = district ? district[1] : -1;
          return {
            subdistrict,
            district: district ? district[0] : '',
            province: provinces[provinceIndex] ?? '',
            postcode,
          };
        });
      })
      .catch(() => {
        // clear cache so a later call retries
        resetThaiAddressCache();
        return [] as ThaiAddress[];
      });
  }
  return cachedPromise;
}

export function searchThaiAddresses(list: ThaiAddress[], field: ThaiAddressField, query: string, limit = 8): ThaiAddress[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  let normalized = trimmed;
  if (field === 'subdistrict') {
    normalized = trimmed.replace(/^(ตำบล|ต\.|แขวง)\s*/i, '');
  } else if (field === 'district') {
    normalized = trimmed.replace(/^(อำเภอ|อ\.|เขต)\s*/i, '');
  } else if (field === 'postcode') {
    // digits only
    normalized = trimmed.replace(/\D/g, '');
    if (normalized.length < 2) return [];
    return list.filter(addr => addr.postcode.startsWith(normalized)).slice(0, limit);
  }

  if (normalized.length < 2) return [];

  const startsWith: ThaiAddress[] = [];
  const includes: ThaiAddress[] = [];
  for (const addr of list) {
    const value = addr[field];
    if (value.startsWith(normalized)) {
      startsWith.push(addr);
    } else if (value.includes(normalized)) {
      includes.push(addr);
    }
  }
  return [...startsWith, ...includes].slice(0, limit);
}

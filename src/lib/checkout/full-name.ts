export type FullName = {
  firstName: string;
  lastName: string;
};

export function splitFullName(value: string): FullName | null {
  const tokens = value.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return null;

  const firstName = tokens[0];
  const lastName = tokens.slice(1).join(" ");
  if (firstName.length > 100 || lastName.length > 100) return null;

  return { firstName, lastName };
}

export function joinFullName(firstName: string, lastName: string): string {
  return [firstName.trim(), lastName.trim()].filter(Boolean).join(" ");
}

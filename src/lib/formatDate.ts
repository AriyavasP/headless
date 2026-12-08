const ISO_DATE_PREFIX = /^(\d{4})-(\d{2})-(\d{2})/;

export function formatPostDate(date: string): string {
  const match = date.match(ISO_DATE_PREFIX);

  if (match) {
    const [, year, month, day] = match;
    return `${day}/${month}/${year}`;
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "";
  }

  const day = String(parsed.getUTCDate()).padStart(2, "0");
  const month = String(parsed.getUTCMonth() + 1).padStart(2, "0");

  return `${day}/${month}/${parsed.getUTCFullYear()}`;
}

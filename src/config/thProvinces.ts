import { TH_PROVINCE_NAMES_EN } from "./thProvinceNamesEn";

const BANGKOK = {
  code: "TH-10",
  name: "กรุงเทพมหานคร",
};

const OTHER_TH_PROVINCES: { code: string; name: string }[] = [
  { code: "TH-37", name: "อำนาจเจริญ" },
  { code: "TH-15", name: "อ่างทอง" },
  { code: "TH-14", name: "พระนครศรีอยุธยา" },
  { code: "TH-38", name: "บึงกาฬ" },
  { code: "TH-31", name: "บุรีรัมย์" },
  { code: "TH-24", name: "ฉะเชิงเทรา" },
  { code: "TH-18", name: "ชัยนาท" },
  { code: "TH-36", name: "ชัยภูมิ" },
  { code: "TH-22", name: "จันทบุรี" },
  { code: "TH-50", name: "เชียงใหม่" },
  { code: "TH-57", name: "เชียงราย" },
  { code: "TH-20", name: "ชลบุรี" },
  { code: "TH-86", name: "ชุมพร" },
  { code: "TH-46", name: "กาฬสินธุ์" },
  { code: "TH-62", name: "กำแพงเพชร" },
  { code: "TH-71", name: "กาญจนบุรี" },
  { code: "TH-40", name: "ขอนแก่น" },
  { code: "TH-81", name: "กระบี่" },
  { code: "TH-52", name: "ลำปาง" },
  { code: "TH-51", name: "ลำพูน" },
  { code: "TH-42", name: "เลย" },
  { code: "TH-16", name: "ลพบุรี" },
  { code: "TH-58", name: "แม่ฮ่องสอน" },
  { code: "TH-44", name: "มหาสารคาม" },
  { code: "TH-49", name: "มุกดาหาร" },
  { code: "TH-26", name: "นครนายก" },
  { code: "TH-73", name: "นครปฐม" },
  { code: "TH-48", name: "นครพนม" },
  { code: "TH-30", name: "นครราชสีมา" },
  { code: "TH-60", name: "นครสวรรค์" },
  { code: "TH-80", name: "นครศรีธรรมราช" },
  { code: "TH-55", name: "น่าน" },
  { code: "TH-96", name: "นราธิวาส" },
  { code: "TH-39", name: "หนองบัวลำภู" },
  { code: "TH-43", name: "หนองคาย" },
  { code: "TH-12", name: "นนทบุรี" },
  { code: "TH-13", name: "ปทุมธานี" },
  { code: "TH-94", name: "ปัตตานี" },
  { code: "TH-82", name: "พังงา" },
  { code: "TH-93", name: "พัทลุง" },
  { code: "TH-56", name: "พะเยา" },
  { code: "TH-67", name: "เพชรบูรณ์" },
  { code: "TH-76", name: "เพชรบุรี" },
  { code: "TH-66", name: "พิจิตร" },
  { code: "TH-65", name: "พิษณุโลก" },
  { code: "TH-54", name: "แพร่" },
  { code: "TH-83", name: "ภูเก็ต" },
  { code: "TH-25", name: "ปราจีนบุรี" },
  { code: "TH-77", name: "ประจวบคีรีขันธ์" },
  { code: "TH-85", name: "ระนอง" },
  { code: "TH-70", name: "ราชบุรี" },
  { code: "TH-21", name: "ระยอง" },
  { code: "TH-45", name: "ร้อยเอ็ด" },
  { code: "TH-27", name: "สระแก้ว" },
  { code: "TH-47", name: "สกลนคร" },
  { code: "TH-11", name: "สมุทรปราการ" },
  { code: "TH-74", name: "สมุทรสาคร" },
  { code: "TH-75", name: "สมุทรสงคราม" },
  { code: "TH-19", name: "สระบุรี" },
  { code: "TH-91", name: "สตูล" },
  { code: "TH-17", name: "สิงห์บุรี" },
  { code: "TH-33", name: "ศรีสะเกษ" },
  { code: "TH-90", name: "สงขลา" },
  { code: "TH-64", name: "สุโขทัย" },
  { code: "TH-72", name: "สุพรรณบุรี" },
  { code: "TH-84", name: "สุราษฎร์ธานี" },
  { code: "TH-32", name: "สุรินทร์" },
  { code: "TH-63", name: "ตาก" },
  { code: "TH-92", name: "ตรัง" },
  { code: "TH-23", name: "ตราด" },
  { code: "TH-34", name: "อุบลราชธานี" },
  { code: "TH-41", name: "อุดรธานี" },
  { code: "TH-61", name: "อุทัยธานี" },
  { code: "TH-53", name: "อุตรดิตถ์" },
  { code: "TH-95", name: "ยะลา" },
  { code: "TH-35", name: "ยโสธร" },
];

export const TH_PROVINCES: { code: string; name: string }[] = [
  BANGKOK,
  ...OTHER_TH_PROVINCES.sort((a, b) => a.name.localeCompare(b.name, "th")),
];

const THAI_PROVINCE_NAME_BY_CODE = new Map<string, string>(
  TH_PROVINCES.map((province) => [province.code, province.name] as const),
);

const PROVINCE_CODE_BY_LOWER = new Map<string, string>(
  TH_PROVINCES.map((province) => [province.code.toLowerCase(), province.code] as const),
);

const THAI_PROVINCE_NAME_TO_CODE = new Map<string, string>(
  TH_PROVINCES.map((province) => [province.name, province.code] as const),
);

const ENGLISH_PROVINCE_NAME_TO_CODE = new Map<string, string>(
  Object.entries(TH_PROVINCE_NAMES_EN).map(
    ([code, name]) => [normalizeEnglishProvinceName(name), code] as const,
  ),
);

const BANGKOK_ALIAS_TO_CODE = new Map<string, string>([
  ["กรุงเทพ", "TH-10"],
  ["กรุงเทพฯ", "TH-10"],
  ["กรุงเทพมหานคร", "TH-10"],
]);

function normalizeEnglishProvinceName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function findProvinceCode(value: string | null | undefined): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const codeMatch = PROVINCE_CODE_BY_LOWER.get(trimmed.toLowerCase());
  if (codeMatch) {
    return codeMatch;
  }

  if (/^\d{2}$/.test(trimmed)) {
    const bareCode = PROVINCE_CODE_BY_LOWER.get(`th-${trimmed}`);
    if (bareCode) {
      return bareCode;
    }
  }

  const thaiMatch = THAI_PROVINCE_NAME_TO_CODE.get(trimmed);
  if (thaiMatch) {
    return thaiMatch;
  }

  const thaiWithoutPrefix = trimmed.replace(/^จังหวัด\s*/, "");
  if (thaiWithoutPrefix) {
    const prefixedThaiMatch = THAI_PROVINCE_NAME_TO_CODE.get(thaiWithoutPrefix);
    if (prefixedThaiMatch) {
      return prefixedThaiMatch;
    }
  }

  const englishMatch = ENGLISH_PROVINCE_NAME_TO_CODE.get(normalizeEnglishProvinceName(trimmed));
  if (englishMatch) {
    return englishMatch;
  }

  return BANGKOK_ALIAS_TO_CODE.get(trimmed) ?? "";
}

export function provinceDisplayName(value: string | null | undefined): string {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  const code = findProvinceCode(trimmed);
  if (code) {
    return THAI_PROVINCE_NAME_BY_CODE.get(code) ?? trimmed;
  }

  return trimmed;
}

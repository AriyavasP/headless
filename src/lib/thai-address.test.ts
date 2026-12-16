import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  loadThaiAddresses,
  resetThaiAddressCache,
  searchThaiAddresses,
  ThaiAddress,
  ThaiAddressField,
} from "./thai-address";

describe("loadThaiAddresses", () => {
  beforeEach(() => {
    resetThaiAddressCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps data shape correctly", async () => {
    const mockData = {
      p: ["กรุงเทพมหานคร", "นนทบุรี"],
      d: [
        ["เขตบางกอกน้อย", 0],
        ["อำเภอเมืองนนทบุรี", 1],
      ],
      s: [
        ["บางขุนนนท์", 0, "10700"],
        ["สวนใหญ่", 1, "11000"],
      ],
    };

    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    });

    const addresses = await loadThaiAddresses(fakeFetch as unknown as typeof fetch);
    expect(addresses).toHaveLength(2);
    expect(addresses[0]).toEqual({
      subdistrict: "บางขุนนนท์",
      district: "เขตบางกอกน้อย",
      province: "กรุงเทพมหานคร",
      postcode: "10700",
    });
    expect(addresses[1]).toEqual({
      subdistrict: "สวนใหญ่",
      district: "อำเภอเมืองนนทบุรี",
      province: "นนทบุรี",
      postcode: "11000",
    });
  });

  it("caches the promise and does not refetch on subsequent calls", async () => {
    const mockData = {
      p: ["กรุงเทพมหานคร"],
      d: [["เขตบางกอกน้อย", 0]],
      s: [["บางขุนนนท์", 0, "10700"]],
    };
    const fakeFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    });

    const p1 = loadThaiAddresses(fakeFetch as unknown as typeof fetch);
    const p2 = loadThaiAddresses(fakeFetch as unknown as typeof fetch);
    await Promise.all([p1, p2]);

    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });

  it("resolves [] and clears cache on failure so later call retries", async () => {
    const failingFetch = vi.fn().mockRejectedValue(new Error("network error"));
    const result1 = await loadThaiAddresses(failingFetch as unknown as typeof fetch);
    expect(result1).toEqual([]);

    const mockData = {
      p: ["กรุงเทพมหานคร"],
      d: [["เขตบางกอกน้อย", 0]],
      s: [["บางขุนนนท์", 0, "10700"]],
    };
    const successFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockData,
    });

    const result2 = await loadThaiAddresses(successFetch as unknown as typeof fetch);
    expect(result2).toHaveLength(1);
    expect(successFetch).toHaveBeenCalledTimes(1);
  });
});

describe("searchThaiAddresses", () => {
  const testData: ThaiAddress[] = [
    { subdistrict: "บางขุนนนท์", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
    { subdistrict: "บางขุนศรี", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
    { subdistrict: "บางยี่ขัน", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
    { subdistrict: "สวนใหญ่", district: "อำเภอเมืองนนทบุรี", province: "นนทบุรี", postcode: "11000" },
    { subdistrict: "บางเขน", district: "เขตหลักสี่", province: "กรุงเทพมหานคร", postcode: "10210" },
  ];

  it("returns empty for empty query", () => {
    expect(searchThaiAddresses(testData, "subdistrict", "")).toEqual([]);
    expect(searchThaiAddresses(testData, "district", "   ")).toEqual([]);
    expect(searchThaiAddresses(testData, "postcode", "")).toEqual([]);
  });

  it("postcode: digits only, at least 2 digits, prefix match", () => {
    expect(searchThaiAddresses(testData, "postcode", "10")).toEqual([
      testData[0],
      testData[1],
      testData[2],
      testData[4],
    ]);
    expect(searchThaiAddresses(testData, "postcode", "1")).toEqual([]);
    expect(searchThaiAddresses(testData, "postcode", "107")).toEqual([testData[0], testData[1], testData[2]]);
    expect(searchThaiAddresses(testData, "postcode", "abc1")).toEqual([]); // after digit extraction: "1", fewer than 2 digits
    expect(searchThaiAddresses(testData, "postcode", "1a0")).toEqual([
      testData[0],
      testData[1],
      testData[2],
      testData[4],
    ]);
  });

  it("subdistrict: strips leading prefixes, at least 2 characters, startsWith before includes", () => {
    const data: ThaiAddress[] = [
      { subdistrict: "บางขุนนนท์", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
      { subdistrict: "บางขุนศรี", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
      { subdistrict: "แขวงบางยี่ขัน", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
      { subdistrict: "ตำบลบางขุนนนท์", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
      { subdistrict: "บางเขน", district: "เขตหลักสี่", province: "กรุงเทพมหานคร", postcode: "10210" },
    ];
    // query "บางขุน" -> should match the ones that start with "บางขุน" after stripping
    expect(searchThaiAddresses(data, "subdistrict", "บางขุน")).toEqual([
      data[0],
      data[1],
      data[3],
    ]);
    // query "ตำบลบางขุน" -> strips prefix, same
    expect(searchThaiAddresses(data, "subdistrict", "ตำบลบางขุน")).toEqual([
      data[0],
      data[1],
      data[3],
    ]);
    // query "ต.บางขุน" -> same
    expect(searchThaiAddresses(data, "subdistrict", "ต.บางขุน")).toEqual([
      data[0],
      data[1],
      data[3],
    ]);
    // query "แขวงบาง" -> strips, startsWith "บาง" -> all except "บางเขน"? Actually "บางเขน" starts with "บาง" too, so included.
    // We'll test includes: query "ขุน" -> matches those containing "ขุน" but not starting.
    const result = searchThaiAddresses(data, "subdistrict", "ขุน");
    expect(result).toEqual([
      data[0],
      data[1],
      data[3],
    ]); // they all start with "บางขุน", so startsWith, no includes-only.
    // Test includes-only: query "ยี่" -> only data[2] includes "ยี่" but not startsWith.
    expect(searchThaiAddresses(data, "subdistrict", "ยี่")).toEqual([data[2]]);
    // Test too short: query "บ" -> empty
    expect(searchThaiAddresses(data, "subdistrict", "บ")).toEqual([]);
  });

  it("district: strips leading prefixes, startsWith before includes, limit", () => {
    const data: ThaiAddress[] = [
      { subdistrict: "a", district: "อำเภอเมืองนนทบุรี", province: "นนทบุรี", postcode: "11000" },
      { subdistrict: "b", district: "อ.เมืองนนทบุรี", province: "นนทบุรี", postcode: "11000" },
      { subdistrict: "c", district: "บางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
      { subdistrict: "d", district: "บางกอกใหญ่", province: "กรุงเทพมหานคร", postcode: "10600" },
      { subdistrict: "e", district: "เขตบางกอกน้อย", province: "กรุงเทพมหานคร", postcode: "10700" },
    ];
    // query "เมือง" -> should match districts containing "เมือง" but only those with prefix stripped.
    // data[0] and data[1] after stripping become "เมืองนนทบุรี", both start with "เมือง".
    expect(searchThaiAddresses(data, "district", "เมือง")).toEqual([data[0], data[1]]);
    // query "อำเภอเมือง" -> same
    expect(searchThaiAddresses(data, "district", "อำเภอเมือง")).toEqual([data[0], data[1]]);
    // query "เขตบางกอก" -> strips, starts with "บางกอก" -> data[2], data[3], data[4] (since data[4] no prefix but starts with "บางกอก").
    expect(searchThaiAddresses(data, "district", "เขตบางกอก")).toEqual([data[2], data[3], data[4]]);
    // includes-only: query "น้อย" -> data[2] and data[4] include "น้อย" but not start (data[2] starts with "เขตบางกอก", after strip becomes "บางกอกน้อย" so starts with "บางกอก" not "น้อย", data[4] starts with "บางกอก"). Actually data[2] after stripping becomes "บางกอกน้อย" which starts with "บางกอก", not "น้อย". data[4] is "บางกอกน้อย" also. So both include "น้อย" but neither starts with "น้อย". So they should appear in includes group.
    expect(searchThaiAddresses(data, "district", "น้อย")).toEqual([data[2], data[4]]);
    // limit: query "บาง" should match all three that contain "บาง" after stripping? data[2], data[3], data[4] all start with "บางกอก" or "บางกอกใหญ่"? Actually data[3] after strip "เขตบางกอกใหญ่" -> "บางกอกใหญ่", starts with "บาง". data[4] starts with "บาง". So 3 results. limit 2.
    expect(searchThaiAddresses(data, "district", "บาง", 2)).toEqual([data[2], data[3]]);
  });

  it("stable ordering within each group", () => {
    const data: ThaiAddress[] = [
      { subdistrict: "aabb", district: "d1", province: "p1", postcode: "1" },
      { subdistrict: "aa", district: "d2", province: "p2", postcode: "2" },
      { subdistrict: "bbaa", district: "d3", province: "p3", postcode: "3" },
      { subdistrict: "bb", district: "d4", province: "p4", postcode: "4" },
    ];
    // query "aa" -> startsWith: aabb, aa; includes: bbaa. Order should be aabb, aa, bbaa.
    expect(searchThaiAddresses(data, "subdistrict", "aa")).toEqual([data[0], data[1], data[2]]);
    // query "bb" -> startsWith: bbaa, bb; includes: aabb. Order should be bbaa, bb, aabb.
    expect(searchThaiAddresses(data, "subdistrict", "bb")).toEqual([data[2], data[3], data[0]]);
  });
});

import { describe, expect, it } from "vitest";
import { classifyProductFilter, countByProductFilter, filterProducts } from "./product-filter";
import type { PartnerProductSummary } from "./types";

const item = (overrides: Partial<PartnerProductSummary>): PartnerProductSummary => ({
  id: 1,
  categoryId: 10,
  name: "기본 상품",
  price: 10000,
  stockQuantity: 5,
  thumbnailUrl: null,
  status: "DRAFT",
  submissionId: null,
  submissionStatus: null,
  submissionUpdatedAt: null,
  ...overrides,
});

describe("classifyProductFilter (#55)", () => {
  it("실제 ProductStatus / SubmissionStatus 를 정확한 탭으로 분류한다", () => {
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: null })).toBe("DRAFT");
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: "DRAFT" })).toBe("DRAFT");
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: "SUBMITTED" })).toBe("IN_REVIEW");
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: "VALIDATING" })).toBe("IN_REVIEW");
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: "IN_REVIEW" })).toBe("IN_REVIEW");
    expect(classifyProductFilter({ status: "DRAFT", submissionStatus: "NEEDS_FIX" })).toBe("NEEDS_FIX");
    expect(classifyProductFilter({ status: "LIVE", submissionStatus: "LIVE" })).toBe("LIVE");
    expect(classifyProductFilter({ status: "PAUSED", submissionStatus: "PAUSED" })).toBe("PAUSED");
    expect(classifyProductFilter({ status: "ARCHIVED", submissionStatus: "PAUSED" })).toBe("ARCHIVED");
  });
});

describe("countByProductFilter (#55)", () => {
  it("각 상태 버킷 개수의 합이 전체 개수와 같다", () => {
    const items = [
      item({ id: 1, status: "DRAFT", submissionStatus: null }),
      item({ id: 2, status: "DRAFT", submissionStatus: "IN_REVIEW" }),
      item({ id: 3, status: "DRAFT", submissionStatus: "NEEDS_FIX" }),
      item({ id: 4, status: "LIVE", submissionStatus: "LIVE" }),
      item({ id: 5, status: "PAUSED", submissionStatus: "PAUSED" }),
      item({ id: 6, status: "ARCHIVED", submissionStatus: null }),
    ];
    expect(countByProductFilter(items)).toEqual({
      ALL: 6,
      DRAFT: 1,
      IN_REVIEW: 1,
      NEEDS_FIX: 1,
      LIVE: 1,
      PAUSED: 1,
      ARCHIVED: 1,
    });
  });
});

describe("filterProducts (#55)", () => {
  const items = [
    item({ id: 101, name: "Organic Green Tea", status: "LIVE", submissionStatus: "LIVE", sku: "TEA-001" }),
    item({ id: 102, name: "세라믹 머그컵", status: "DRAFT", submissionStatus: "NEEDS_FIX" }),
    item({ id: 103, name: "스테인리스 텀블러", status: "DRAFT", submissionStatus: "IN_REVIEW" }),
  ];

  it("상태 필터와 검색어(대소문자 무시·상품번호·SKU)를 함께 적용한다", () => {
    expect(filterProducts(items, "ALL", "  green  ").map((p) => p.id)).toEqual([101]);
    expect(filterProducts(items, "ALL", "102").map((p) => p.id)).toEqual([102]);
    expect(filterProducts(items, "ALL", "tea-001").map((p) => p.id)).toEqual([101]);
    expect(filterProducts(items, "NEEDS_FIX", "머그").map((p) => p.id)).toEqual([102]);
    expect(filterProducts(items, "LIVE", "머그")).toEqual([]);
  });
});

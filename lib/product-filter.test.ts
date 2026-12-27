import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyProductFilter,
  countByProductFilter,
  lastListSearch,
  parseListQuery,
  rememberListSearch,
  toApiSearch,
  toListSearch,
} from "./product-filter";

afterEach(() => vi.unstubAllGlobals());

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

describe("countByProductFilter (#53)", () => {
  it("상태별 건수를 탭별로 합치고, 탭의 합은 전체와 같다", () => {
    expect(
      countByProductFilter([
        { status: "DRAFT", submissionStatus: null, count: 2 },
        { status: "DRAFT", submissionStatus: "SUBMITTED", count: 1 },
        { status: "DRAFT", submissionStatus: "IN_REVIEW", count: 3 },
        { status: "DRAFT", submissionStatus: "NEEDS_FIX", count: 1 },
        { status: "LIVE", submissionStatus: "LIVE", count: 120 },
        { status: "LIVE", submissionStatus: null, count: 9 },
      ]),
    ).toEqual({ ALL: 136, DRAFT: 2, IN_REVIEW: 4, NEEDS_FIX: 1, LIVE: 129, PAUSED: 0, ARCHIVED: 0 });
  });
});

describe("목록 조건 ↔ 주소 (#53)", () => {
  it("기본값은 주소에 적지 않고, 적은 조건은 그대로 읽힌다", () => {
    expect(toListSearch({ status: "ALL", q: "", page: 1 })).toBe("");
    const query = { status: "NEEDS_FIX", q: "면 100%&_", page: 3 } as const;
    expect(parseListQuery(new URLSearchParams(toListSearch(query)))).toEqual(query);
  });

  it.each(["?status=WRONG&page=0", "?page=-1", "?page=abc", "?page=99999999999"])("잘못된 주소는 기본값: %s", (search) =>
    expect(parseListQuery(new URLSearchParams(search))).toEqual({ status: "ALL", q: "", page: 1 }),
  );
});

describe("toApiSearch (#53)", () => {
  const api = (q: Parameters<typeof toApiSearch>[0]) => Object.fromEntries(new URLSearchParams(toApiSearch(q)));

  it("쪽 번호는 0부터, 한 쪽 50개", () =>
    expect(api({ status: "ALL", q: "크림", page: 2 })).toEqual({ page: "1", size: "50", q: "크림" }));

  it("작성 중 상품은 검수 상태로 세 탭에 빠짐없이, 겹치지 않게 나뉜다", () => {
    const parts = (["DRAFT", "IN_REVIEW", "NEEDS_FIX"] as const).map((status) => api({ status, q: "", page: 1 }));
    expect(parts.map((p) => p.status)).toEqual(["DRAFT", "DRAFT", "DRAFT"]);
    expect(parts.map((p) => p.submissionStatus)).toEqual([
      "NONE,DRAFT,LIVE,PAUSED",
      "SUBMITTED,VALIDATING,IN_REVIEW",
      "NEEDS_FIX",
    ]);
  });

  it("판매 상태 탭은 상품 상태만 본다", () =>
    expect(api({ status: "PAUSED", q: "", page: 1 })).toEqual({ page: "0", size: "50", status: "PAUSED" }));
});

describe("보던 조건 기억", () => {
  it("저장소를 못 쓰면 빈 조건", () => {
    rememberListSearch("?status=LIVE");
    expect(lastListSearch()).toBe("?status=LIVE");
    vi.stubGlobal("sessionStorage", {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    });
    expect(() => rememberListSearch("?q=a")).not.toThrow();
    expect(lastListSearch()).toBe("");
  });
});

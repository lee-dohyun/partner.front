import { isReviewInProgress } from "./labels";
import type { PartnerProductCount, PartnerProductSummary, SubmissionStatus } from "./types";

/**
 * `/partner/products` 상태 필터 탭 키.
 * product.api 의 실제 `ProductStatus` / `SubmissionStatus` enum 값에 1:1 로 대응한다
 * (백엔드에는 별도의 `REJECTED` 상태가 없고, 보완 요청/반려 역할은 `SubmissionStatus.NEEDS_FIX` 다).
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export type ProductFilterKey =
  | "ALL"
  | "DRAFT"
  | "IN_REVIEW"
  | "NEEDS_FIX"
  | "LIVE"
  | "PAUSED"
  | "ARCHIVED";

export const PRODUCT_FILTER_TABS: readonly { key: ProductFilterKey; label: string }[] = [
  { key: "ALL", label: "전체" },
  { key: "DRAFT", label: "작성 중" },
  { key: "IN_REVIEW", label: "심사 중" },
  { key: "NEEDS_FIX", label: "보완 필요" },
  { key: "LIVE", label: "판매 중" },
  { key: "PAUSED", label: "판매 중지" },
  { key: "ARCHIVED", label: "보관" },
];

/**
 * 상품 한 건을 정확히 하나의 상태 필터 버킷에 분류한다.
 * 검수 진행 중·보완 필요 상품은 DB 상 `status === "DRAFT"` 인 채로 `submissionStatus` 만 바뀌므로,
 * 파트너가 "어디서 멈췄나"를 놓치지 않도록 `DRAFT` 안에서 검수 상태로 세분화한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export function classifyProductFilter(
  product: Pick<PartnerProductSummary, "status" | "submissionStatus">,
): Exclude<ProductFilterKey, "ALL"> {
  if (product.status === "LIVE") return "LIVE";
  if (product.status === "PAUSED") return "PAUSED";
  if (product.status === "ARCHIVED") return "ARCHIVED";
  if (product.submissionStatus === "NEEDS_FIX") return "NEEDS_FIX";
  if (isReviewInProgress(product.submissionStatus)) return "IN_REVIEW";
  return "DRAFT";
}

/** 서버가 준 상태별 건수를 탭별 건수로 합친다. */
export function countByProductFilter(rows: readonly PartnerProductCount[]): Record<ProductFilterKey, number> {
  const counts: Record<ProductFilterKey, number> = {
    ALL: 0,
    DRAFT: 0,
    IN_REVIEW: 0,
    NEEDS_FIX: 0,
    LIVE: 0,
    PAUSED: 0,
    ARCHIVED: 0,
  };
  for (const row of rows) {
    counts.ALL += row.count;
    counts[classifyProductFilter(row)] += row.count;
  }
  return counts;
}

/** 한 쪽에 보이는 상품 수. product.api 의 상한과 같다. */
export const PAGE_SIZE = 50;

/** 목록 조건. 화면 주소에 그대로 남는다. page 는 1부터. */
export type ProductListQuery = { status: ProductFilterKey; q: string; page: number };

/** 주소에서 조건을 읽는다. 모르는 값은 기본값으로 본다. */
export function parseListQuery(params: Pick<URLSearchParams, "get">): ProductListQuery {
  const status = PRODUCT_FILTER_TABS.find((t) => t.key === params.get("status"))?.key ?? "ALL";
  const rawPage = params.get("page") ?? "";
  const page = /^[1-9]\d{0,6}$/.test(rawPage) ? Number(rawPage) : 1;
  return { status, q: (params.get("q") ?? "").trim(), page };
}

/** 조건을 주소 뒷부분으로. 기본값은 적지 않는다. */
export function toListSearch({ status, q, page }: ProductListQuery): string {
  const sp = new URLSearchParams();
  if (status !== "ALL") sp.set("status", status);
  if (q) sp.set("q", q);
  if (page > 1) sp.set("page", String(page));
  const search = sp.toString();
  return search && `?${search}`;
}

const ALL_SUBMISSION_STATUSES: readonly SubmissionStatus[] = [
  "DRAFT", "SUBMITTED", "VALIDATING", "NEEDS_FIX", "IN_REVIEW", "LIVE", "PAUSED",
];

/**
 * 조건을 product.api 요청으로. 작성 중·심사 중·보완 필요 탭은 셋 다 상품 상태가 DRAFT 이고 검수 상태로 갈린다 —
 * 어느 검수 상태가 어느 탭인지는 classifyProductFilter 하나로 정한다. NONE 은 제출 이력 없음.
 */
export function toApiSearch({ status, q, page }: ProductListQuery): string {
  const sp = new URLSearchParams({ page: String(page - 1), size: String(PAGE_SIZE) });
  if (q) sp.set("q", q);
  if (status === "LIVE" || status === "PAUSED" || status === "ARCHIVED") {
    sp.set("status", status);
  } else if (status !== "ALL") {
    sp.set("status", "DRAFT");
    const submissionStatuses = [null, ...ALL_SUBMISSION_STATUSES]
      .filter((s) => classifyProductFilter({ status: "DRAFT", submissionStatus: s }) === status)
      .map((s) => s ?? "NONE");
    sp.set("submissionStatus", submissionStatuses.join(","));
  }
  return `?${sp}`;
}

const LAST_SEARCH_KEY = "partner.products.search";

/** 상품 화면의 「← 내 상품」이 보던 조건으로 돌아가도록 기억한다. 저장소를 못 쓰면 조건 없는 목록으로 간다. */
export function rememberListSearch(search: string): void {
  try {
    sessionStorage.setItem(LAST_SEARCH_KEY, search);
  } catch {
    // 저장소가 막힌 브라우저 — 기억하지 않을 뿐이다.
  }
}

export function lastListSearch(): string {
  try {
    return sessionStorage.getItem(LAST_SEARCH_KEY) ?? "";
  } catch {
    return "";
  }
}

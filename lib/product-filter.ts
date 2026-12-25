import { isReviewInProgress } from "./labels";
import type { PartnerProductSummary } from "./types";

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

/**
 * 상태 필터 탭별 건수를 한 번의 순회로 계산한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export function countByProductFilter(
  items: readonly Pick<PartnerProductSummary, "status" | "submissionStatus">[],
): Record<ProductFilterKey, number> {
  const counts: Record<ProductFilterKey, number> = {
    ALL: items.length,
    DRAFT: 0,
    IN_REVIEW: 0,
    NEEDS_FIX: 0,
    LIVE: 0,
    PAUSED: 0,
    ARCHIVED: 0,
  };
  for (const item of items) {
    counts[classifyProductFilter(item)] += 1;
  }
  return counts;
}

/**
 * 상태 탭과 검색어(상품명·상품번호·옵션 확장용 SKU)로 내 상품 목록을 클라이언트 필터링한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export function filterProducts(
  items: readonly PartnerProductSummary[],
  statusFilter: ProductFilterKey,
  keyword: string,
): PartnerProductSummary[] {
  const normalized = keyword.trim().toLowerCase();
  return items.filter((item) => {
    if (statusFilter !== "ALL" && classifyProductFilter(item) !== statusFilter) {
      return false;
    }
    if (!normalized) {
      return true;
    }
    const nameMatch = item.name.toLowerCase().includes(normalized);
    const idMatch = String(item.id).includes(normalized);
    const skuMatch = item.sku ? item.sku.toLowerCase().includes(normalized) : false;
    return nameMatch || idMatch || skuMatch;
  });
}

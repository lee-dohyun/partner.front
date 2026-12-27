/**
 * BFF 가 product.api `/api/partner/**` 로 중계해도 되는 요청 목록(allow-list).
 *
 * catch-all 라우트가 받은 경로를 그대로 넘기면, 나중에 product.api 에 파트너용이 아닌 경로가
 * `/api/partner` 아래 생기는 순간 그것까지 외부에 열린다. 그래서 화면이 실제로 쓰는 조합만 연다.
 */
const ID = "[1-9]\\d{0,18}";
const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

const RULES: ReadonlyArray<readonly [string, RegExp]> = [
  ["GET", /^products$/],
  ["POST", /^products$/],
  // 상태별 상품 수(#53)
  ["GET", /^products\/counts$/],
  ["GET", new RegExp(`^products/${ID}$`)],
  ["PUT", new RegExp(`^products/${ID}$`)],
  ["DELETE", new RegExp(`^products/${ID}$`)],
  ["PATCH", new RegExp(`^products/${ID}/status$`)],
  ["GET", new RegExp(`^products/${ID}/attributes$`)],
  ["PUT", new RegExp(`^products/${ID}/attributes$`)],
  ["GET", new RegExp(`^products/${ID}/submission$`)],
  ["POST", new RegExp(`^products/${ID}/submission$`)],
  ["GET", new RegExp(`^categories/${ID}/requirement$`)],
  // 판매 정책(product.api#79)
  ["GET", new RegExp(`^products/${ID}/policy$`)],
  ["PUT", new RegExp(`^products/${ID}/policy$`)],
  // 옵션 구성·SKU 수정(partner.front#11, product.api#80)
  ["PUT", new RegExp(`^products/${ID}/options$`)],
  ["PUT", new RegExp(`^products/${ID}/variants/${ID}$`)],
  // LIVE/PAUSED 재고 전용 수정(gateway#464)
  ["PATCH", new RegExp(`^products/${ID}/variants/${ID}/stock$`)],
  // 상품 Q&A(gateway#461)
  ["GET", /^questions$/],
  ["PUT", new RegExp(`^questions/${UUID}/answer$`)],
  // 리뷰 조회·공식 답글(gateway#465)
  ["GET", /^reviews$/],
  ["PUT", new RegExp(`^reviews/${ID}/reply$`)],
  ["DELETE", new RegExp(`^reviews/${ID}/reply$`)],
];

export function isAllowed(method: string, path: string): boolean {
  return RULES.some(([m, re]) => m === method && re.test(path));
}

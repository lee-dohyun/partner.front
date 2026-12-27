"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Button, Dialog, EmptyState, Input, Pagination, Table, Tag, Toast } from "@posselect/ui";
import { PRODUCT_STATUS, SUBMISSION_STATUS, formatWon, isReviewInProgress } from "@/lib/labels";
import {
  PAGE_SIZE,
  PRODUCT_FILTER_TABS,
  countByProductFilter,
  parseListQuery,
  rememberListSearch,
  toApiSearch,
  toListSearch,
  type ProductFilterKey,
  type ProductListQuery,
} from "@/lib/product-filter";
import type { PartnerProductCount, PartnerProductSummary } from "@/lib/types";

const SEARCH_DELAY_MS = 300;

/** 조건을 주소에 적는다. 서버 왕복 없이 useSearchParams 가 따라온다. */
function writeUrl(query: ProductListQuery, mode: "push" | "replace") {
  const url = `${window.location.pathname}${toListSearch(query)}`;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

type ConfirmAction =
  | { kind: "PAUSE"; product: PartnerProductSummary }
  | { kind: "RESUME"; product: PartnerProductSummary }
  | { kind: "DELETE"; product: PartnerProductSummary };

/**
 * 파트너센터 「내 상품」 목록 화면.
 * 검색·상태 거르기·쪽 나누기는 서버가 하고(#53), 조건은 주소에 남는다. LIVE 판매 중지/재개·DRAFT 삭제를 제공한다.
 */
export default function ProductList() {
  const searchParams = useSearchParams();
  const query = parseListQuery(searchParams);
  const { status: statusFilter, q, page } = query;
  const [result, setResult] = useState<{ search: string; items: PartnerProductSummary[]; total: number } | null>(null);
  const [counts, setCounts] = useState<Record<ProductFilterKey, number> | null>(null);
  const [errorFor, setErrorFor] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [keyword, setKeyword] = useState(q);
  const [confirmTarget, setConfirmTarget] = useState<ConfirmAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // 뒤로 가기·메뉴 이동으로 주소의 검색어가 바뀌면 입력칸도 맞춘다. 입력 중에 우리가 적은 값이면 그대로 둔다.
  const [knownQ, setKnownQ] = useState(q);
  const [writtenQ, setWrittenQ] = useState(q);
  if (q !== knownQ) {
    setKnownQ(q);
    if (q !== writtenQ) {
      setWrittenQ(q);
      setKeyword(q);
    }
  }

  const apiSearch = toApiSearch(query);
  const loading = result?.search !== apiSearch && errorFor !== apiSearch;

  useEffect(() => {
    rememberListSearch(toListSearch({ status: statusFilter, q, page }));
  }, [statusFilter, q, page]);

  useEffect(() => {
    let stale = false;
    fetch(`/api/partner/products${apiSearch}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const items = (await res.json()) as PartnerProductSummary[];
        if (stale) return;
        setResult({ search: apiSearch, items, total: Number(res.headers.get("X-Total-Count") ?? items.length) });
        setErrorFor(null);
      })
      .catch(() => {
        if (!stale) setErrorFor(apiSearch);
      });
    return () => {
      stale = true;
    };
  }, [apiSearch, reloadKey]);

  // 탭 옆 숫자. 못 받아도 목록은 쓸 수 있으므로 숫자만 뺀다.
  useEffect(() => {
    let stale = false;
    fetch("/api/partner/products/counts", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows: PartnerProductCount[] | null) => {
        if (!stale) setCounts(rows && countByProductFilter(rows));
      })
      .catch(() => {
        if (!stale) setCounts(null);
      });
    return () => {
      stale = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    const next = keyword.trim();
    if (next === q) return;
    const timer = window.setTimeout(() => {
      setWrittenQ(next);
      writeUrl({ status: statusFilter, q: next, page: 1 }, "replace");
    }, SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [keyword, q, statusFilter]);

  // 마지막 쪽의 상품을 지우거나 주소의 쪽 번호가 너무 크면 있는 마지막 쪽으로 옮긴다.
  const totalPages = result ? Math.max(1, Math.ceil(result.total / PAGE_SIZE)) : 1;
  const beyondLastPage = result?.search === apiSearch && page > totalPages;
  useEffect(() => {
    if (beyondLastPage) writeUrl({ status: statusFilter, q, page: totalPages }, "replace");
  }, [beyondLastPage, statusFilter, q, totalPages]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const hasActiveFilter = statusFilter !== "ALL" || q !== "" || keyword.trim() !== "";
  const items = result?.items ?? [];
  // 새 조건의 조회가 실패하면 앞 조건의 목록을 그 결과인 것처럼 남기지 않는다.
  const failed = errorFor === apiSearch && result?.search !== apiSearch;
  const hasNoProducts = result?.search === apiSearch && result.total === 0 && !hasActiveFilter;

  const summary =
    `${hasActiveFilter ? "조건에 맞는 상품" : "전체"} ${(result?.total ?? 0).toLocaleString("ko-KR")}개` +
    (totalPages > 1 ? ` · ${totalPages}쪽 중 ${page}쪽` : "");

  const goTo = (next: Partial<ProductListQuery>) => {
    const target = { status: statusFilter, q: keyword.trim(), page: 1, ...next };
    if (toListSearch(target) === toListSearch(query)) return;
    setWrittenQ(target.q);
    writeUrl(target, "push");
  };

  const resetFilters = () => {
    setKeyword("");
    goTo({ status: "ALL", q: "" });
  };

  const changePage = (next: number) => {
    goTo({ q, page: next });
    // 쪽 번호는 목록 아래에 있다 — 새 쪽을 처음부터 보게 한다.
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };

  const executeAction = async () => {
    if (!confirmTarget || busy) return;
    setBusy(true);
    setActionError("");
    const { kind, product } = confirmTarget;
    try {
      const res =
        kind === "DELETE"
          ? await fetch(`/api/partner/products/${product.id}`, { method: "DELETE" })
          : await fetch(`/api/partner/products/${product.id}/status`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: kind === "PAUSE" ? "PAUSED" : "LIVE" }),
            });
      if (!res.ok) {
        const text = (await res.text()).trim();
        setActionError(text && !text.startsWith("{") ? text : `처리하지 못했습니다 (${res.status}).`);
        return;
      }
      setConfirmTarget(null);
      if (kind === "DELETE") {
        setToastMessage(`「${product.name}」 상품을 삭제했습니다.`);
      } else if (kind === "PAUSE") {
        setToastMessage(`「${product.name}」 상품을 판매 중지했습니다.`);
      } else {
        setToastMessage(`「${product.name}」 상품의 판매를 재개했습니다.`);
      }
      setReloadKey((k) => k + 1);
    } catch {
      setActionError("요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold" style={{ outline: "none" }}>내 상품</h1>
        <Link href="/partner/products/new">
          <Button variant="primary">상품 등록</Button>
        </Link>
      </div>

      {errorFor === apiSearch && (
        <div role="alert" className="flex flex-wrap items-center gap-3 mb-3" style={{ color: "var(--color-danger)" }}>
          <span>상품 목록을 불러오지 못했습니다.</span>
          <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
            다시 시도
          </Button>
        </div>
      )}
      {actionError && <p role="alert" className="mb-3" style={{ color: "var(--color-danger)" }}>{actionError}</p>}
      {!result && loading && <p>불러오는 중...</p>}
      {hasNoProducts && (
        <EmptyState icon="📦" title="등록한 상품이 없습니다" description="상품을 등록하고 검수를 요청해 보세요." />
      )}

      {result && !hasNoProducts && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="상품 상태 필터" className="flex flex-wrap gap-2">
              {PRODUCT_FILTER_TABS.map((tab) => {
                const selected = statusFilter === tab.key;
                return (
                  <Button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    variant={selected ? "primary" : "secondary"}
                    onClick={() => goTo({ status: tab.key })}
                  >
                    {tab.label}
                    {counts && ` (${counts[tab.key]})`}
                  </Button>
                );
              })}
            </div>

            <div className="flex items-center gap-2" style={{ minWidth: "240px", flex: "1 1 240px", maxWidth: "360px" }}>
              <Input
                type="search"
                aria-label="상품 검색"
                placeholder="상품명 또는 상품번호 검색"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
              {hasActiveFilter && (
                <Button type="button" variant="ghost" onClick={resetFilters}>
                  초기화
                </Button>
              )}
            </div>
          </div>

          {!failed && (
            <p role="status" className="m-0 text-sm text-muted">
              {loading ? "불러오는 중..." : summary}
            </p>
          )}

          {failed ? null : items.length === 0 && !loading ? (
            <EmptyState
              icon="🔍"
              title="조건에 맞는 상품이 없습니다"
              description="상태 필터나 검색어를 조정해 보세요."
            />
          ) : (
            <div aria-busy={loading} style={{ overflowX: "auto", opacity: loading ? 0.5 : 1 }}>
              <Table>
                <thead>
                  <tr>
                    <th>상품</th>
                    <th>판매가</th>
                    <th>재고</th>
                    <th>상품 상태</th>
                    <th>검수</th>
                    <th>관리</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => {
                    const canDelete = p.status === "DRAFT" && !isReviewInProgress(p.submissionStatus);
                    return (
                      <tr key={p.id}>
                        <td>
                          <Link href={`/partner/products/${p.id}`} className="flex items-center gap-2">
                            {p.thumbnailUrl && (
                              // eslint-disable-next-line @next/next/no-img-element -- 외부 CDN 썸네일, next/image 도메인 설정 불필요
                              <img src={p.thumbnailUrl} alt="" width={40} height={40} style={{ objectFit: "cover" }} />
                            )}
                            <span>{p.name}</span>
                          </Link>
                        </td>
                        <td>{formatWon(p.price)}</td>
                        <td>{p.stockQuantity}</td>
                        <td>
                          <Tag variant={PRODUCT_STATUS[p.status]?.variant ?? "neutral"}>
                            {PRODUCT_STATUS[p.status]?.label ?? p.status}
                          </Tag>
                        </td>
                        <td>
                          {p.submissionStatus ? (
                            <Tag variant={SUBMISSION_STATUS[p.submissionStatus]?.variant ?? "neutral"}>
                              {SUBMISSION_STATUS[p.submissionStatus]?.label ?? p.submissionStatus}
                            </Tag>
                          ) : (
                            <Tag variant="outline">미제출</Tag>
                          )}
                        </td>
                        <td style={{ whiteSpace: "nowrap" }}>
                          {p.status === "LIVE" && (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setActionError("");
                                setConfirmTarget({ kind: "PAUSE", product: p });
                              }}
                            >
                              판매 중지
                            </Button>
                          )}
                          {p.status === "PAUSED" && (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => {
                                setActionError("");
                                setConfirmTarget({ kind: "RESUME", product: p });
                              }}
                            >
                              판매 재개
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              style={{ color: "var(--color-danger)" }}
                              onClick={() => {
                                setActionError("");
                                setConfirmTarget({ kind: "DELETE", product: p });
                              }}
                            >
                              삭제
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          )}

          {!failed && totalPages > 1 && (
            <div className="flex justify-center">
              <Pagination page={Math.min(page, totalPages)} totalPages={totalPages} onPageChange={changePage} />
            </div>
          )}
        </div>
      )}

      {confirmTarget && (
        <Dialog
          title={
            confirmTarget.kind === "DELETE"
              ? "임시저장 상품 삭제"
              : confirmTarget.kind === "PAUSE"
                ? "판매 중지 확인"
                : "판매 재개 확인"
          }
          onClose={() => !busy && setConfirmTarget(null)}
          actions={
            <>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setConfirmTarget(null)}>
                취소
              </Button>
              <Button
                type="button"
                variant={confirmTarget.kind === "DELETE" ? "secondary" : "primary"}
                disabled={busy}
                style={
                  confirmTarget.kind === "DELETE"
                    ? { color: "var(--color-danger)", borderColor: "var(--color-danger)" }
                    : undefined
                }
                onClick={executeAction}
              >
                {busy
                  ? "처리 중..."
                  : confirmTarget.kind === "DELETE"
                    ? "삭제"
                    : confirmTarget.kind === "PAUSE"
                      ? "판매 중지"
                      : "판매 재개"}
              </Button>
            </>
          }
        >
          <p className="m-0">
            <strong>「{confirmTarget.product.name}」</strong>{" "}
            {confirmTarget.kind === "DELETE"
              ? "상품을 삭제할까요?"
              : confirmTarget.kind === "PAUSE"
                ? "상품을 판매 중지할까요?"
                : "상품의 판매를 재개할까요?"}
          </p>
          <p className="mt-2 mb-0 text-sm text-muted">
            {confirmTarget.kind === "DELETE"
              ? "삭제한 임시저장 상품은 되돌릴 수 없습니다."
              : confirmTarget.kind === "PAUSE"
                ? "판매 중지하면 쇼핑몰 목록과 상세에서 보이지 않습니다. 언제든 다시 재개할 수 있습니다."
                : "판매 재개하면 쇼핑몰 목록과 상세에 다시 노출됩니다."}
          </p>
        </Dialog>
      )}

      {toastMessage && <Toast variant="success">{toastMessage}</Toast>}
    </div>
  );
}

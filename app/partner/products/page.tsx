"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, EmptyState, Input, Table, Tag, Toast } from "@posselect/ui";
import { PRODUCT_STATUS, SUBMISSION_STATUS, formatWon, isReviewInProgress } from "@/lib/labels";
import {
  PRODUCT_FILTER_TABS,
  countByProductFilter,
  filterProducts,
  type ProductFilterKey,
} from "@/lib/product-filter";
import type { PartnerProductSummary } from "@/lib/types";

type ConfirmAction =
  | { kind: "PAUSE"; product: PartnerProductSummary }
  | { kind: "RESUME"; product: PartnerProductSummary }
  | { kind: "DELETE"; product: PartnerProductSummary };

/**
 * 파트너센터 「내 상품」 목록 화면.
 * 상태 필터 탭·검색·LIVE 판매 중지/재개·DRAFT 삭제를 제공한다.
 */
export default function MyProductsPage() {
  const [items, setItems] = useState<PartnerProductSummary[] | null>(null);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductFilterKey>("ALL");
  const [keyword, setKeyword] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<ConfirmAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stale = false;
    fetch("/api/partner/products", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const list = (await res.json()) as PartnerProductSummary[];
        if (!stale) {
          setItems(list);
          setError("");
        }
      })
      .catch(() => {
        if (!stale) setError("상품 목록을 불러오지 못했습니다.");
      });
    return () => {
      stale = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const counts = useMemo(() => countByProductFilter(items ?? []), [items]);
  const filteredItems = useMemo(
    () => (items ? filterProducts(items, statusFilter, keyword) : []),
    [items, statusFilter, keyword],
  );
  const hasActiveFilter = statusFilter !== "ALL" || keyword.trim().length > 0;

  const resetFilters = () => {
    setStatusFilter("ALL");
    setKeyword("");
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
        <h1 className="text-2xl font-bold">내 상품</h1>
        <Link href="/partner/products/new">
          <Button variant="primary">상품 등록</Button>
        </Link>
      </div>

      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
      {actionError && <p role="alert" className="mb-3" style={{ color: "var(--color-danger)" }}>{actionError}</p>}
      {!error && items === null && <p>불러오는 중...</p>}
      {items?.length === 0 && (
        <EmptyState icon="📦" title="등록한 상품이 없습니다" description="상품을 등록하고 검수를 요청해 보세요." />
      )}

      {items && items.length > 0 && (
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
                    onClick={() => setStatusFilter(tab.key)}
                  >
                    {tab.label} ({counts[tab.key]})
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

          {filteredItems.length === 0 ? (
            <EmptyState
              icon="🔍"
              title="조건에 맞는 상품이 없습니다"
              description="상태 필터나 검색어를 조정해 보세요."
            />
          ) : (
            <div style={{ overflowX: "auto" }}>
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
                  {filteredItems.map((p) => {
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

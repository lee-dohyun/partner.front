"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button, EmptyState, Input, Table, Tag } from "@posselect/ui";
import { PRODUCT_STATUS, SUBMISSION_STATUS, formatWon } from "@/lib/labels";
import {
  PRODUCT_FILTER_TABS,
  countByProductFilter,
  filterProducts,
  type ProductFilterKey,
} from "@/lib/product-filter";
import type { PartnerProductSummary } from "@/lib/types";

/**
 * 파트너센터 「내 상품」 목록 화면.
 * 상태 필터 탭과 상품명·상품번호 검색을 클라이언트에서 제공해 파트너가 검수 대기·보완 필요·판매 중
 * 상품을 빠르게 찾을 수 있게 한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export default function MyProductsPage() {
  const [items, setItems] = useState<PartnerProductSummary[] | null>(null);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProductFilterKey>("ALL");
  const [keyword, setKeyword] = useState("");

  useEffect(() => {
    fetch("/api/partner/products", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        setItems(await res.json());
      })
      .catch(() => setError("상품 목록을 불러오지 못했습니다."));
  }, []);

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

  return (
    <main className="max-w-5xl mx-auto p-6">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">내 상품</h1>
        <Link href="/partner/products/new">
          <Button variant="primary">상품 등록</Button>
        </Link>
      </div>

      {error && <p role="alert" style={{ color: "var(--color-danger)" }}>{error}</p>}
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
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((p) => (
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
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

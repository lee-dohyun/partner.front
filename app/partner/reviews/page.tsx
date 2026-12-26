"use client";

import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  EmptyState,
  Pagination,
  SkeletonBlock,
  Table,
  Tag,
  Textarea,
  Toast,
} from "@posselect/ui";

type PartnerReview = {
  id: number;
  productId: number;
  productName: string | null;
  authorDisplayName: string | null;
  rating: number;
  content: string;
  helpfulCount: number;
  replyContent: string | null;
  replyAuthorType: string | null;
  repliedAt: string | null;
  replyUpdatedAt: string | null;
  createdAt: string;
};

type FilterKey = "ALL" | "UNREPLIED" | "REPLIED";

const PAGE_SIZE = 20;
const REPLY_MAX = 1000;

const TABS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "전체" },
  { key: "UNREPLIED", label: "미답글" },
  { key: "REPLIED", label: "답글 완료" },
];

function formatStars(rating: number): string {
  const clamped = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(clamped) + "☆".repeat(5 - clamped);
}

export default function PartnerReviewsPage() {
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<PartnerReview[] | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draftReply, setDraftReply] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PartnerReview | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stale = false;
    const sp = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (filter === "UNREPLIED") sp.set("replied", "false");
    if (filter === "REPLIED") sp.set("replied", "true");
    fetch(`/api/partner/reviews?${sp.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const totalHeader = res.headers.get("X-Total-Count");
        const parsedTotal = totalHeader !== null ? Number(totalHeader) : null;
        const list = (await res.json()) as PartnerReview[];
        if (!stale) {
          setItems(list);
          setTotalCount(parsedTotal !== null && Number.isFinite(parsedTotal) ? parsedTotal : list.length);
          setError("");
        }
      })
      .catch(() => {
        if (!stale) setError("리뷰 목록을 불러오지 못했습니다.");
      });
    return () => {
      stale = true;
    };
  }, [filter, page, reloadKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleSaveReply = async (review: PartnerReview) => {
    const trimmed = draftReply.trim();
    if (!trimmed) {
      setActionError("답글 내용을 입력해 주세요.");
      return;
    }
    setBusyId(review.id);
    setActionError("");
    try {
      const res = await fetch(`/api/partner/reviews/${review.id}/reply`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: trimmed }),
      });
      if (!res.ok) {
        const text = (await res.text()).trim();
        setActionError(text && !text.startsWith("{") ? text : `답글을 저장하지 못했습니다 (${res.status}).`);
        return;
      }
      setEditingId(null);
      setDraftReply("");
      setToastMessage("판매자 답글을 저장했습니다.");
      setReloadKey((k) => k + 1);
    } catch {
      setActionError("답글을 저장하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDeleteReply = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setActionError("");
    try {
      const res = await fetch(`/api/partner/reviews/${deleteTarget.id}/reply`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const text = (await res.text()).trim();
        setActionError(text && !text.startsWith("{") ? text : `답글을 삭제하지 못했습니다 (${res.status}).`);
        return;
      }
      setDeleteTarget(null);
      setToastMessage("판매자 답글을 삭제했습니다.");
      setReloadKey((k) => k + 1);
    } catch {
      setActionError("답글을 삭제하지 못했습니다.");
    } finally {
      setBusyId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">리뷰 관리</h1>
        <p className="text-sm text-muted mt-1">내 상품에 작성된 고객 리뷰를 확인하고 공식 답글을 남깁니다.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="답글 여부 필터" className="flex gap-2">
          {TABS.map((t) => (
            <Button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={filter === t.key}
              variant={filter === t.key ? "primary" : "secondary"}
              onClick={() => {
                setFilter(t.key);
                setPage(0);
              }}
            >
              {t.label}
            </Button>
          ))}
        </div>
        {items !== null && !error && (
          <span className="text-sm text-muted">총 {totalCount.toLocaleString("ko-KR")}건</span>
        )}
      </div>

      {error && (
        <div role="alert" className="mb-4">
          <p style={{ color: "var(--color-danger)" }}>{error}</p>
          <Button type="button" variant="secondary" onClick={() => setReloadKey((k) => k + 1)}>
            다시 시도
          </Button>
        </div>
      )}
      {actionError && (
        <p role="alert" className="mb-3 text-sm" style={{ color: "var(--color-danger)" }}>
          {actionError}
        </p>
      )}
      {!error && items === null && (
        <div role="status" aria-label="불러오는 중" className="flex flex-col gap-2">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line" />
        </div>
      )}
      {!error && items !== null && items.length === 0 && (
        <EmptyState
          icon="⭐"
          title="조건에 맞는 리뷰가 없습니다"
          description="답글 여부 필터를 바꿔 다시 확인해 보세요."
        />
      )}

      {!error && items !== null && items.length > 0 && (
        <>
          <div style={{ overflowX: "auto" }}>
            <Table>
              <thead>
                <tr>
                  <th>상품</th>
                  <th>평점</th>
                  <th>리뷰 및 공식 답글</th>
                  <th>작성자</th>
                  <th>작성일</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r) => {
                  const isEditing = editingId === r.id;
                  return (
                    <tr key={r.id}>
                      <td>
                        <div>#{r.productId}</div>
                        {r.productName && <div className="text-sm text-muted">{r.productName}</div>}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <span aria-label={`평점 ${r.rating}점`}>{formatStars(r.rating)}</span> ({r.rating})
                      </td>
                      <td style={{ maxWidth: 420, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        <div>{r.content}</div>
                        {r.helpfulCount > 0 && (
                          <div className="text-sm text-muted mt-1">
                            도움이 돼요 {r.helpfulCount.toLocaleString("ko-KR")}
                          </div>
                        )}
                        {r.replyContent && !isEditing && (
                          <div
                            className="mt-2 p-2 text-sm"
                            style={{ background: "var(--color-surface-2)", borderRadius: "var(--radius-sm)" }}
                          >
                            <div className="text-muted mb-1 flex items-center gap-2">
                              <Tag variant="accent">
                                {r.replyAuthorType === "ADMIN" ? "관리자" : "판매자"}
                              </Tag>
                              {r.repliedAt && <span>{new Date(r.repliedAt).toLocaleString("ko-KR")}</span>}
                            </div>
                            <div>{r.replyContent}</div>
                          </div>
                        )}
                        {isEditing && (
                          <div className="mt-2 flex flex-col gap-2">
                            <Textarea
                              aria-label="판매자 답글"
                              rows={3}
                              maxLength={REPLY_MAX}
                              value={draftReply}
                              disabled={busyId === r.id}
                              onChange={(e) => setDraftReply(e.target.value)}
                              placeholder="고객 리뷰에 남길 공식 답글을 입력해 주세요."
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                disabled={busyId === r.id}
                                onClick={() => handleSaveReply(r)}
                              >
                                {busyId === r.id ? "저장 중..." : "답글 저장"}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={busyId === r.id}
                                onClick={() => {
                                  setEditingId(null);
                                  setDraftReply("");
                                }}
                              >
                                취소
                              </Button>
                            </div>
                          </div>
                        )}
                      </td>
                      <td>{r.authorDisplayName || "고객"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {new Date(r.createdAt).toLocaleString("ko-KR")}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setActionError("");
                            setEditingId(r.id);
                            setDraftReply(r.replyContent ?? "");
                          }}
                        >
                          {r.replyContent ? "답글 수정" : "답글 작성"}
                        </Button>
                        {r.replyContent && (
                          <Button
                            type="button"
                            variant="ghost"
                            style={{ color: "var(--color-danger)" }}
                            onClick={() => {
                              setActionError("");
                              setDeleteTarget(r);
                            }}
                          >
                            답글 삭제
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>

          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted">
              {page + 1} / {totalPages}
            </span>
            <Pagination
              page={page + 1}
              totalPages={totalPages}
              onPageChange={(nextOneBased) => setPage(nextOneBased - 1)}
            />
          </div>
        </>
      )}

      {deleteTarget && (
        <Dialog
          title="판매자 답글 삭제"
          onClose={() => busyId === null && setDeleteTarget(null)}
          actions={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={busyId !== null}
                onClick={() => setDeleteTarget(null)}
              >
                취소
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busyId !== null}
                onClick={confirmDeleteReply}
                style={{ color: "var(--color-danger)", borderColor: "var(--color-danger)" }}
              >
                {busyId !== null ? "삭제 중..." : "삭제"}
              </Button>
            </>
          }
        >
          <p className="m-0">리뷰 #{deleteTarget.id}의 판매자 답글을 삭제할까요?</p>
          <p className="mt-2 mb-0 text-sm text-muted">삭제한 답글은 되돌릴 수 없습니다.</p>
        </Dialog>
      )}

      {toastMessage && <Toast variant="success">{toastMessage}</Toast>}
    </div>
  );
}

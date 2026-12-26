"use client";

import { useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  Pagination,
  SkeletonBlock,
  Table,
  Tag,
  Textarea,
  Toast,
} from "@posselect/ui";

type QuestionStatus = "OPEN" | "ANSWERED";

type PartnerQuestion = {
  id: string;
  productId: number;
  productName: string | null;
  authorDisplayName: string | null;
  title: string;
  content: string;
  secret: boolean;
  status: QuestionStatus;
  answerContent: string | null;
  answeredByRole: string | null;
  answeredAt: string | null;
  createdAt: string;
  updatedAt: string;
};

const PAGE_SIZE = 20;
const ANSWER_MAX = 2000;

const TABS: { key: "ALL" | QuestionStatus; label: string }[] = [
  { key: "ALL", label: "전체" },
  { key: "OPEN", label: "답변 대기" },
  { key: "ANSWERED", label: "답변 완료" },
];

export default function PartnerQuestionsPage() {
  const [status, setStatus] = useState<"ALL" | QuestionStatus>("ALL");
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<PartnerQuestion[] | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [toastMessage, setToastMessage] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftAnswer, setDraftAnswer] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stale = false;
    const sp = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
    if (status !== "ALL") sp.set("status", status);
    fetch(`/api/partner/questions?${sp.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(await res.text());
        const totalHeader = res.headers.get("X-Total-Count");
        const parsedTotal = totalHeader !== null ? Number(totalHeader) : null;
        const list = (await res.json()) as PartnerQuestion[];
        if (!stale) {
          setItems(list);
          setTotalCount(parsedTotal !== null && Number.isFinite(parsedTotal) ? parsedTotal : list.length);
          setError("");
        }
      })
      .catch(() => {
        if (!stale) setError("상품 Q&A 목록을 불러오지 못했습니다.");
      });
    return () => {
      stale = true;
    };
  }, [status, page, reloadKey]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const handleSaveAnswer = async (q: PartnerQuestion) => {
    const trimmed = draftAnswer.trim();
    if (!trimmed) {
      setActionError("답변 내용을 입력해 주세요.");
      return;
    }
    setSavingId(q.id);
    setActionError("");
    try {
      const res = await fetch(`/api/partner/questions/${encodeURIComponent(q.id)}/answer`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answerContent: trimmed }),
      });
      if (!res.ok) {
        const text = (await res.text()).trim();
        setActionError(text && !text.startsWith("{") ? text : `답변을 저장하지 못했습니다 (${res.status}).`);
        return;
      }
      setEditingId(null);
      setDraftAnswer("");
      setToastMessage("답변을 저장했습니다.");
      setReloadKey((k) => k + 1);
    } catch {
      setActionError("답변을 저장하지 못했습니다.");
    } finally {
      setSavingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="max-w-5xl mx-auto p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">상품 Q&A</h1>
        <p className="text-sm text-muted mt-1">내 상품에 등록된 고객 문의를 확인하고 답변합니다.</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div role="tablist" aria-label="문의 상태 필터" className="flex gap-2">
          {TABS.map((t) => (
            <Button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={status === t.key}
              variant={status === t.key ? "primary" : "secondary"}
              onClick={() => {
                setStatus(t.key);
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
          icon="💬"
          title="조건에 맞는 상품 Q&A가 없습니다"
          description="상태 탭을 바꾸거나 잠시 후 다시 확인해 보세요."
        />
      )}

      {!error && items !== null && items.length > 0 && (
        <>
          <div style={{ overflowX: "auto" }}>
            <Table>
              <thead>
                <tr>
                  <th>상태</th>
                  <th>상품</th>
                  <th>문의 내용</th>
                  <th>작성자</th>
                  <th>작성일</th>
                  <th>관리</th>
                </tr>
              </thead>
              <tbody>
                {items.map((q) => {
                  const isEditing = editingId === q.id;
                  return (
                    <tr key={q.id}>
                      <td>
                        <div className="flex flex-col gap-1 items-start">
                          <Tag variant={q.status === "ANSWERED" ? "success" : "warning"}>
                            {q.status === "ANSWERED" ? "답변 완료" : "답변 대기"}
                          </Tag>
                          {q.secret && <Tag variant="outline">비밀글</Tag>}
                        </div>
                      </td>
                      <td>
                        <div>#{q.productId}</div>
                        {q.productName && <div className="text-sm text-muted">{q.productName}</div>}
                      </td>
                      <td style={{ maxWidth: 420, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        <div className="font-bold">{q.title}</div>
                        <div className="text-sm mt-1">{q.content}</div>
                        {q.answerContent && !isEditing && (
                          <div
                            className="mt-2 p-2 text-sm"
                            style={{ background: "var(--color-surface-2)", borderRadius: "var(--radius-sm)" }}
                          >
                            <div className="text-muted mb-1">
                              답변 ({q.answeredByRole === "ADMIN" ? "관리자" : "판매자"})
                              {q.answeredAt ? ` · ${new Date(q.answeredAt).toLocaleString("ko-KR")}` : ""}
                            </div>
                            <div>{q.answerContent}</div>
                          </div>
                        )}
                        {isEditing && (
                          <div className="mt-2 flex flex-col gap-2">
                            <Textarea
                              aria-label="답변 내용"
                              rows={3}
                              maxLength={ANSWER_MAX}
                              value={draftAnswer}
                              disabled={savingId === q.id}
                              onChange={(e) => setDraftAnswer(e.target.value)}
                              placeholder="답변 내용을 입력해 주세요."
                            />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="primary"
                                disabled={savingId === q.id}
                                onClick={() => handleSaveAnswer(q)}
                              >
                                {savingId === q.id ? "저장 중..." : "답변 저장"}
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={savingId === q.id}
                                onClick={() => {
                                  setEditingId(null);
                                  setDraftAnswer("");
                                }}
                              >
                                취소
                              </Button>
                            </div>
                          </div>
                        )}
                      </td>
                      <td>{q.authorDisplayName || "고객"}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {new Date(q.createdAt).toLocaleString("ko-KR")}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => {
                            setActionError("");
                            setEditingId(q.id);
                            setDraftAnswer(q.answerContent ?? "");
                          }}
                        >
                          {q.answerContent ? "답변 수정" : "답변"}
                        </Button>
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

      {toastMessage && <Toast variant="success">{toastMessage}</Toast>}
    </div>
  );
}

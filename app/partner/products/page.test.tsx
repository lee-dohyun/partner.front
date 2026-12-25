import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MyProductsPage from "./page";
import type { PartnerProductSummary } from "@/lib/types";

const sampleProducts: PartnerProductSummary[] = [
  {
    id: 1,
    categoryId: 10,
    name: "임시저장 핸드크림",
    price: 12000,
    stockQuantity: 10,
    thumbnailUrl: null,
    status: "DRAFT",
    submissionId: null,
    submissionStatus: null,
    submissionUpdatedAt: null,
  },
  {
    id: 2,
    categoryId: 10,
    name: "심사중 샴푸",
    price: 18000,
    stockQuantity: 20,
    thumbnailUrl: null,
    status: "DRAFT",
    submissionId: 22,
    submissionStatus: "IN_REVIEW",
    submissionUpdatedAt: "2026-12-25T00:00:00Z",
  },
  {
    id: 3,
    categoryId: 10,
    name: "보완필요 바디워시",
    price: 15000,
    stockQuantity: 5,
    thumbnailUrl: null,
    status: "DRAFT",
    submissionId: 23,
    submissionStatus: "NEEDS_FIX",
    submissionUpdatedAt: "2026-12-25T00:00:00Z",
  },
  {
    id: 4,
    categoryId: 10,
    name: "판매중 수분크림",
    price: 25000,
    stockQuantity: 100,
    thumbnailUrl: null,
    status: "LIVE",
    submissionId: 24,
    submissionStatus: "LIVE",
    submissionUpdatedAt: "2026-12-25T00:00:00Z",
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("MyProductsPage filters and search (#55)", () => {
  it("상태 필터 탭과 검색어가 동작하고, 결과가 없을 때 초기화로 복구된다", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify(sampleProducts), { status: 200 })),
    );

    render(<MyProductsPage />);

    await waitFor(() => {
      expect(screen.getByText("임시저장 핸드크림")).toBeInTheDocument();
    });
    expect(screen.getByRole("tab", { name: "전체 (4)" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "보완 필요 (1)" }));
    expect(screen.getByText("보완필요 바디워시")).toBeInTheDocument();
    expect(screen.queryByText("판매중 수분크림")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: "전체 (4)" }));
    const searchInput = screen.getByRole("searchbox", { name: "상품 검색" });
    fireEvent.change(searchInput, { target: { value: "수분" } });
    expect(screen.getByText("판매중 수분크림")).toBeInTheDocument();
    expect(screen.queryByText("심사중 샴푸")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "없는상품명" } });
    expect(screen.getByText("조건에 맞는 상품이 없습니다")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "초기화" }));
    expect(screen.getByText("임시저장 핸드크림")).toBeInTheDocument();
    expect(screen.getByText("판매중 수분크림")).toBeInTheDocument();
  });
});

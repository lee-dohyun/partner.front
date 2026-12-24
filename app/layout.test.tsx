import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockHas = vi.fn();

vi.mock("./globals.css", () => ({}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    has: mockHas,
  })),
}));

import RootLayout from "./layout";

describe("RootLayout", () => {
  it("비로그인 상태에서도 상단바에 판매 파트너 사용 설명서 링크를 노출한다", async () => {
    mockHas.mockReturnValue(false);
    const element = await RootLayout({ children: <main>본문</main> });
    render(element);

    const guideLink = screen.getByRole("link", { name: "사용 설명서" });
    expect(guideLink).toHaveAttribute("href", "https://www.posselect.com/guide?audience=partner");
    expect(guideLink).toHaveAttribute("target", "_blank");
    expect(guideLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "로그인" })).toBeInTheDocument();
  });

  it("로그인 상태에서도 상단바에 판매 파트너 사용 설명서 링크를 노출한다", async () => {
    mockHas.mockReturnValue(true);
    const element = await RootLayout({ children: <main>본문</main> });
    render(element);

    const guideLink = screen.getByRole("link", { name: "사용 설명서" });
    expect(guideLink).toHaveAttribute("href", "https://www.posselect.com/guide?audience=partner");
    expect(screen.getByRole("link", { name: "내 상품" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "상품 등록" })).toBeInTheDocument();
  });
});

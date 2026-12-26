import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mockHas = vi.fn();
let mockPathname = "/partner/products";

vi.mock("./globals.css", () => ({}));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    has: mockHas,
  })),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

import RootLayout from "./layout";

describe("RootLayout", () => {
  it("비로그인 상태에서도 상단바에 판매 파트너 사용 설명서와 로그인 링크를 노출한다", async () => {
    mockHas.mockReturnValue(false);
    mockPathname = "/login";
    const element = await RootLayout({ children: <div>본문</div> });
    render(element);

    const guideLink = screen.getByRole("link", { name: "사용 설명서" });
    expect(guideLink).toHaveAttribute("href", "https://www.posselect.com/guide?audience=partner");
    expect(guideLink).toHaveAttribute("target", "_blank");
    expect(guideLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "로그인" })).toBeInTheDocument();
  });

  it("로그인 상태에서는 AdminShell 내비게이션과 POST 로그아웃 폼, 사용 설명서 링크를 노출한다", async () => {
    mockHas.mockReturnValue(true);
    mockPathname = "/partner/products";
    const element = await RootLayout({ children: <div>본문</div> });
    const { container } = render(element);

    const guideLink = screen.getByRole("link", { name: "사용 설명서" });
    expect(guideLink).toHaveAttribute("href", "https://www.posselect.com/guide?audience=partner");
    expect(screen.getAllByRole("link", { name: "내 상품" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "상품 등록" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "상품 Q&A" }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: "리뷰 관리" }).length).toBeGreaterThan(0);

    const logoutForm = container.querySelector('form[action="/api/logout"]');
    expect(logoutForm).toHaveAttribute("method", "post");
  });
});

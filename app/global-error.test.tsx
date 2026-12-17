import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import GlobalError from "./global-error";

describe("app/global-error.tsx", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("오류 안내, 다시 시도 버튼, 파트너 홈 링크를 보여준다", () => {
    render(<GlobalError error={new Error("root boom")} reset={vi.fn()} />, {
      container: document.documentElement,
    });

    expect(screen.getByText("일시적인 오류가 발생했습니다")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "다시 시도" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "파트너 홈" })).toHaveAttribute(
      "href",
      "/partner/products",
    );
  });

  it("다시 시도 클릭 시 reset()을 호출한다", () => {
    const reset = vi.fn();
    render(<GlobalError error={new Error("root boom")} reset={reset} />, {
      container: document.documentElement,
    });

    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("digest가 있으면 오류 코드를 표시하고 없으면 숨긴다", () => {
    const error = Object.assign(new Error("root boom"), { digest: "global-42" });
    const { rerender } = render(<GlobalError error={error} reset={vi.fn()} />, {
      container: document.documentElement,
    });

    expect(screen.getByText("오류 코드: global-42")).toBeInTheDocument();

    rerender(<GlobalError error={new Error("root boom")} reset={vi.fn()} />);
    expect(screen.queryByText(/오류 코드/)).not.toBeInTheDocument();
  });
});

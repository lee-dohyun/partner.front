import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OptionsEditor from "./OptionsEditor";
import type { ProductDetail } from "@/lib/types";

const baseProduct: ProductDetail = {
  id: 42,
  category: { id: 10, name: "티셔츠", parentId: 1 },
  name: "코튼 티셔츠",
  description: null,
  price: 15000,
  stockQuantity: 10,
  images: [],
  listPrice: null,
  freeShipping: false,
  brand: null,
  status: "DRAFT",
  options: [],
  variants: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("OptionsEditor confirmation Dialog (#55)", () => {
  it("네이티브 confirm() 대신 Dialog 를 열고, 취소 시 요청하지 않으며 확인 시 PUT 호출 후 onChanged 를 부른다", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockImplementation(() => {
      throw new Error("window.confirm should not be called");
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onChanged = vi.fn();

    render(
      <OptionsEditor
        product={baseProduct}
        editable={true}
        readError={async () => "error"}
        onChanged={onChanged}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("옵션 이름 (예: 색상)"), { target: { value: "색상" } });
    fireEvent.change(screen.getByPlaceholderText("값 (예: 블랙, 화이트)"), { target: { value: "블랙, 화이트" } });
    fireEvent.click(screen.getByRole("button", { name: "옵션 조합 만들기" }));

    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/다시 구성할 수 없습니다/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "옵션 조합 만들기" }));
    fireEvent.click(screen.getByRole("button", { name: "확인" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(onChanged).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/partner/products/42/options");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PUT");
  });

  it("입력 검증 실패 시 Dialog 를 열지 않고 오류 메시지를 표시한다", () => {
    render(
      <OptionsEditor
        product={baseProduct}
        editable={true}
        readError={async () => "error"}
        onChanged={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("값 (예: 블랙, 화이트)"), { target: { value: "블랙" } });
    fireEvent.click(screen.getByRole("button", { name: "옵션 조합 만들기" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("옵션 이름을 입력해 주세요.");
  });

  it("LIVE/PAUSED stockOnlyEditable 모드에서는 재고만 수정 가능하고 PATCH .../stock 을 호출한다", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onChanged = vi.fn();

    const liveWithVariant: ProductDetail = {
      ...baseProduct,
      status: "LIVE",
      options: [{ id: 1, name: "색상", values: [{ id: 10, value: "블랙" }] }],
      variants: [
        {
          id: 99,
          sku: "TS-BLK",
          price: 15000,
          active: true,
          stockQuantity: 10,
          optionValues: [{ optionId: 1, optionName: "색상", valueId: 10, value: "블랙" }],
        },
      ],
    };

    render(
      <OptionsEditor
        product={liveWithVariant}
        editable={false}
        stockOnlyEditable={true}
        readError={async () => "error"}
        onChanged={onChanged}
      />,
    );

    expect(screen.getByLabelText("가격")).toBeDisabled();
    expect(screen.getByLabelText("SKU 코드")).toBeDisabled();
    const stockInput = screen.getByLabelText("재고");
    expect(stockInput).not.toBeDisabled();

    fireEvent.change(stockInput, { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "재고 저장" }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(onChanged).toHaveBeenCalledTimes(1);
    });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/partner/products/42/variants/99/stock");
    expect(fetchMock.mock.calls[0][1]?.method).toBe("PATCH");
  });
});

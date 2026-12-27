import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProductDetail, Submission } from "@/lib/types";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => window.location.pathname,
}));

import NewProductEditor from "./NewProductEditor";
import ProductEditor from "./ProductEditor";

const detail = (patch: Partial<ProductDetail> = {}): ProductDetail => ({
  id: 7,
  category: { id: 11, name: "주방", parentId: 1 },
  name: "머그컵",
  description: "설명",
  price: 9000,
  stockQuantity: 3,
  images: [],
  listPrice: null,
  freeShipping: false,
  brand: null,
  status: "DRAFT",
  options: [],
  variants: [],
  ...patch,
});

const emptyPolicy = Object.fromEntries(
  ["taxType", "kcCertType", "kcCertNumber", "shippingFeeType", "shippingFee", "freeShippingThreshold", "shippingLeadDays",
    "jejuExtraFee", "islandExtraFee", "returnShippingFee", "exchangeShippingFee", "returnAddress", "saleStartAt",
    "saleEndAt", "maxPurchaseQuantity"].map((k) => [k, null]),
);

let product: ProductDetail;
let submission: Submission | null;
let writes: string[];
let policyFails: boolean;

beforeEach(() => {
  product = detail();
  submission = null;
  writes = [];
  policyFails = false;
  push.mockClear();
  window.history.replaceState(null, "", "/partner/products/7");
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    const method = init?.method ?? "GET";
    if (method !== "GET") writes.push(`${method} ${url}`);
    if (url.endsWith("/categories")) {
      return json([
        { id: 1, name: "생활", parentId: null, sortOrder: 0 },
        { id: 11, name: "주방", parentId: 1, sortOrder: 0 },
      ]);
    }
    if (url.endsWith("/requirement")) {
      return json({
        categoryId: 11, requiredDocuments: [], commissionRate: null, restricted: false,
        requiredAttributes: [{ code: "material", label: "재질", required: true }],
      });
    }
    if (url.endsWith("/attributes")) return json([]);
    if (url.endsWith("/policy")) return policyFails && method === "PUT" ? json({ error: "정책 오류" }, 400) : json(emptyPolicy);
    if (url.endsWith("/submission")) {
      if (method === "POST") {
        submission = {
          id: 1, status: "NEEDS_FIX", reviewNote: null, updatedAt: "",
          issues: [
            { id: 1, code: "B", field: "brand", message: "브랜드가 비어 있습니다.", severity: "WARNING" },
            { id: 2, code: "A", field: "material", message: "재질이 비어 있습니다.", severity: "BLOCKING" },
          ],
        };
      }
      return submission ? json(submission) : json({}, 404);
    }
    return json(product);
  }));
});

afterEach(() => vi.unstubAllGlobals());

/** 메뉴 링크를 흉내 낸다. 반환값이 false 면 이동이 막힌 것이다. */
function clickMenu(): boolean {
  const a = document.createElement("a");
  a.href = "/partner/questions";
  document.body.append(a);
  a.addEventListener("click", (e) => e.preventDefault());
  let reached = false;
  a.addEventListener("click", () => { reached = true; });
  fireEvent.click(a);
  a.remove();
  return reached;
}

const unloadBlocked = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));

async function openExisting() {
  render(<ProductEditor productId={7} />);
  await screen.findByDisplayValue("머그컵");
  await screen.findByLabelText("재질");
}

describe("저장하지 않은 변경 확인 (#54)", () => {
  it("바꾼 내용이 없으면 묻지 않는다", async () => {
    await openExisting();
    expect(clickMenu()).toBe(true);
    expect(unloadBlocked()).toBe(false);
  });

  it("바꾸면 메뉴 이동과 닫기를 막고, 되돌려 놓으면 풀린다", async () => {
    await openExisting();
    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "머그컵 2" } });
    expect(unloadBlocked()).toBe(true);
    expect(clickMenu()).toBe(false);

    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "계속 편집" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByLabelText("상품명")).toHaveValue("머그컵 2");

    clickMenu();
    fireEvent.click(screen.getByRole("button", { name: "저장하지 않고 나가기" }));
    expect(push).toHaveBeenCalledWith("/partner/questions");

    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "머그컵" } });
    expect(unloadBlocked()).toBe(false);
  });

  it.each([
    ["고시 항목", () => screen.getByLabelText("재질")],
    ["판매 정책", () => screen.getByLabelText("반품·교환 주소")],
    ["옵션", () => screen.getByLabelText("옵션 1 이름")],
  ])("%s 도 바꾼 내용으로 본다", async (_, field) => {
    await openExisting();
    fireEvent.change(field(), { target: { value: "값" } });
    expect(unloadBlocked()).toBe(true);
  });

  it("저장한 뒤에는 묻지 않는다", async () => {
    await openExisting();
    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "머그컵 2" } });
    fireEvent.change(screen.getByLabelText("재질"), { target: { value: "도자기" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await screen.findByText(/임시저장했습니다/);
    expect(unloadBlocked()).toBe(false);
    expect(clickMenu()).toBe(true);
  });

  it("일부만 저장되고 실패하면 계속 묻는다", async () => {
    await openExisting();
    policyFails = true;
    fireEvent.change(screen.getByLabelText("반품·교환 주소"), { target: { value: "서울" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await screen.findByText(/판매 정책 저장 실패/);
    expect(unloadBlocked()).toBe(true);
  });

  it("판매 중 상품의 재고를 바꾸고 저장하면 풀린다", async () => {
    product = detail({ status: "LIVE", variants: [{ id: 70, sku: null, price: 9000, active: true, stockQuantity: 3, optionValues: [] }] });
    await openExisting();
    fireEvent.change(screen.getByLabelText("재고"), { target: { value: "8" } });
    expect(unloadBlocked()).toBe(true);
    product = { ...product, stockQuantity: 8 };
    fireEvent.click(screen.getByRole("button", { name: "재고 변경" }));
    await screen.findByText("재고를 변경했습니다.");
    expect(unloadBlocked()).toBe(false);
  });
});

describe("빠진 칸 안내 (#54)", () => {
  it("빠진 칸마다 사유를 보이고 첫 칸으로 초점을 옮기며, 고치면 그 칸의 사유가 사라진다", async () => {
    render(<ProductEditor />);
    await screen.findAllByRole("option", { name: "생활" });
    fireEvent.change(screen.getByLabelText("배송비"), { target: { value: "PAID" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));

    const reasons = {
      "카테고리": "카테고리를 먼저 선택해 주세요.",
      "상품명": "상품명을 입력해 주세요.",
      "판매가(원)": "판매가를 0 이상 숫자로 입력해 주세요.",
      "재고": "재고는 0 이상 정수로 입력해 주세요.",
      "배송비(원)": "유료배송은 배송비를 입력해야 합니다.",
    };
    for (const [label, reason] of Object.entries(reasons)) {
      expect(screen.getByLabelText(label)).toHaveAccessibleDescription(reason);
    }
    expect(screen.getByText(/확인이 필요한 칸이 5개/)).toBeInTheDocument();
    expect(screen.getByLabelText("카테고리")).toHaveFocus();
    expect(writes).toEqual([]);

    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));
    expect(screen.getByText("소분류까지 선택해 주세요.")).toBeInTheDocument();
    expect(screen.getByLabelText("소분류")).toHaveFocus();

    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "컵" } });
    expect(screen.queryByText("상품명을 입력해 주세요.")).not.toBeInTheDocument();
  });

  it("검수 보완 요청이 오면 참고 의견이 아니라 보완할 첫 칸으로 간다", async () => {
    await openExisting();
    fireEvent.click(screen.getByRole("button", { name: "검수 제출" }));
    await screen.findByText(/재질이 비어 있습니다/, {}, { timeout: 4000 });
    await waitFor(() => expect(screen.getByLabelText("재질")).toHaveFocus());
    expect(screen.getByLabelText("브랜드")).toHaveAttribute("aria-invalid", "false");
  });

  it("옵션은 줄마다 빠진 칸을 알린다", async () => {
    await openExisting();
    fireEvent.click(screen.getByRole("button", { name: "옵션 조합 만들기" }));
    expect(screen.getByLabelText("옵션 1 이름")).toHaveAccessibleDescription("옵션 이름을 입력해 주세요.");
    expect(screen.getByLabelText("옵션 1 값")).toHaveAccessibleDescription("옵션 값을 쉼표로 구분해 입력해 주세요.");
    expect(screen.getByLabelText("옵션 1 이름")).toHaveFocus();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("첫 저장 뒤 「상품 등록」 (#60)", () => {
  /** Next 의 화면 안 이동을 흉내 낸다 — 주소가 바뀌고 같은 화면이 다시 그려진다. */
  function moveTo(path: string, rerender: (ui: React.ReactElement) => void) {
    window.history.replaceState(null, "", path);
    rerender(<NewProductEditor />);
  }

  async function saveNew() {
    window.history.replaceState(null, "", "/partner/products/new");
    const view = render(<NewProductEditor />);
    await screen.findAllByRole("option", { name: "생활" });
    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("소분류"), { target: { value: "11" } });
    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "머그컵" } });
    fireEvent.change(screen.getByLabelText("판매가(원)"), { target: { value: "9000" } });
    fireEvent.change(screen.getByLabelText("재고"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await screen.findByText(/임시저장했습니다/);
    expect(window.location.pathname).toBe("/partner/products/7");
    view.rerender(<NewProductEditor />);
    return view;
  }

  it("저장 직후에는 입력과 안내가 그대로 남는다", async () => {
    await saveNew();
    expect(screen.getByLabelText("상품명")).toHaveValue("머그컵");
    expect(screen.getByText(/임시저장했습니다/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "상품 수정" })).toBeInTheDocument();
    expect(document.title).toBe("상품 수정 | 파트너센터");
  });

  it("등록 주소로 돌아오면 빈 폼이고, 다음 저장은 새 상품으로 등록한다", async () => {
    const { rerender } = await saveNew();
    moveTo("/partner/products/new", rerender);

    expect(screen.getByRole("heading", { name: "상품 등록" })).toBeInTheDocument();
    expect(document.title).toBe("상품 등록 | 파트너센터");
    expect(screen.getByLabelText("상품명")).toHaveValue("");
    expect(screen.queryByText(/임시저장했습니다/)).not.toBeInTheDocument();
    expect(unloadBlocked()).toBe(false);

    writes = [];
    await screen.findAllByRole("option", { name: "생활" });
    fireEvent.change(screen.getByLabelText("카테고리"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("소분류"), { target: { value: "11" } });
    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "접시" } });
    fireEvent.change(screen.getByLabelText("판매가(원)"), { target: { value: "5000" } });
    fireEvent.change(screen.getByLabelText("재고"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "임시저장" }));
    await screen.findByText(/임시저장했습니다/);
    expect(writes[0]).toBe("POST /api/partner/products");
  });

  it("빈 폼에서 뒤로 가면 저장했던 상품을 다시 연다", async () => {
    const { rerender } = await saveNew();
    moveTo("/partner/products/new", rerender);
    moveTo("/partner/products/7", rerender);
    expect(await screen.findByDisplayValue("머그컵")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "상품 수정" })).toBeInTheDocument();
    expect(document.title).toBe("상품 수정 | 파트너센터");
  });

  it("저장 뒤 고친 내용이 있으면 먼저 확인 창을 띄운다", async () => {
    await saveNew();
    fireEvent.change(screen.getByLabelText("상품명"), { target: { value: "머그컵 2" } });
    expect(clickMenu()).toBe(false);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});

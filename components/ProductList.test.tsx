import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PartnerProductSummary } from "@/lib/types";

// Next 는 history.pushState/replaceState 와 뒤로 가기를 useSearchParams 에 반영한다. 여기서는 그 연결만 흉내 낸다.
const listeners = new Set<() => void>();
// 실제 Next 처럼 나중에 알린다. 바로 알리면 effect 안의 주소 변경이 act 를 겹쳐 부른다.
const notify = () => { setTimeout(() => act(() => listeners.forEach((l) => l()))); };
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(useSyncExternalStore(subscribe, () => window.location.search)),
}));

import ProductList from "./ProductList";

const product = (id: number, patch: Partial<PartnerProductSummary> = {}): PartnerProductSummary => ({
  id,
  categoryId: 10,
  name: `상품 ${id}`,
  price: 12000,
  stockQuantity: 10,
  thumbnailUrl: null,
  status: "DRAFT",
  submissionId: null,
  submissionStatus: null,
  submissionUpdatedAt: null,
  ...patch,
});

const realPush = window.history.pushState.bind(window.history);
const realReplace = window.history.replaceState.bind(window.history);
let catalog: PartnerProductSummary[];
let requests: string[];
let failList: boolean;

/** 서버처럼 조건·쪽을 적용한다(검수 상태 조건은 요청 문자열로만 확인한다). */
function respond(url: string): Response {
  if (url.endsWith("/counts")) {
    const rows = catalog.map((p) => ({ status: p.status, submissionStatus: p.submissionStatus, count: 1 }));
    return new Response(JSON.stringify(rows), { status: 200 });
  }
  requests.push(url);
  if (failList) return new Response("error", { status: 500 });
  const sp = new URL(url, "http://localhost").searchParams;
  const found = catalog.filter(
    (p) => (!sp.get("status") || p.status === sp.get("status")) && p.name.includes(sp.get("q") ?? ""),
  );
  const size = Number(sp.get("size"));
  const from = Number(sp.get("page")) * size;
  return new Response(JSON.stringify(found.slice(from, from + size)), {
    status: 200,
    headers: { "X-Total-Count": String(found.length) },
  });
}

beforeEach(() => {
  realReplace(null, "", "/partner/products");
  requests = [];
  failList = false;
  catalog = Array.from({ length: 51 }, (_, i) => product(51 - i));
  window.history.pushState = (...args) => { realPush(...args); notify(); };
  window.history.replaceState = (...args) => { realReplace(...args); notify(); };
  window.addEventListener("popstate", notify);
  vi.stubGlobal("scrollTo", vi.fn());
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === "DELETE") {
      catalog = catalog.filter((p) => !url.endsWith(`/${p.id}`));
      return new Response(null, { status: 204 });
    }
    return respond(url);
  }));
});

afterEach(() => {
  window.history.pushState = realPush;
  window.history.replaceState = realReplace;
  window.removeEventListener("popstate", notify);
  vi.unstubAllGlobals();
});

describe("ProductList (#53)", () => {
  it("한 쪽 50개와 전체 개수를 보이고, 쪽 이동이 주소에 남아 뒤로 와도 유지된다", async () => {
    render(<ProductList />);
    expect(await screen.findByText("전체 51개 · 2쪽 중 1쪽")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(51); // 제목 줄 + 50
    expect(screen.getByRole("tab", { name: "전체 (51)" })).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("button", { name: "2" }));
    expect(await screen.findByText("전체 51개 · 2쪽 중 2쪽")).toBeInTheDocument();
    expect(window.location.search).toBe("?page=2");
    expect(screen.getAllByRole("row")).toHaveLength(2);

    window.history.back();
    expect(await screen.findByText("전체 51개 · 2쪽 중 1쪽")).toBeInTheDocument();
  });

  it("주소의 조건으로 열리고, 탭을 누르면 첫 쪽부터 다시 찾는다", async () => {
    realReplace(null, "", "/partner/products?q=%EC%83%81%ED%92%88&page=2");
    catalog.push(product(100, { name: "상품 판매중", status: "LIVE" }));
    render(<ProductList />);
    expect(await screen.findByText("조건에 맞는 상품 52개 · 2쪽 중 2쪽")).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("상품");

    fireEvent.click(screen.getByRole("tab", { name: "판매 중 (1)" }));
    expect(await screen.findByText("조건에 맞는 상품 1개")).toBeInTheDocument();
    expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual({ status: "LIVE", q: "상품" });
    expect(screen.getByText("상품 판매중")).toBeInTheDocument();
  });

  it("검색은 입력이 멈춘 뒤 한 번만 요청하고, 결과가 없으면 초기화로 돌아온다", async () => {
    render(<ProductList />);
    await screen.findByText(/전체 51개/);
    requests = [];

    const box = screen.getByRole("searchbox", { name: "상품 검색" });
    for (const value of ["없", "없는", "없는 상품"]) fireEvent.change(box, { target: { value } });
    expect(await screen.findByText("조건에 맞는 상품이 없습니다")).toBeInTheDocument();
    expect(requests).toHaveLength(1);
    expect(box).toHaveValue("없는 상품");

    fireEvent.click(screen.getByRole("button", { name: "초기화" }));
    expect(await screen.findByText(/전체 51개/)).toBeInTheDocument();
    expect(box).toHaveValue("");
    expect(window.location.search).toBe("");
  });

  it("뒤로 가면 검색 입력칸도 그때의 검색어로 바뀐다", async () => {
    realReplace(null, "", "/partner/products?q=51");
    render(<ProductList />);
    await screen.findByText("조건에 맞는 상품 1개");
    fireEvent.click(screen.getByRole("button", { name: "초기화" }));
    await screen.findByText(/전체 51개/);
    window.history.back();
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveValue("51"));
    expect(await screen.findByText("조건에 맞는 상품 1개")).toBeInTheDocument();
  });

  it("마지막 쪽의 하나뿐인 상품을 지우면 앞쪽으로 옮긴다", async () => {
    realReplace(null, "", "/partner/products?page=2");
    render(<ProductList />);
    fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click([...dialog.querySelectorAll("button")].find((b) => b.textContent === "삭제")!);
    expect(await screen.findByText("전체 50개")).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("조회에 실패하면 앞 조건의 목록을 남기지 않고, 다시 시도할 수 있다", async () => {
    render(<ProductList />);
    await screen.findByText(/전체 51개/);
    failList = true;
    fireEvent.click(screen.getByRole("tab", { name: /판매 중지/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("상품 목록을 불러오지 못했습니다.");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    failList = false;
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByText("조건에 맞는 상품이 없습니다")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("상품이 하나도 없으면 등록 안내만 보인다", async () => {
    catalog = [];
    render(<ProductList />);
    expect(await screen.findByText("등록한 상품이 없습니다")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
});

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SignupPage from "./page";

afterEach(() => vi.unstubAllGlobals());

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function verifyEmail() {
  type(/^이메일 \(로그인/, "seller@example.com");
  fireEvent.click(screen.getByRole("button", { name: "인증번호 받기" }));
  await screen.findByLabelText(/이메일 인증번호/);
  type(/이메일 인증번호/, "123456");
  fireEvent.click(screen.getByRole("button", { name: "인증번호 확인" }));
  await screen.findByText("이메일 인증이 완료되었습니다.");
}

function fillForm() {
  type(/^비밀번호 \(10자/, "long-password-1");
  type(/^비밀번호 확인/, "long-password-1");
  type(/^상호/, "테스트상점");
  type(/^사업자등록번호/, "1234567890");
  type(/^대표자/, "홍길동");
  type(/^사업장 주소/, "서울시 중구 1");
  type(/^전화번호/, "02-1234-5678");
  fireEvent.click(screen.getByRole("checkbox"));
}

function stubFetch(signup: () => Response) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.endsWith("/send-otp")) return new Response(null, { status: 200 });
    if (url.endsWith("/verify-otp")) return Response.json({ emailVerificationToken: "token-1" });
    return signup();
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("입점 신청 화면", () => {
  it("이메일 확인 → 정보 입력 → 접수 안내까지 간다", async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 202 }));
    render(<SignupPage />);
    await verifyEmail();
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "입점 신청" }));

    await screen.findByText("입점 신청을 접수했습니다");
    const last = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit];
    expect(last[0]).toBe("/api/signup");
    expect(JSON.parse(String(last[1].body))).toMatchObject({
      email: "seller@example.com",
      emailVerificationToken: "token-1",
      businessRegistrationNo: "1234567890",
      mailOrderSalesNo: null,
      privacyConsent: true,
    });
  });

  it("이메일을 확인하지 않으면 보내지 않는다", async () => {
    const fetchMock = stubFetch(() => new Response(null, { status: 202 }));
    render(<SignupPage />);
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "입점 신청" }));
    await screen.findByText("이메일 인증을 먼저 완료해 주세요.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("인증이 만료됐으면 이메일 확인부터 다시 하게 한다", async () => {
    stubFetch(() => Response.json({ error: "EMAIL_NOT_VERIFIED" }, { status: 400 }));
    render(<SignupPage />);
    await verifyEmail();
    fillForm();
    fireEvent.click(screen.getByRole("button", { name: "입점 신청" }));
    await screen.findByText("이메일 인증이 만료되었습니다. 다시 인증해 주세요.");
    await waitFor(() => expect(screen.getByRole("button", { name: "인증번호 받기" })).toBeEnabled());
  });
});

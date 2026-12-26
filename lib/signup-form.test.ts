import { describe, expect, it } from "vitest";
import { EMPTY_FORM, readErrorMessage, validateSignup } from "./signup-form";

const valid = {
  ...EMPTY_FORM,
  password: "long-password-1",
  passwordConfirm: "long-password-1",
  name: "테스트상점",
  businessRegistrationNo: "123-45-67890",
  representativeName: "홍길동",
  address: "서울시 중구 1",
  phone: "02-1234-5678",
  privacyConsent: true,
};

describe("validateSignup", () => {
  it("모두 채우면 통과하고, 통신판매업 신고번호는 없어도 된다", () => {
    expect(validateSignup(valid, "a@example.com")).toEqual({});
  });

  it.each([
    [{ password: "short1" }, "password"],
    [{ password: "SELLER@example.com" }, "password"],
    [{ passwordConfirm: "different" }, "passwordConfirm"],
    [{ name: "  " }, "name"],
    [{ businessRegistrationNo: "12345" }, "businessRegistrationNo"],
    [{ phone: "-- -- -- --" }, "phone"],
    [{ privacyConsent: false }, "privacyConsent"],
  ])("%o 이면 %s 칸에 오류를 보인다", (change, field) => {
    expect(Object.keys(validateSignup({ ...valid, ...change }, "seller@example.com"))).toEqual([field]);
  });
});

describe("readErrorMessage", () => {
  const read = (body: unknown) => readErrorMessage(new Response(JSON.stringify(body)));

  it("사람이 읽을 문구만 돌려준다", async () => {
    expect(await read({ error: "인증번호가 만료되었습니다." })).toBe("인증번호가 만료되었습니다.");
    expect(await read({ error: "EMAIL_NOT_VERIFIED" })).toBeNull();
    expect(await read({ status: 503, error: "Service Unavailable" })).toBeNull();
    expect(await read({ phone: "must match" })).toBeNull();
    expect(await readErrorMessage(new Response(""))).toBeNull();
  });
});

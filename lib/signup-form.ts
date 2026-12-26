/** 가입 신청 화면의 순수 로직(gateway#433). 최종 검사는 auth.api 가 한다. */

/** partner realm 비밀번호 정책 `length(10) and notUsername` 의 사본. 정책을 바꾸면 같이 바꿀 것. */
export const PASSWORD_MIN_LENGTH = 10;

export type SignupForm = {
  password: string;
  passwordConfirm: string;
  name: string;
  businessRegistrationNo: string;
  mailOrderSalesNo: string;
  representativeName: string;
  address: string;
  phone: string;
  privacyConsent: boolean;
};

export const EMPTY_FORM: SignupForm = {
  password: "",
  passwordConfirm: "",
  name: "",
  businessRegistrationNo: "",
  mailOrderSalesNo: "",
  representativeName: "",
  address: "",
  phone: "",
  privacyConsent: false,
};

export type SignupErrors = Partial<Record<keyof SignupForm, string>>;

const REQUIRED = [
  ["name", "상호를 입력해 주세요."],
  ["businessRegistrationNo", "사업자등록번호를 입력해 주세요."],
  ["representativeName", "대표자 이름을 입력해 주세요."],
  ["address", "사업장 주소를 입력해 주세요."],
  ["phone", "전화번호를 입력해 주세요."],
] as const;

export function validateSignup(form: SignupForm, email: string): SignupErrors {
  const errors: SignupErrors = {};
  if (form.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `비밀번호는 ${PASSWORD_MIN_LENGTH}자 이상이어야 합니다.`;
  } else if (form.password.toLowerCase() === email.trim().toLowerCase()) {
    errors.password = "이메일과 같은 비밀번호는 사용할 수 없습니다.";
  } else if (form.password !== form.passwordConfirm) {
    errors.passwordConfirm = "비밀번호가 일치하지 않습니다.";
  }
  for (const [key, message] of REQUIRED) {
    if (!form[key].trim()) errors[key] = message;
  }
  if (!errors.businessRegistrationNo && !/^\d{3}-?\d{2}-?\d{5}$/.test(form.businessRegistrationNo.trim())) {
    errors.businessRegistrationNo = "사업자등록번호 10자리를 입력해 주세요.";
  }
  const phone = form.phone.trim();
  if (!errors.phone && (!/^[0-9+() -]{8,20}$/.test(phone) || phone.replace(/\D/g, "").length < 8)) {
    errors.phone = "전화번호를 다시 확인해 주세요.";
  }
  if (!form.privacyConsent) errors.privacyConsent = "개인정보 수집·이용에 동의해 주세요.";
  return errors;
}

/**
 * auth.api 의 `{error: "문구"}` 에서 문구를 꺼낸다. 입력 검증 실패는 `{필드명: 문구}` 모양이고 한국어가 아닐 수
 * 있어 쓰지 않는다. 게이트웨이 오류(숫자 status 포함)와 기계 코드(EMAIL_NOT_VERIFIED)도 문구가 아니다.
 */
export async function readErrorMessage(res: Response): Promise<string | null> {
  const body = (await res.json().catch(() => null)) as { error?: unknown; status?: unknown } | null;
  if (!body || typeof body.status === "number" || typeof body.error !== "string") return null;
  return /^[A-Z_]+$/.test(body.error) ? null : body.error;
}

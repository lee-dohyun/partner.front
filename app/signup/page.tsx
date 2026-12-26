"use client";

import Link from "next/link";
import { useState } from "react";
import { Button, Field, Input } from "@posselect/ui";
import { EMPTY_FORM, readErrorMessage, validateSignup, type SignupErrors, type SignupForm } from "@/lib/signup-form";
import { EmailVerificationFields, useEmailVerification } from "./EmailVerification";

const TEXT_FIELDS = [
  { key: "password", label: "비밀번호 (10자 이상)", type: "password", autoComplete: "new-password", maxLength: 128 },
  { key: "passwordConfirm", label: "비밀번호 확인", type: "password", autoComplete: "new-password", maxLength: 128 },
  { key: "name", label: "상호", autoComplete: "organization", maxLength: 200 },
  { key: "businessRegistrationNo", label: "사업자등록번호", inputMode: "numeric", maxLength: 12 },
  { key: "mailOrderSalesNo", label: "통신판매업 신고번호 (선택)", maxLength: 30, optional: true },
  { key: "representativeName", label: "대표자", maxLength: 100 },
  { key: "address", label: "사업장 주소", autoComplete: "street-address", maxLength: 300 },
  { key: "phone", label: "전화번호", type: "tel", autoComplete: "tel", maxLength: 20 },
] as const;

export default function SignupPage() {
  const verification = useEmailVerification();
  const [form, setForm] = useState<SignupForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const change = <K extends keyof SignupForm>(key: K, value: SignupForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const nextErrors = validateSignup(form, verification.email);
    setErrors(nextErrors);
    if (!verification.token) {
      setError("이메일 인증을 먼저 완료해 주세요.");
      return;
    }
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: verification.email.trim(),
          emailVerificationToken: verification.token,
          password: form.password,
          name: form.name.trim(),
          businessRegistrationNo: form.businessRegistrationNo.trim(),
          mailOrderSalesNo: form.mailOrderSalesNo.trim() || null,
          representativeName: form.representativeName.trim(),
          address: form.address.trim(),
          phone: form.phone.trim(),
          privacyConsent: form.privacyConsent,
        }),
      });
      if (res.ok) {
        setDone(true);
        return;
      }
      const body = (await res.clone().json().catch(() => null)) as { error?: string } | null;
      if (body?.error === "EMAIL_NOT_VERIFIED") {
        verification.reset();
        setError("이메일 인증이 만료되었습니다. 다시 인증해 주세요.");
        return;
      }
      setError((await readErrorMessage(res)) ?? "신청하지 못했습니다. 입력한 내용을 확인하고 다시 시도해 주세요.");
    } catch {
      setError("일시적인 오류입니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <main className="max-w-md mx-auto p-8 mt-12">
        <h1 className="text-2xl font-bold mb-4 text-center">입점 신청을 접수했습니다</h1>
        <p className="mb-6">
          담당자가 심사합니다. 승인되면 신청한 이메일과 비밀번호로 로그인할 수 있습니다. 승인 전에는 로그인되지 않습니다.
        </p>
        <Link href="/login">로그인 화면으로</Link>
      </main>
    );
  }

  return (
    <main className="max-w-md mx-auto p-8 mt-8">
      <h1 className="text-2xl font-bold mb-2 text-center">입점 신청</h1>
      <p className="text-sm text-center mb-6" style={{ color: "var(--color-neutral-600)" }}>
        담당자가 심사해 승인하면 파트너센터를 쓸 수 있습니다.
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        <EmailVerificationFields verification={verification} />
        {TEXT_FIELDS.map(({ key, label, ...rest }) => {
          const { optional, ...inputProps } = { optional: false, ...rest };
          return (
            <Field key={key} label={label} required={!optional} error={errors[key]}>
              <Input {...inputProps} value={form[key]} onChange={(e) => change(key, e.target.value)} />
            </Field>
          );
        })}
        <div className="text-sm p-3" style={{ background: "var(--color-neutral-100)" }}>
          <p>수집 항목: 이메일, 비밀번호, 상호, 사업자등록번호, 통신판매업 신고번호, 대표자, 사업장 주소, 전화번호</p>
          <p>이용 목적: 입점 심사, 파트너센터 계정 발급, 입점 계약 이행</p>
          <p>보유 기간: 입점 심사와 계약 기간. 동의하지 않으면 입점을 신청할 수 없습니다.</p>
        </div>
        <label className="text-sm flex items-center gap-2">
          <input
            type="checkbox"
            checked={form.privacyConsent}
            onChange={(e) => change("privacyConsent", e.target.checked)}
          />
          (필수) 개인정보 수집·이용에 동의합니다
        </label>
        {(errors.privacyConsent || error) && (
          <p role="alert" className="text-sm" style={{ color: "var(--color-danger)" }}>
            {error || errors.privacyConsent}
          </p>
        )}
        <Button type="submit" variant="primary" block disabled={submitting}>
          {submitting ? "신청 중..." : "입점 신청"}
        </Button>
      </form>
      <p className="text-sm text-center mt-4">
        이미 계정이 있으면 <Link href="/login">로그인</Link>
      </p>
    </main>
  );
}

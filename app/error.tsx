"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button, EmptyState } from "@posselect/ui";

/**
 * 파트너센터 루트/하위 세그먼트 공용 에러 바운더리.
 *
 * Next 기본 500 화면 대신 PosSelect 톤의 안내와 재시도·파트너 홈 복귀 동선을 제공한다.
 * 컴포넌트 이름을 `Error`로 두면 전역 `Error` 생성자를 가려 테스트 등에서 충돌하므로
 * `ErrorBoundary`로 명명한다.
 *
 * @see https://github.com/lee-dohyun/gateway/issues/400
 */
export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  // 프로덕션 서버 컴포넌트 예외는 클라이언트에 digest만 남는다.
  // 브라우저 콘솔에 digest를 기록해 파트너 제보와 서버 로그(Loki)를 대조할 수 있게 한다.
  useEffect(() => {
    console.error(
      "[Partner/ErrorBoundary] 페이지 렌더 실패 - 속성: { digest: ",
      error.digest,
      ", message: ",
      error.message,
      " }",
    );
  }, [error]);

  // 서버 컴포넌트 예외는 reset()만으로는 캐시된 RSC 페이로드를 다시 그려 동일 오류가 재현된다.
  // router.refresh()로 서버에서 새 페이로드를 받아온 뒤 에러 경계를 초기화한다.
  const retry = () => {
    startRetry(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <main
      style={{
        minHeight: "60vh",
        background: "var(--color-bg)",
        color: "var(--color-text)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "48px 24px 96px",
      }}
    >
      <div style={{ width: "100%", maxWidth: 480 }}>
        <EmptyState
          icon={<WarningIcon />}
          title="일시적인 오류가 발생했습니다"
          description="파트너센터 화면을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."
          action={
            <Button variant="primary" onClick={retry} disabled={isRetrying}>
              {isRetrying ? "다시 불러오는 중…" : "다시 시도"}
            </Button>
          }
        />

        <div style={{ textAlign: "center", marginTop: 24 }}>
          <Link href="/partner/products" className="text-muted" style={{ fontSize: 13 }}>
            파트너 홈
          </Link>
          {error.digest && (
            <p className="text-muted" style={{ fontSize: 12, marginTop: 8 }}>
              오류 코드: {error.digest}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}

/** EmptyState 아이콘 자리에 들어가는 40px 경고 라인 아이콘. */
function WarningIcon() {
  return (
    <svg
      width={40}
      height={40}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="square"
      aria-hidden="true"
    >
      <path d="M12 3 1.5 21h21L12 3Z" />
      <path d="M12 9.5v5" />
      <path d="M12 17.5h.01" />
    </svg>
  );
}

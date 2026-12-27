"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Dialog } from "@posselect/ui";

/**
 * 저장하지 않은 변경이 있을 때 화면을 벗어나기 전에 묻는다. 관리자 상품 화면(admin.front ProductForm)과 같은 방식이다.
 * - 탭 닫기·새로고침·로그아웃(POST 폼): 브라우저 기본 확인 창
 * - 화면 안의 링크(메뉴, 「← 내 상품」): 확인 창
 *
 * 브라우저의 뒤로 가기는 잡지 못한다 — 앱 안의 이동이라 beforeunload 가 오지 않는다.
 *
 * @see https://github.com/lee-dohyun/partner.front/issues/54
 */
export default function UnsavedChangesGuard({ dirty }: { dirty: boolean }) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href);
      const { origin, pathname, search } = window.location;
      if (url.origin !== origin || (url.pathname === pathname && url.search === search)) return;
      e.preventDefault();
      e.stopPropagation();
      setPendingHref(`${url.pathname}${url.search}${url.hash}`);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);

  if (!pendingHref) return null;
  return (
    <Dialog
      title="저장하지 않은 변경이 있습니다"
      onClose={() => setPendingHref(null)}
      actions={
        <>
          <Button type="button" onClick={() => setPendingHref(null)}>
            계속 편집
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setPendingHref(null);
              router.push(pendingHref);
            }}
          >
            저장하지 않고 나가기
          </Button>
        </>
      }
    >
      <p>이 화면을 나가면 저장하지 않은 변경 내용이 사라집니다.</p>
    </Dialog>
  );
}

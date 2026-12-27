"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import ProductEditor from "@/components/ProductEditor";

/** 등록 주소면 undefined, 상품 주소면 그 상품 번호. */
function productIdOf(pathname: string): number | undefined {
  const id = pathname.match(/^\/partner\/products\/(\d+)$/)?.[1];
  return id ? Number(id) : undefined;
}

/**
 * 새 상품 등록 화면. 첫 저장 뒤 주소는 상품 주소로 바뀌지만(ProductEditor 의 replaceState) Next 는 계속
 * 같은 화면으로 본다. 그래서 「상품 등록」이나 뒤로 가기로 주소가 바뀌어도 이전 폼이 남는다.
 * 주소가 가리키는 상품이 지금 폼의 상품과 다르면 key 를 바꿔 폼을 새로 연다.
 * 첫 저장으로 주소가 바뀐 경우는 같은 상품이라 입력과 검수 결과가 그대로 남는다.
 *
 * @see https://github.com/lee-dohyun/partner.front/issues/60
 */
export default function NewProductEditor() {
  const pathname = usePathname();
  const [seenPathname, setSeenPathname] = useState(pathname);
  // openId: 폼을 열 때 불러올 상품, currentId: 지금 폼의 상품(첫 저장 뒤에는 새로 만든 상품).
  const [editor, setEditor] = useState<{ key: number; openId?: number; currentId?: number }>({ key: 0 });

  if (seenPathname !== pathname) {
    setSeenPathname(pathname);
    const id = productIdOf(pathname);
    if (id !== editor.currentId) setEditor({ key: editor.key + 1, openId: id, currentId: id });
  }

  return (
    <ProductEditor
      key={editor.key}
      productId={editor.openId}
      onCreated={(id) => setEditor((e) => ({ ...e, currentId: id }))}
    />
  );
}

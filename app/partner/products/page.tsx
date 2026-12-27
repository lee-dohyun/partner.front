import type { Metadata } from "next";
import { Suspense } from "react";
import ProductList from "@/components/ProductList";

export const metadata: Metadata = { title: "내 상품 | 파트너센터" };

export default function MyProductsPage() {
  // 조건을 주소에서 읽는다(useSearchParams).
  return (
    <Suspense>
      <ProductList />
    </Suspense>
  );
}

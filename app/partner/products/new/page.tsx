import type { Metadata } from "next";
import ProductEditor from "@/components/ProductEditor";

export const metadata: Metadata = { title: "상품 등록 | 파트너센터" };

export default function NewProductPage() {
  return <ProductEditor />;
}

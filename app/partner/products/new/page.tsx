import type { Metadata } from "next";
import NewProductEditor from "@/components/NewProductEditor";

export const metadata: Metadata = { title: "상품 등록 | 파트너센터" };

export default function NewProductPage() {
  return <NewProductEditor />;
}

import type { Metadata } from "next";

// 화면(page.tsx)이 클라이언트 컴포넌트라 metadata 를 여기서 낸다.
export const metadata: Metadata = { title: "상품 Q&A | 파트너센터" };

export default function QuestionsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

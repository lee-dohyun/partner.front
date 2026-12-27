import type { Metadata } from "next";

// 화면(page.tsx)이 클라이언트 컴포넌트라 metadata 를 여기서 낸다.
export const metadata: Metadata = { title: "리뷰 관리 | 파트너센터" };

export default function ReviewsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}

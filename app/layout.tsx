import type { Metadata } from "next";
import { cookies } from "next/headers";
import PartnerChrome from "@/components/PartnerChrome";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "파트너센터 | PosSelect",
  description: "PosSelect 판매 파트너 상품 등록·검수 포털",
  icons: { icon: "https://image.posselect.com/cdn/favicons/favicon-transparent-red-256.png" },
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const jar = await cookies();
  // 메뉴 노출용 힌트일 뿐이다. 실제 접근 통제는 proxy 가 한다.
  const signedIn = jar.has(ACCESS_COOKIE) || jar.has(REFRESH_COOKIE);

  return (
    <html lang="ko">
      <body>
        <PartnerChrome signedIn={signedIn}>{children}</PartnerChrome>
      </body>
    </html>
  );
}

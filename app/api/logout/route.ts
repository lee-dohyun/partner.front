import { NextRequest, NextResponse } from "next/server";
import { revokePartnerRefreshToken } from "@/lib/auth";
import { REFRESH_COOKIE } from "@/lib/config";
import { clearSessionCookies } from "@/lib/session";

/** 쿠키만 지우면 refresh 토큰은 만료·유예 캐시까지 살아 있다 — Keycloak 세션과 로컬 캐시를 함께 끊는다. */
export async function POST(request: NextRequest) {
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await revokePartnerRefreshToken(refreshToken);
  }
  // `NextResponse.redirect(new URL("/login", request.url))` 를 쓰지 않는다 — 이 앱은 게이트웨이 뒤에서
  // 돌아 request.url 이 사용자가 접속한 주소가 아니라 `localhost:3000` 이라, 그렇게 만든 절대 주소로
  // 리다이렉트하면 사용자가 열리지 않는 `https://localhost:3000/login` 으로 간다(gateway#283).
  // 상대 경로 Location 은 브라우저가 현재 주소 기준으로 해석한다.
  const res = new NextResponse(null, { status: 303, headers: { Location: "/login" } });
  clearSessionCookies(res);
  return res;
}

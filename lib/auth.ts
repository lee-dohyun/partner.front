import { createRemoteJWKSet, jwtVerify } from "jose";
import { CLIENT_ID, EXPECTED_ISSUER, KEYCLOAK_REALM_URL } from "./config";
import { type PartnerClaims, toPartnerClaims } from "./claims";

const JWKS = createRemoteJWKSet(new URL(`${KEYCLOAK_REALM_URL}/protocol/openid-connect/certs`));

export async function verifyPartnerToken(token: string): Promise<PartnerClaims | null> {
  try {
    const { payload } = await jwtVerify(token, JWKS, { issuer: EXPECTED_ISSUER });
    return toPartnerClaims(payload as Record<string, unknown>, CLIENT_ID);
  } catch {
    return null;
  }
}

export type TokenSet = {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_expires_in?: number;
};

const REFRESH_GRACE_MS = 10_000;
type RefreshCacheEntry = {
  promise: Promise<TokenSet | null>;
  expiresAt: number;
};
const refreshCache = new Map<string, RefreshCacheEntry>();

function pruneExpiredRefreshEntries(now: number): void {
  for (const [key, entry] of refreshCache.entries()) {
    if (entry.expiresAt <= now) {
      refreshCache.delete(key);
    }
  }
}

/**
 * Keycloak 토큰 엔드포인트 호출(ROPC 로그인 / refresh 공용).
 * 네트워크 오류나 비정상 응답은 null 로 돌려 호출부가 401/재로그인으로 일관 처리하게 한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export async function requestToken(params: Record<string, string>): Promise<TokenSet | null> {
  try {
    const res = await fetch(`${KEYCLOAK_REALM_URL}/protocol/openid-connect/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CLIENT_ID, ...params }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<TokenSet>;
    if (!data.access_token || typeof data.expires_in !== "number") {
      return null;
    }
    return data as TokenSet;
  } catch {
    return null;
  }
}

/**
 * 동일 refresh 토큰으로 겹친 동시 요청을 한 번의 Keycloak 갱신으로 합친다(single-flight).
 * 5분 액세스 토큰 만료 시점에 상품 상세의 병렬 API 호출이 동시에 같은 refresh 토큰을 사용하면
 * 회전(rotation)으로 뒤늦은 요청이 거부돼 로그아웃되던 경합을 막는다. 성공 결과는 회전 직후
 * 도착하는 요청을 위해 10초간 재사용하고, 실패(null)는 즉시 비워 재시도를 막지 않는다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export function refreshPartnerTokenSingleFlight(refreshToken: string): Promise<TokenSet | null> {
  const now = Date.now();
  const existing = refreshCache.get(refreshToken);
  if (existing && existing.expiresAt > now) {
    return existing.promise;
  }
  if (existing) {
    refreshCache.delete(refreshToken);
  }
  if (refreshCache.size > 100) {
    pruneExpiredRefreshEntries(now);
  }

  const promise = requestToken({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  }).then((tokens) => {
    const current = refreshCache.get(refreshToken);
    if (current?.promise !== promise) {
      return tokens;
    }
    if (!tokens) {
      refreshCache.delete(refreshToken);
    } else {
      current.expiresAt = Date.now() + REFRESH_GRACE_MS;
    }
    return tokens;
  });

  refreshCache.set(refreshToken, {
    promise,
    expiresAt: Number.POSITIVE_INFINITY,
  });
  return promise;
}

/**
 * Keycloak partner realm 로그아웃 엔드포인트로 refresh 토큰을 폐기하고,
 * 유예 캐시에 남은 동일 토큰도 즉시 지워 로그아웃 직후 재사용을 차단한다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export async function revokePartnerRefreshToken(refreshToken: string): Promise<void> {
  refreshCache.delete(refreshToken);
  try {
    const res = await fetch(`${KEYCLOAK_REALM_URL}/protocol/openid-connect/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: CLIENT_ID, refresh_token: refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn(`[logout] Keycloak 세션 종료 실패 (status=${res.status}) — 쿠키만 지운다`);
    }
  } catch (e) {
    console.warn("[logout] Keycloak 세션 종료 실패 — 쿠키만 지운다", e);
  }
}

/**
 * 테스트 격리용: single-flight refresh 캐시를 비운다.
 *
 * @author leedohyun
 * @since 2026-12-25
 * @see https://github.com/lee-dohyun/partner.front/issues/55
 */
export function clearRefreshCacheForTest(): void {
  refreshCache.clear();
}

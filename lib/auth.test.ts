// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  clearRefreshCacheForTest,
  refreshPartnerTokenSingleFlight,
  revokePartnerRefreshToken,
  type TokenSet,
} from "./auth";

const makeTokenResponse = (tokens: TokenSet) =>
  new Response(JSON.stringify(tokens), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

afterEach(() => {
  clearRefreshCacheForTest();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("refreshPartnerTokenSingleFlight (#55)", () => {
  it("동일 refresh 토큰으로 동시에 3회 요청해도 Keycloak 토큰 호출은 1회만 수행한다", async () => {
    const tokens: TokenSet = {
      access_token: "access-new",
      expires_in: 300,
      refresh_token: "refresh-new",
      refresh_expires_in: 1800,
    };
    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn().mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const p1 = refreshPartnerTokenSingleFlight("refresh-same");
    const p2 = refreshPartnerTokenSingleFlight("refresh-same");
    const p3 = refreshPartnerTokenSingleFlight("refresh-same");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/protocol\/openid-connect\/token$/);

    resolveFetch(makeTokenResponse(tokens));
    const results = await Promise.all([p1, p2, p3]);

    expect(results).toEqual([tokens, tokens, tokens]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("성공한 갱신 결과는 유예 시간(10초) 안에서는 재사용하고 만료 뒤에는 다시 요청한다", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a1", expires_in: 300 }))
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a2", expires_in: 300 }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await refreshPartnerTokenSingleFlight("refresh-1");
    vi.advanceTimersByTime(5_000);
    const second = await refreshPartnerTokenSingleFlight("refresh-1");

    expect(first?.access_token).toBe("a1");
    expect(second?.access_token).toBe("a1");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5_001);
    const third = await refreshPartnerTokenSingleFlight("refresh-1");

    expect(third?.access_token).toBe("a2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("실패(HTTP 오류·네트워크 오류·잘못된 응답)는 캐시하지 않아 다음 시도가 재요청한다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("invalid_grant", { status: 400 }))
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(new Response(JSON.stringify({ expires_in: 300 }), { status: 200 }))
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "ok", expires_in: 300 }));
    vi.stubGlobal("fetch", fetchMock);

    expect(await refreshPartnerTokenSingleFlight("refresh-err")).toBeNull();
    expect(await refreshPartnerTokenSingleFlight("refresh-err")).toBeNull();
    expect(await refreshPartnerTokenSingleFlight("refresh-err")).toBeNull();
    expect((await refreshPartnerTokenSingleFlight("refresh-err"))?.access_token).toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("서로 다른 refresh 토큰은 각각 Keycloak 토큰 호출을 수행한다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a1", expires_in: 300 }))
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a2", expires_in: 300 }));
    vi.stubGlobal("fetch", fetchMock);

    const [r1, r2] = await Promise.all([
      refreshPartnerTokenSingleFlight("refresh-A"),
      refreshPartnerTokenSingleFlight("refresh-B"),
    ]);

    expect(r1?.access_token).toBe("a1");
    expect(r2?.access_token).toBe("a2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("revokePartnerRefreshToken 은 유예 캐시에서 토큰을 즉시 제거한다", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a1", expires_in: 300 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(makeTokenResponse({ access_token: "a2", expires_in: 300 }));
    vi.stubGlobal("fetch", fetchMock);

    expect((await refreshPartnerTokenSingleFlight("refresh-logout"))?.access_token).toBe("a1");
    await revokePartnerRefreshToken("refresh-logout");
    expect((await refreshPartnerTokenSingleFlight("refresh-logout"))?.access_token).toBe("a2");
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});

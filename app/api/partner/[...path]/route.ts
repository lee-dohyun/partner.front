import { NextRequest, NextResponse } from "next/server";
import { forward, verifiedToken } from "@/lib/backend";
import { isAllowed } from "@/lib/proxy-rules";

type Ctx = { params: Promise<{ path: string[] }> };

async function handle(request: NextRequest, ctx: Ctx) {
  const token = verifiedToken(request);
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const path = (await ctx.params).path.join("/");
  if (!isAllowed(request.method, path)) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  const rawBody =
    request.method === "GET" || request.method === "HEAD" ? "" : await request.text();
  const body = rawBody.length > 0 ? rawBody : undefined;
  return forward(`/api/partner/${path}${request.nextUrl.search}`, {
    method: request.method,
    token,
    body,
  });
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;

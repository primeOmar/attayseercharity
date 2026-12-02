import { NextResponse, type NextRequest } from "next/server";
import { unsubscribeWithToken } from "@/lib/unsubscribe";

/**
 * RFC 8058 one-click unsubscribe target (List-Unsubscribe-Post). Mail
 * providers POST here directly when the donor clicks "Unsubscribe" in Gmail,
 * Outlook, etc. A GET (someone opening the URL) goes to the confirmation page
 * instead, so link scanners can't unsubscribe anyone by accident.
 */
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("t") ?? "";
  const list = await unsubscribeWithToken(token);
  return new Response(list ? "Unsubscribed" : "Invalid link", { status: list ? 200 : 400 });
}

export function GET(request: NextRequest) {
  const to = request.nextUrl.clone();
  to.pathname = "/unsubscribe";
  return NextResponse.redirect(to);
}

// Attachment download (D-23): authorize the founder server-side, then redirect to a storage URL valid for at most
// 60 seconds that forces a download. The URL is never cached or embedded in pages.
import { NextResponse } from "next/server";
import { attachmentDownloadUrl } from "@/server/data/sources";
import { getObjectStore, getSql, requireFounderApi } from "@/server/auth/runtime";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const guard = await requireFounderApi();
  if (!guard.ok) return guard.response;
  const sql = getSql();
  const store = getObjectStore();
  if (!sql || !store) return NextResponse.json({ code: "unavailable", message: "Service unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const url = await attachmentDownloadUrl(sql, store, guard.accountId, (await params).id);
  if (!url) return NextResponse.json({ code: "not_found", message: "File not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}

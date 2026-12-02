// Handles token_hash links from confirmation and recovery emails (server-side verifyOtp).
import { NextResponse, type NextRequest } from "next/server";
import { getSupabase } from "@/server/auth/runtime";

const TYPES = { email: "email", signup: "email", recovery: "recovery" } as const;

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = TYPES[request.nextUrl.searchParams.get("type") as keyof typeof TYPES];
  const fail = NextResponse.redirect(new URL("/access?reason=link-invalid", request.url));
  if (!tokenHash || !type || !/^[A-Za-z0-9_-]{8,128}$/.test(tokenHash)) return fail;
  const supabase = await getSupabase();
  if (!supabase) return NextResponse.redirect(new URL("/access?reason=unavailable", request.url));
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return fail;
  // Email confirmation ends with a fresh sign-in (which then requires MFA); recovery continues to the reset form.
  if (type === "email") {
    await supabase.auth.signOut({ scope: "local" });
    return NextResponse.redirect(new URL("/sign-in?verified=1", request.url));
  }
  return NextResponse.redirect(new URL("/reset-password", request.url));
}

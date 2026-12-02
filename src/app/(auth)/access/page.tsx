import Link from "next/link";
import { Notice } from "../ui";

const MESSAGES: Record<string, { title: string; body: string }> = {
  unauthorized: { title: "Access denied", body: "This account doesn't have access to Adulis Growth Intelligence." },
  revoked: { title: "Access revoked", body: "Access for this account has been revoked. Contact a founder if you think this is a mistake." },
  "session-expired": { title: "Session ended", body: "Your session has ended for security. Sign in again to continue." },
  unavailable: { title: "Service unavailable", body: "AGI is temporarily unavailable or not configured. Please try again later." },
  "link-invalid": { title: "Link not valid", body: "This link is invalid or has expired. Request a new one." },
};

export default async function AccessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { reason } = await searchParams;
  const message = MESSAGES[typeof reason === "string" ? reason : ""] ?? MESSAGES.unauthorized!;
  return (
    <>
      <h1 className="text-2xl font-semibold text-fg">{message.title}</h1>
      <Notice tone="error">{message.body}</Notice>
      <Link className="text-sm text-accent underline underline-offset-2" href="/sign-in">Go to sign in</Link>
    </>
  );
}

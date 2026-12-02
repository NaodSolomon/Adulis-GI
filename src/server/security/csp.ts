// Script-restricting Content Security Policy (AGI-16 §5). A fresh nonce per request; 'strict-dynamic' lets
// Next.js load its own chunks from nonce'd bootstrap scripts. Styles allow inline (React style attributes).

export function newNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/** `connect` lists extra origins the browser may call directly (only the private file storage, for signed uploads). */
export function buildCsp(nonce: string, opts: { development: boolean; https: boolean; connect?: string[] }): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${opts.development ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${(opts.connect ?? []).map((o) => ` ${o}`).join("")}${opts.development ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "frame-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
  ];
  if (opts.https) directives.push("upgrade-insecure-requests");
  return directives.join("; ");
}

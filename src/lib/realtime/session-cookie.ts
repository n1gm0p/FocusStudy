/**
 * Auth.js session cookie helpers for the realtime process and client.
 * Salt for JWE decode MUST equal the cookie name used at encode time.
 */

export function sessionCookieName(
  nodeEnv: string = process.env.NODE_ENV ?? "development",
): string {
  const secure = nodeEnv === "production";
  return `${secure ? "__Secure-" : ""}authjs.session-token`;
}

export function isSecureSessionCookie(
  nodeEnv: string = process.env.NODE_ENV ?? "development",
): boolean {
  return nodeEnv === "production";
}

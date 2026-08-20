import { cookies } from "next/headers";

import { resolveTimeZone, TIMEZONE_COOKIE } from "./timezone";

/** Viewer IANA zone from the focus-tz cookie; UTC until the client writes it. */
export async function readClientTimeZone(): Promise<string> {
  const jar = await cookies();

  return resolveTimeZone(jar.get(TIMEZONE_COOKIE)?.value);
}

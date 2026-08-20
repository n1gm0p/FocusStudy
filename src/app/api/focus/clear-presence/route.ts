import { auth } from "@/lib/auth";
import { clearUserFocusing } from "@/features/focus/repository";

/** keepalive-friendly clear for tab close / browser back. */
export async function POST(): Promise<Response> {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return new Response(null, { status: 401 });
  }

  await clearUserFocusing(userId);

  return new Response(null, { status: 204 });
}

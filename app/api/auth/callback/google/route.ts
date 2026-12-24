import { getAuth } from "@/lib/auth/getAuth";

/**
 * Google's redirect back, the one auth URL the app serves. Sign-in and sign-out
 * are server actions, so no other endpoint of the library gets a route.
 */
export function GET(request: Request): Response | Promise<Response> {
  const auth = getAuth();
  if (auth) return auth.handler(request);
  return Response.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
}

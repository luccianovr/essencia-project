import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export async function requireAdmin(): Promise<void> {
  const secret = process.env.ADMIN_SESSION_SECRET;
  const ok = !!secret && (await verifySessionToken(cookies().get(SESSION_COOKIE)?.value, secret));
  if (!ok) redirect("/admin/login");
}

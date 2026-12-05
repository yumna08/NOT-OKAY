import { type NextRequest } from "next/server";
import { handleAuthAndAdminProxy } from "./lib/auth/proxy-guard";

export async function proxy(request: NextRequest) {
  return handleAuthAndAdminProxy(request);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
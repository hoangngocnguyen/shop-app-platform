import { createClient } from "@/lib/supabase/server";
import { syncUser } from "@/features/auth/api/auth";
import { NextResponse } from "next/server";
import { ROUTES } from "@/constants/routes";
import {
  resolvePostLoginRedirect,
  sanitizeNextPath,
} from "@/features/auth/utils/redirect";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = sanitizeNextPath(searchParams.get("next"));

  if (!code) {
    return NextResponse.redirect(`${origin}/`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.session?.access_token) {
    const loginUrl = new URL(ROUTES.AUTH.LOGIN, origin);
    loginUrl.searchParams.set("error", "auth_failed");
    return NextResponse.redirect(loginUrl.toString());
  }

  try {
    await syncUser(data.session.access_token);
  } catch {
    await supabase.auth.signOut();
    const loginUrl = new URL(ROUTES.AUTH.LOGIN, origin);
    loginUrl.searchParams.set("error", "sync_failed");
    return NextResponse.redirect(loginUrl.toString());
  }

  // OAuth cũng chọn đích theo `next` (nếu có & đủ quyền) và role giống đăng nhập email/password.
  let roleCode = "";
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
  if (apiUrl) {
    try {
      const meResponse = await fetch(`${apiUrl.replace(/\/$/, "")}/auth/me`, {
        headers: { Authorization: `Bearer ${data.session.access_token}` },
        cache: "no-store",
      });
      if (meResponse.ok) {
        const payload = await meResponse.json();
        roleCode = payload?.data?.role?.code ?? "";
      }
    } catch {
      // Giữ đích OAuth mặc định nếu không đọc được thông tin bổ sung.
    }
  }

  const destination = resolvePostLoginRedirect(roleCode, next);
  return NextResponse.redirect(`${origin}${destination}`);
}


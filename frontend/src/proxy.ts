import { type NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/middleware';
import { ROUTES } from '@/constants/routes';
import { sanitizeNextPath } from '@/features/auth/utils/redirect';

/**
 * File proxy.ts chuẩn chính thức từ Next.js 16+ (Thay thế cho middleware.ts cũ).
 * Chạy ở tầng Edge/Network Boundary để kiểm tra quyền truy cập trước khi request chạm vào Server/Page.
 * 
 * Tối ưu hiệu năng:
 * - Không gọi network tới Supabase Auth trên các route public (giảm ~500ms - 1200ms latency mỗi page load).
 * - Kiểm tra cookie cục bộ trước khi quyết định gọi Supabase Auth trên protected routes.
 */
export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isAuthRoute =
    pathname.startsWith(ROUTES.AUTH.LOGIN) ||
    pathname.startsWith(ROUTES.AUTH.REGISTER);

  // Các route yêu cầu đăng nhập (bắt đầu bằng /user, /admin, /shipper, /cart hoặc /checkout)
  const isProtectedRoute =
    pathname.startsWith('/user') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/shipper') ||
    pathname.startsWith('/cart') ||
    pathname.startsWith('/checkout');

  const currentPathWithQuery = `${pathname}${request.nextUrl.search}`;
  const buildLoginRedirectUrl = () => {
    const url = request.nextUrl.clone();
    url.pathname = ROUTES.AUTH.LOGIN;
    url.search = '';
    const safeNext = sanitizeNextPath(currentPathWithQuery);
    if (safeNext && safeNext !== ROUTES.HOME) {
      url.searchParams.set('next', safeNext);
    }
    return url;
  };

  // Kiểm tra xem trình duyệt có cookie Supabase auth nào không
  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && (c.name.includes('-auth-token') || c.name.includes('access-token')));

  // Trường hợp 1: Route public thông thường -> Trả về ngay lập tức, không tốn network roundtrip
  if (!isProtectedRoute && !isAuthRoute) {
    return NextResponse.next();
  }

  // Trường hợp 2: Route bảo vệ nhưng không có cookie auth -> Chuyển hướng ngay tới login (0ms) kèm next
  if (isProtectedRoute && !hasAuthCookie) {
    return NextResponse.redirect(buildLoginRedirectUrl());
  }

  // Trường hợp 3: Route auth (/login, /register) và không có cookie -> Cho phép vào ngay (0ms)
  if (isAuthRoute && !hasAuthCookie) {
    return NextResponse.next();
  }

  // Khởi tạo Supabase client chỉ khi thực sự cần xác thực token
  const { supabase, response } = createClient(request);

  if (!supabase) {
    if (isProtectedRoute) {
      return NextResponse.redirect(buildLoginRedirectUrl());
    }
    return response;
  }

  // Xác thực user với Supabase Auth
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  // Chưa đăng nhập mà cố tình vào trang bảo vệ -> redirect /login kèm next
  if (!user && isProtectedRoute) {
    const redirectResponse = NextResponse.redirect(buildLoginRedirectUrl());
    response.cookies.getAll().forEach((c) => redirectResponse.cookies.set(c.name, c.value));
    return redirectResponse;
  }

  // Supabase xác thực danh tính; quyền ứng dụng nằm trong backend nên kiểm tra /auth/me.
  const requiresAdmin = pathname.startsWith('/admin');
  const requiresShipper = pathname.startsWith('/shipper');

  if (user && (requiresAdmin || requiresShipper)) {
    const apiUrl =
      process.env.API_INTERNAL_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:8000/api/v1';
    let roleCode = '';

    if (apiUrl) {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const meResponse = await fetch(`${apiUrl.replace(/\/$/, '')}/auth/me`, {
          headers: { Authorization: `Bearer ${session?.access_token ?? ''}` },
          cache: 'no-store',
        });
        if (meResponse.ok) {
          const payload = await meResponse.json();
          roleCode = payload?.data?.role?.code?.toUpperCase() ?? '';
        }
      } catch {
        // Không xác minh được role thì đóng quyền truy cập.
      }
    }

    const isAllowed = requiresAdmin
      ? roleCode === 'ADMIN'
      : roleCode === 'SHIPPER' || roleCode === 'ADMIN';

    if (!isAllowed) {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.HOME;
      url.search = '';
      const redirectResponse = NextResponse.redirect(url);
      response.cookies.getAll().forEach((c) => redirectResponse.cookies.set(c.name, c.value));
      return redirectResponse;
    }
  }

  // Đã đăng nhập mà cố tình vào /login hoặc /register -> redirect về next (nếu hợp lệ) hoặc /
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone();
    const safeNext = sanitizeNextPath(request.nextUrl.searchParams.get('next'));
    if (safeNext) {
      const targetUrl = new URL(safeNext, request.nextUrl.origin);
      url.pathname = targetUrl.pathname;
      url.search = targetUrl.search;
    } else {
      url.pathname = ROUTES.HOME;
      url.search = '';
    }

    const redirectResponse = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => redirectResponse.cookies.set(c.name, c.value));
    return redirectResponse;
  }

  return response;
}

export const config = {
  matcher: [
    // Bỏ qua các file tĩnh, hình ảnh, favicon
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

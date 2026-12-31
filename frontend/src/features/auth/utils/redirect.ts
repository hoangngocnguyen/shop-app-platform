import { ROUTES } from "@/constants/routes";

const PENDING_CART_ACTION_KEY = "shop4u_pending_cart_action";
const PENDING_ACTION_MAX_AGE_MS = 30 * 60 * 1000;

export interface PendingCartAction {
  productId: number;
  quantity: number;
  productName?: string;
  createdAt: number;
}

const AUTH_ROUTE_PREFIXES = [
  ROUTES.AUTH.LOGIN,
  ROUTES.AUTH.REGISTER,
  ROUTES.AUTH.CALLBACK,
  ROUTES.AUTH.FORGOT_PASSWORD,
  ROUTES.AUTH.RESET_PASSWORD,
];

/**
 * Kiểm tra và chuẩn hóa đường dẫn `next` để chặn open redirect và vòng lặp trang auth.
 * Trả về đường dẫn nội bộ hợp lệ (gồm query/hash) hoặc `null` nếu không hợp lệ.
 */
export function sanitizeNextPath(raw: string | null | undefined): string | null {
  if (!raw) return null;

  let decoded: string;
  try {
    decoded = decodeURIComponent(raw).trim();
  } catch {
    return null;
  }

  if (!decoded.startsWith("/") || decoded.startsWith("//") || decoded.includes("\\")) {
    return null;
  }

  // Tránh vòng lặp redirect quay lại các trang auth
  const pathOnly = decoded.split(/[?#]/, 1)[0];
  if (AUTH_ROUTE_PREFIXES.some((prefix) => pathOnly === prefix || pathOnly.startsWith(`${prefix}/`))) {
    return null;
  }

  return decoded;
}

/**
 * Tạo URL đăng nhập kèm query `next` khi có đường dẫn cần quay lại.
 */
export function buildLoginUrl(nextPath?: string | null): string {
  const safeNext = sanitizeNextPath(nextPath);
  if (!safeNext || safeNext === ROUTES.HOME) {
    return ROUTES.AUTH.LOGIN;
  }
  return `${ROUTES.AUTH.LOGIN}?next=${encodeURIComponent(safeNext)}`;
}

/**
 * Tạo URL đăng ký giữ nguyên query `next` nếu đang có.
 */
export function buildRegisterUrl(nextPath?: string | null): string {
  const safeNext = sanitizeNextPath(nextPath);
  if (!safeNext || safeNext === ROUTES.HOME) {
    return ROUTES.AUTH.REGISTER;
  }
  return `${ROUTES.AUTH.REGISTER}?next=${encodeURIComponent(safeNext)}`;
}

/**
 * Xác định trang đích sau khi đăng nhập thành công dựa trên `next` và vai trò.
 * - Có `next` hợp lệ và user có quyền truy cập → quay lại đúng `next`.
 * - Không có `next` (đăng nhập chủ động / lần đầu) → điều hướng mặc định theo vai trò.
 */
export function resolvePostLoginRedirect(
  roleCode?: string | null,
  rawNextPath?: string | null,
): string {
  const normalizedRole = roleCode?.toUpperCase() ?? "";
  const defaultDestination =
    normalizedRole === "ADMIN"
      ? ROUTES.ADMIN.DASHBOARD
      : normalizedRole === "SHIPPER"
        ? ROUTES.SHIPPER.ORDERS
        : ROUTES.HOME;

  const safeNext = sanitizeNextPath(rawNextPath);
  if (!safeNext) {
    return defaultDestination;
  }

  const pathOnly = safeNext.split(/[?#]/, 1)[0];
  if (pathOnly.startsWith("/admin") && normalizedRole !== "ADMIN") {
    return defaultDestination;
  }
  if (
    pathOnly.startsWith("/shipper") &&
    normalizedRole !== "SHIPPER" &&
    normalizedRole !== "ADMIN"
  ) {
    return defaultDestination;
  }

  return safeNext;
}

/**
 * Lưu thao tác thêm sản phẩm vào giỏ hàng đang chờ đăng nhập (chỉ dùng phía client).
 */
export function savePendingCartAction(action: Omit<PendingCartAction, "createdAt">): void {
  if (typeof window === "undefined") return;
  try {
    const payload: PendingCartAction = {
      ...action,
      createdAt: Date.now(),
    };
    window.sessionStorage.setItem(PENDING_CART_ACTION_KEY, JSON.stringify(payload));
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

/**
 * Xóa thao tác giỏ hàng đang chờ (nếu người dùng chuyển sang luồng khác).
 */
export function clearPendingCartAction(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_CART_ACTION_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

/**
 * Đọc và xóa nguyên tử thao tác giỏ hàng đang chờ để tránh thêm trùng lặp.
 */
export function consumePendingCartAction(): PendingCartAction | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_CART_ACTION_KEY);
    if (!raw) return null;

    window.sessionStorage.removeItem(PENDING_CART_ACTION_KEY);
    const parsed = JSON.parse(raw) as Partial<PendingCartAction>;
    if (
      typeof parsed.productId !== "number" ||
      !Number.isFinite(parsed.productId) ||
      parsed.productId <= 0 ||
      typeof parsed.quantity !== "number" ||
      !Number.isFinite(parsed.quantity) ||
      parsed.quantity <= 0 ||
      typeof parsed.createdAt !== "number" ||
      Date.now() - parsed.createdAt > PENDING_ACTION_MAX_AGE_MS
    ) {
      return null;
    }

    return {
      productId: parsed.productId,
      quantity: parsed.quantity,
      productName: typeof parsed.productName === "string" ? parsed.productName : undefined,
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
}

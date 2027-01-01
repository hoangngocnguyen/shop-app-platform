export const ROUTES = {
  HOME: '/',
  AUTH: {
    LOGIN: '/login',
    REGISTER: '/register',
    CALLBACK: '/auth-callback',
    FORGOT_PASSWORD: '/forgot-password',
    RESET_PASSWORD: '/reset-password',
  },
  USER: {
    PROFILE: '/user/profile',
    ADDRESS: '/user/shipping-address',
    ORDERS: '/user/orders',
    REVIEWS: '/user/reviews',
  },
  ABOUT: {
    FAQ: '/about/faq',
    SHIPPING: '/about/shipping',
    TERM: '/about/term',
    RETURN_POLICY: '/about/return-policy',
  },
  PRODUCTS: {
    DETAIL: (id: number | string) => `/products/${id}`,
  },
  POSTS: {
    ROOT: '/posts',
    TOPIC: (topic: string) => `/posts/${topic}`,
    DETAIL: (topic: string, slug: string) => `/posts/${topic}/${slug}`,
  },
  CART: '/cart',
  FLASH_SALE: '/flash-sale',
  CHECKOUT: '/checkout',
  CHECKOUT_TEST: '/checkout/test',
  CHECKOUT_SUCCESS: '/checkout/success',
  PRODUCT_DETAIL: '/products/6',
  PAYMENT: '/payment',
  PAYMENT_RESULT: '/payment/result',
  STORES: '/stores',
  ADMIN: {
    DASHBOARD: '/admin',
    PRODUCTS: '/admin/product',
    STOCK_RECEIPTS: '/admin/stock-receipts',
    CATEGORIES: '/admin/category',
    BANNERS: '/admin/banners',
    POSTS: '/admin/posts',
    ORDERS: '/admin/orders',
    DELIVERY: '/admin/delivery',
    FLASH_SALES: '/admin/flash-sale',
    STATISTICS: '/admin/statistics',
    USERS: '/admin/users',
  },
  SHIPPER: {
    ORDERS: '/shipper/orders',
  },
} as const;


/**
 * Tiêu đề chuẩn cho các trang thuộc khu vực tài khoản người dùng (/user/*).
 */
export const USER_PAGE_TITLES = {
  ORDERS: "Lịch sử đơn hàng",
  REVIEWS: "Đánh giá sản phẩm",
  PROFILE: "Hồ sơ cá nhân",
  ADDRESS: "Địa chỉ giao hàng",
  CART: "Giỏ hàng",
} as const;

/**
 * Ánh xạ đường dẫn sang nhãn hiển thị tự động trên thanh Breadcrumb của UserLayout.
 */
export const USER_ROUTE_LABELS: Record<string, string> = {
  [ROUTES.USER.ORDERS]: USER_PAGE_TITLES.ORDERS,
  [ROUTES.USER.REVIEWS]: USER_PAGE_TITLES.REVIEWS,
  [ROUTES.USER.PROFILE]: USER_PAGE_TITLES.PROFILE,
  [ROUTES.USER.ADDRESS]: USER_PAGE_TITLES.ADDRESS,
  [ROUTES.CART]: USER_PAGE_TITLES.CART,
};
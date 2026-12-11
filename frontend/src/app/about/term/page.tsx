import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  FileText,
  HelpCircle,
  Home,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
  UserCheck,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";

const COMMITMENTS = [
  {
    title: "100% Chính hãng",
    desc: "Hoàn tiền 200% nếu phát hiện hàng giả.",
    icon: ShieldCheck,
  },
  {
    title: "Giao hàng nội bộ",
    desc: "Nhân viên shop trực tiếp giao tận tay.",
    icon: Truck,
  },
  {
    title: "Bảo mật tuyệt đối",
    desc: "Thông tin khách hàng được mã hóa an toàn.",
    icon: Lock,
  },
];

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-surface-bg text-text-main">
      <main className="mx-auto max-w-7xl px-4 py-6 md:py-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex items-center gap-2 overflow-x-auto whitespace-nowrap text-xs text-text-muted sm:text-sm"
        >
          <Link
            href={ROUTES.HOME}
            className="inline-flex items-center gap-1.5 font-medium text-text-sub transition-colors hover:text-primary"
          >
            <Home className="size-3.5" aria-hidden="true" />
            <span>Trang chủ</span>
          </Link>
          <span>/</span>
          <span className="font-semibold text-text-main">
            Điều khoản sử dụng
          </span>
        </nav>

        {/* Hero Banner */}
        <section className="mb-6 rounded-2xl bg-primary px-6 py-8 text-primary-contrast md:px-10 md:py-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
              <FileText className="size-3.5" aria-hidden="true" />
              <span>Thỏa thuận người dùng</span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
              Điều khoản &amp; Quy định
            </h1>
            <p className="text-xs leading-relaxed text-white/85 md:text-sm">
              Quy định sử dụng dịch vụ tại HoangShop nhằm đảm bảo minh bạch, an
              toàn và bảo vệ quyền lợi tối đa cho quý khách hàng.
            </p>
          </div>
        </section>

        {/* Nội dung chính + Sidebar */}
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Cột trái: Nội dung điều khoản */}
          <div className="w-full lg:w-3/4">
            <div className="space-y-7 rounded-2xl border border-surface-border bg-surface-card p-5 sm:p-8">
              <p className="border-b border-surface-border pb-5 text-xs leading-relaxed text-text-sub sm:text-sm">
                Chào mừng bạn đến với{" "}
                <strong className="font-semibold text-primary">HoangShop</strong>.
                Khi truy cập và sử dụng dịch vụ của chúng tôi, bạn đã đồng ý
                tuân thủ các quy định dưới đây nhằm đảm bảo trải nghiệm mua sắm
                an toàn và minh bạch nhất.
              </p>

              {/* Mục 01 */}
              <section className="space-y-3.5">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <UserCheck className="size-4" aria-hidden="true" />
                  </span>
                  <span>01. Trách nhiệm người dùng</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Cung cấp chính xác thông tin cá nhân (Họ tên, Số điện
                      thoại, Địa chỉ giao hàng). HoangShop không chịu trách
                      nhiệm đối với các đơn hàng thất lạc do thông tin sai lệch.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Tuyệt đối không sử dụng công cụ can thiệp trái phép vào hệ
                      thống website hoặc làm thay đổi cấu trúc dữ liệu của cửa
                      hàng.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 02 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <CreditCard className="size-4" aria-hidden="true" />
                  </span>
                  <span>02. Quy định đặt hàng &amp; Thanh toán</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Vì chúng tôi thực hiện{" "}
                      <strong className="font-semibold text-text-main">
                        vận chuyển nội bộ
                      </strong>
                      , đơn hàng sẽ được nhân viên tư vấn gọi điện xác nhận
                      trước khi giao.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Khách hàng có quyền linh hoạt chọn thanh toán khi nhận hàng
                      (COD) hoặc chuyển khoản qua ngân hàng.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Đối với các đơn hàng đặc thù hoặc có giá trị trên{" "}
                      <strong className="font-semibold text-text-main">
                        20.000.000đ
                      </strong>
                      , cửa hàng có thể thỏa thuận yêu cầu đặt cọc trước 10%.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 03 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Sparkles className="size-4" aria-hidden="true" />
                  </span>
                  <span>03. Chính sách về giá &amp; Khuyến mãi</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Giá niêm yết trên website là giá chính thức (đã bao gồm
                      VAT) và có hiệu lực tại thời điểm bạn đặt hàng thành công.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      Các mã ưu đãi/khuyến mãi chỉ có giá trị trong thời hạn quy
                      định và không có giá trị quy đổi thành tiền mặt.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 04 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Lock className="size-4" aria-hidden="true" />
                  </span>
                  <span>04. Bảo mật thông tin &amp; Điều khoản chung</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Quyền riêng tư:
                      </strong>{" "}
                      Thông tin của bạn được cam kết bảo mật tuyệt đối, chỉ sử
                      dụng cho mục đích xác nhận đơn hàng, giao hàng và kích
                      hoạt bảo hành.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Thay đổi quy định:
                      </strong>{" "}
                      HoangShop có quyền cập nhật bổ sung nội dung điều khoản để
                      phù hợp với thực tế. Nội dung thay đổi sẽ có hiệu lực ngay
                      khi đăng tải công khai.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Chân trang phiên bản */}
              <div className="flex flex-col items-center justify-between gap-2 border-t border-surface-border pt-5 text-xs text-text-muted sm:flex-row">
                <p>Phiên bản: 2.0.26 (Cập nhật 2026)</p>
                <p>Bản quyền thuộc về &copy; HoangShop</p>
              </div>
            </div>
          </div>

          {/* Cột phải: Sidebar */}
          <aside className="w-full lg:w-1/4">
            <div className="sticky top-6 space-y-4">
              {/* Cam kết từ HoangShop */}
              <div className="space-y-4 rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="border-b border-surface-border pb-2.5 text-xs font-bold uppercase tracking-wider text-primary">
                  Cam kết từ HoangShop
                </h3>
                <ul className="space-y-3.5">
                  {COMMITMENTS.map((item) => {
                    const IconComp = item.icon;
                    return (
                      <li key={item.title} className="flex items-start gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                          <IconComp className="size-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-text-main">
                            {item.title}
                          </h4>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-text-sub">
                            {item.desc}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Liên hệ tư vấn */}
              <div className="space-y-3 rounded-2xl border border-primary/20 bg-primary p-5 text-primary-contrast">
                <h3 className="text-sm font-bold">Cần tư vấn thêm?</h3>
                <p className="text-xs leading-relaxed text-white/90">
                  Đường dây nóng hỗ trợ khách hàng 24/7 sẵn sàng giải đáp mọi
                  thắc mắc của bạn.
                </p>
                <a
                  href="tel:0123456789"
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-xs font-bold text-primary transition-colors hover:bg-white/90 sm:text-sm"
                >
                  <Phone className="size-4" aria-hidden="true" />
                  <span>0123 456 789</span>
                </a>
              </div>

              {/* Liên kết trang Hỏi đáp */}
              <div className="rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-text-main">
                  <HelpCircle
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>Bạn còn câu hỏi khác?</span>
                </h3>
                <p className="mb-3 text-xs leading-relaxed text-text-sub">
                  Xem ngay danh sách giải đáp thắc mắc tại trung tâm trợ giúp.
                </p>
                <Link
                  href={ROUTES.ABOUT.FAQ}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Xem trang Hỏi đáp (FAQ)</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
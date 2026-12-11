// Trang Chính sách vận chuyển tĩnh: Render trên Server (RSC) để tối ưu SEO và giảm kích thước bundle
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  HeartHandshake,
  HelpCircle,
  Home,
  MapPin,
  Phone,
  PhoneCall,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";

const DELIVERY_STEPS = [
  {
    step: "BƯỚC 1",
    title: "Xác nhận đơn hàng",
    desc: "Hệ thống tự động ghi nhận & xử lý ngay sau khi đặt",
    icon: ClipboardCheck,
  },
  {
    step: "BƯỚC 2",
    title: "Kiểm tra & Liên hệ",
    desc: "Gọi điện báo giờ giao & chuẩn bị hàng theo yêu cầu",
    icon: PhoneCall,
  },
  {
    step: "BƯỚC 3",
    title: "Giao hàng & Thử máy",
    desc: "Giao tận nơi, hỗ trợ lên tay thử & kích hoạt bảo hành",
    icon: HeartHandshake,
  },
];

export default function ShippingPolicyPage() {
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
            Chính sách vận chuyển
          </span>
        </nav>

        {/* Hero Banner */}
        <section className="mb-6 rounded-2xl bg-primary px-6 py-8 text-primary-contrast md:px-10 md:py-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
              <Truck className="size-3.5" aria-hidden="true" />
              <span>Đội ngũ vận chuyển nội bộ</span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
              Chính sách vận chuyển tận nơi
            </h1>
            <p className="text-xs leading-relaxed text-white/85 md:text-sm">
              An toàn tuyệt đối – Giao hàng trực tiếp bởi đội ngũ chuyên nghiệp
              của HoangShop. Khách hàng được kiểm tra &amp; thử sản phẩm trước
              khi thanh toán.
            </p>
          </div>
        </section>

        {/* Quy trình giao hàng 3 bước */}
        <section className="mb-6">
          <h2 className="mb-3.5 text-sm font-bold uppercase tracking-wider text-text-sub">
            Quy trình giao hàng trực tiếp
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 md:gap-4">
            {DELIVERY_STEPS.map((item) => {
              const IconComp = item.icon;
              return (
                <div
                  key={item.step}
                  className="flex flex-col items-center rounded-2xl border border-surface-border bg-surface-card p-5 text-center"
                >
                  <div className="mb-3 flex size-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <IconComp className="size-5" aria-hidden="true" />
                  </div>
                  <span className="mb-1.5 rounded-md bg-primary-light/70 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-primary">
                    {item.step}
                  </span>
                  <h3 className="text-sm font-bold text-text-main">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-text-sub">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nội dung chính + Sidebar */}
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Cột trái: Chi tiết chính sách */}
          <div className="w-full lg:w-3/4">
            <div className="space-y-7 rounded-2xl border border-surface-border bg-surface-card p-5 sm:p-8">
              <p className="border-b border-surface-border pb-5 text-xs leading-relaxed text-text-sub sm:text-sm">
                Tại{" "}
                <strong className="font-semibold text-primary">HoangShop</strong>,
                chúng tôi không sử dụng các đơn vị vận chuyển trung gian nhằm
                đảm bảo mỗi sản phẩm đến tay bạn luôn được bảo quản trong điều
                kiện tốt nhất và giao bởi chính đội ngũ nhân viên tận tâm của
                shop.
              </p>

              {/* Mục 01 */}
              <section className="space-y-3.5">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Truck className="size-4" aria-hidden="true" />
                  </span>
                  <span>01. Phạm vi &amp; Chi phí vận chuyển</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Khu vực nội thành:
                      </strong>{" "}
                      Miễn phí vận chuyển cho đơn hàng từ{" "}
                      <strong className="font-semibold text-text-main">
                        1.000.000đ
                      </strong>
                      .
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Khu vực ngoại thành:
                      </strong>{" "}
                      Phí vận chuyển đồng giá{" "}
                      <strong className="font-semibold text-text-main">
                        30.000đ
                      </strong>
                      .
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Đặc quyền:
                      </strong>{" "}
                      Khách hàng được{" "}
                      <strong className="font-semibold text-text-main">
                        mở hộp và lên tay thử
                      </strong>{" "}
                      trực tiếp cùng nhân viên trước khi quyết định nhận hàng.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 02 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <ShieldCheck className="size-4" aria-hidden="true" />
                  </span>
                  <span>02. Quy trình giao nhận trực tiếp</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Xác nhận đơn hàng:
                      </strong>{" "}
                      Hệ thống tự động ghi nhận đơn hàng ngay khi bạn hoàn tất
                      đặt hàng trực tuyến.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Chuẩn bị &amp; Liên hệ:
                      </strong>{" "}
                      Nhân viên kỹ thuật kiểm tra máy, chỉnh giờ chuẩn và{" "}
                      <strong className="font-semibold text-text-main">
                        gọi điện báo khách hàng
                      </strong>
                      . Bạn có thể yêu cầu đóng gói quà hoặc chỉnh dây đeo trước
                      khi giao.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Giao hàng tận nhà:
                      </strong>{" "}
                      Đội ngũ vận chuyển giao tận nơi. Bạn hoàn toàn có quyền từ
                      chối nhận nếu sản phẩm không đúng mô tả hoặc xuất hiện tì
                      vết.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 03 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Clock className="size-4" aria-hidden="true" />
                  </span>
                  <span>03. Thời gian giao hàng</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Đơn hàng buổi sáng:
                      </strong>{" "}
                      Giao ngay trong chiều cùng ngày.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Đơn hàng buổi tối:
                      </strong>{" "}
                      Giao trước 10h sáng ngày hôm sau.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Hẹn giờ giao:
                      </strong>{" "}
                      Bạn có thể chủ động hẹn khung giờ giao cụ thể để phù hợp
                      nhất với lịch trình làm việc.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Lưu ý quan trọng */}
              <div className="space-y-1.5 rounded-2xl border border-primary/20 bg-primary-light/40 p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-primary sm:text-base">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  <span>Lưu ý quan trọng</span>
                </h3>
                <p className="text-xs leading-relaxed text-text-sub sm:text-sm">
                  Vì đây là dịch vụ giao hàng nội bộ nhằm đảm bảo an toàn cao
                  nhất cho sản phẩm giá trị, chúng tôi phục vụ trong khu vực hỗ
                  trợ. Quý khách vui lòng đồng kiểm sản phẩm cùng nhân viên giao
                  hàng trước khi ký nhận.
                </p>
              </div>
            </div>
          </div>

          {/* Cột phải: Sidebar */}
          <aside className="w-full lg:w-1/4">
            <div className="sticky top-6 space-y-4">
              {/* Dịch vụ giao siêu tốc */}
              <div className="space-y-2.5 rounded-2xl border border-primary/20 bg-primary p-5 text-primary-contrast">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider">
                  <Truck className="size-3.5" aria-hidden="true" />
                  <span>Dịch vụ ưu tiên</span>
                </span>
                <h3 className="text-base font-bold">Giao hàng siêu tốc</h3>
                <p className="text-xs leading-relaxed text-white/90">
                  Nhận hàng siêu tốc trong vòng{" "}
                  <strong className="font-bold text-white">2h – 4h</strong> đối
                  với tất cả đơn hàng khu vực nội thành.
                </p>
              </div>

              {/* Thông tin liên hệ */}
              <div className="space-y-3.5 rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="border-b border-surface-border pb-2.5 text-sm font-bold text-text-main">
                  Thông tin liên hệ
                </h3>
                <ul className="space-y-3 text-xs text-text-sub">
                  <li className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                      <Phone className="size-4" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-primary">
                        Hỗ trợ khẩn cấp (24/7)
                      </span>
                      <a
                        href="tel:0123456789"
                        className="text-sm font-bold text-text-main transition-colors hover:text-primary"
                      >
                        0123.456.789
                      </a>
                    </div>
                  </li>
                  <li className="flex items-start gap-2.5 pt-0.5">
                    <MapPin
                      className="mt-0.5 size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Địa chỉ:
                      </strong>{" "}
                      Đồng Bào, Đan Điền, Thành phố Huế
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Clock
                      className="size-4 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Giờ làm việc:
                      </strong>{" "}
                      08:00 – 21:00 hàng ngày
                    </span>
                  </li>
                </ul>
              </div>

              {/* Liên kết trang Hỏi đáp */}
              <div className="rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-text-main">
                  <HelpCircle
                    className="size-4 text-primary"
                    aria-hidden="true"
                  />
                  <span>Bạn còn thắc mắc khác?</span>
                </h3>
                <p className="mb-3 text-xs leading-relaxed text-text-sub">
                  Tra cứu các câu hỏi thường gặp hoặc liên hệ bộ phận hỗ trợ tư
                  vấn.
                </p>
                <Link
                  href={ROUTES.ABOUT.FAQ}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Trang Hỏi đáp (FAQ)</span>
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
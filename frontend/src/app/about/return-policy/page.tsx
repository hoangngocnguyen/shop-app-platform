import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Headset,
  HelpCircle,
  Home,
  PackageCheck,
  Phone,
  ShieldCheck,
  Sparkles,
  Truck,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";

const POLICY_STEPS = [
  { num: "01", title: "Kiểm hàng tại chỗ", desc: "Đồng kiểm khi nhận" },
  { num: "02", title: "7 Ngày đổi trả", desc: "1 đổi 1 lỗi NSX" },
  { num: "03", title: "Miễn phí ship", desc: "Khi sản phẩm bị lỗi" },
  { num: "04", title: "Hỗ trợ 24/7", desc: "Xử lý trong 24h" },
];

export default function ReturnPolicyPage() {
  return (
    <div className="min-h-screen bg-surface-bg text-text-main">
      <main className="mx-auto max-w-[1240px] px-4 py-6 md:py-8">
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
            Chính sách đổi trả &amp; Bảo hành
          </span>
        </nav>

        {/* Hero Banner */}
        <section className="mb-6 rounded-2xl bg-primary px-6 py-8 text-primary-contrast md:px-10 md:py-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              <span>An tâm mua sắm tại HoangShop</span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
              Chính sách đổi trả &amp; Bảo hành
            </h1>
            <p className="text-xs leading-relaxed text-white/85 md:text-sm">
              Cam kết bảo vệ quyền lợi tối đa cho khách hàng. Đổi trả dễ dàng,
              minh bạch và hoàn toàn miễn phí nếu phát sinh lỗi từ nhà bán hàng.
            </p>
          </div>
        </section>

        {/* 4 Quyền lợi nổi bật */}
        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {POLICY_STEPS.map((step) => (
            <div
              key={step.num}
              className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-card p-3.5 md:p-4"
            >
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-xs font-bold text-primary sm:text-sm">
                {step.num}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-xs font-bold text-text-main md:text-sm">
                  {step.title}
                </h2>
                <p className="mt-0.5 truncate text-[11px] text-text-muted">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </section>

        {/* Nội dung chính + Sidebar */}
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Cột trái: Chi tiết chính sách */}
          <div className="w-full lg:w-3/4">
            <div className="space-y-7 rounded-2xl border border-surface-border bg-surface-card p-5 sm:p-8">
              <p className="border-b border-surface-border pb-5 text-xs leading-relaxed text-text-sub sm:text-sm">
                Tại <strong className="font-semibold text-primary">HoangShop</strong>, sự an tâm của khách hàng luôn là ưu tiên hàng đầu. Với đội ngũ giao hàng nội bộ chuyên nghiệp, quý khách luôn có quyền kiểm tra kỹ lưỡng sản phẩm trước khi thanh toán và nhận hàng.
              </p>

              {/* Mục 01 */}
              <section className="space-y-3.5">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <PackageCheck className="size-4" aria-hidden="true" />
                  </span>
                  <span>01. Đặc quyền kiểm hàng &amp; trả hàng tại chỗ</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Kiểm tra thoải mái:
                      </strong>{" "}
                      Khi nhân viên giao hàng đến, quý khách vui lòng mở kiện
                      hàng kiểm tra ngoại quan (màu sắc, mẫu mã, trầy xước).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Trả hàng ngay:
                      </strong>{" "}
                      Nếu phát hiện sản phẩm lỗi, sai mẫu hoặc không đúng mô tả,
                      quý khách có quyền{" "}
                      <strong className="font-semibold text-text-main">
                        từ chối nhận hàng
                      </strong>{" "}
                      và trả lại ngay cho nhân viên giao hàng mà{" "}
                      <strong className="font-semibold text-text-main">
                        không mất bất kỳ chi phí nào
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
                        Yêu cầu:
                      </strong>{" "}
                      Sản phẩm trả lại tại chỗ phải còn đầy đủ phụ kiện, quà
                      tặng và hóa đơn đi kèm.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 02 */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-text-main sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                    <Clock className="size-4" aria-hidden="true" />
                  </span>
                  <span>02. Quy định đổi trả sau khi đã nhận (trong 7 ngày)</span>
                </h2>
                <ul className="space-y-2.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Lỗi kỹ thuật:
                      </strong>{" "}
                      Hỗ trợ 1 đổi 1 miễn phí nếu sản phẩm phát sinh lỗi từ nhà
                      sản xuất (đối với đồ điện tử, đồng hồ, máy móc).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Điều kiện:
                      </strong>{" "}
                      Sản phẩm còn nguyên tem mác, seal niêm phong (nếu có) và
                      chưa có dấu hiệu can thiệp vật lý hoặc sử dụng sai cách.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5 rounded-xl bg-surface-bg/70 px-4 py-3">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-status-success"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-semibold text-text-main">
                        Đổi mẫu:
                      </strong>{" "}
                      Hỗ trợ đổi sang mẫu khác có giá trị tương đương hoặc cao
                      hơn (khách hàng thanh toán phần chênh lệch và phí vận
                      chuyển phát sinh).
                    </span>
                  </li>
                </ul>
              </section>

              {/* Mục 03: Trường hợp từ chối đổi trả */}
              <section className="space-y-3.5 border-t border-surface-border pt-6">
                <h2 className="flex items-center gap-2.5 text-base font-bold text-status-error sm:text-lg">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-status-error-bg text-status-error">
                    <AlertCircle className="size-4" aria-hidden="true" />
                  </span>
                  <span>03. Các trường hợp từ chối đổi trả</span>
                </h2>
                <ul className="space-y-2.5 rounded-2xl border border-status-error/25 bg-status-error-bg/60 p-4 text-xs leading-relaxed text-text-main sm:p-5 sm:text-sm">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-status-error" />
                    <span>
                      Sản phẩm hư hỏng do tác động ngoại lực sau khi khách hàng
                      đã ký xác nhận nhận hàng (rơi vỡ, thấm nước, cháy nổ).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-status-error" />
                    <span>
                      Các mặt hàng thuộc danh mục hạn chế (quà tặng khuyến mãi,
                      hàng thanh lý bỏ mẫu).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-status-error" />
                    <span>
                      Quá thời hạn 07 ngày kể từ ngày hiển thị trên hóa đơn giao
                      hàng.
                    </span>
                  </li>
                </ul>
              </section>

              {/* Chi phí vận chuyển đổi trả */}
              <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary-light/40 p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-primary sm:text-base">
                  <Truck className="size-4 shrink-0" aria-hidden="true" />
                  <span>Chi phí vận chuyển đổi trả</span>
                </h3>
                <ul className="space-y-1.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                  <li>
                    •{" "}
                    <strong className="font-semibold text-text-main">
                      Lỗi từ shop (giao sai, sản phẩm lỗi):
                    </strong>{" "}
                    <span className="font-semibold text-primary">
                      Miễn phí 100%
                    </span>{" "}
                    phí vận chuyển 2 chiều.
                  </li>
                  <li>
                    •{" "}
                    <strong className="font-semibold text-text-main">
                      Theo nhu cầu cá nhân của khách hàng:
                    </strong>{" "}
                    Quý khách vui lòng thanh toán phí ship theo biểu giá của đơn
                    vị vận chuyển.
                  </li>
                </ul>
              </div>
            </div>
          </div>

          {/* Cột phải: Sidebar */}
          <aside className="w-full lg:w-1/4">
            <div className="sticky top-6 space-y-4">
              {/* Liên hệ hỗ trợ */}
              <div className="space-y-3 rounded-2xl border border-primary/20 bg-primary p-5 text-primary-contrast">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/85">
                  <Headset className="size-4" aria-hidden="true" />
                  <span>Cần hỗ trợ ngay?</span>
                </div>
                <p className="text-xs leading-relaxed text-white/90">
                  Đội ngũ chăm sóc khách hàng luôn sẵn sàng hỗ trợ giải đáp mọi
                  thắc mắc của bạn 24/7.
                </p>

                <a
                  href="tel:0123456789"
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-xs font-bold text-primary transition-colors hover:bg-white/90 sm:text-sm"
                >
                  <Phone className="size-4" aria-hidden="true" />
                  <span>0123 456 789</span>
                </a>
              </div>

              {/* Ưu đãi đổi trả */}
              <div className="space-y-2.5 rounded-2xl border border-primary/25 bg-primary-light/50 p-5">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-primary">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  <span>Ưu đãi năm 2026</span>
                </span>
                <p className="text-xs leading-relaxed text-text-main sm:text-sm">
                  Đặc quyền mua sắm Tết: Gia hạn thời gian đổi trả sản phẩm lên
                  đến <strong className="font-bold text-primary">15 ngày</strong>.
                </p>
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
                  Xem danh sách giải đáp các thắc mắc thường gặp tại trung tâm
                  trợ giúp.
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
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronDown,
  Clock,
  Headset,
  Home,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  X,
} from "lucide-react";
import { ROUTES } from "@/constants/routes";

interface FAQItem {
  id: number;
  category: "order" | "shipping" | "warranty";
  question: string;
  answer: string[];
}

const FAQ_DATA: FAQItem[] = [
  {
    id: 1,
    category: "order",
    question: "Làm sao để tôi biết đã đặt hàng thành công?",
    answer: [
      "Sau khi bạn nhấn nút **Đặt hàng**, hệ thống sẽ gửi một **Email xác nhận** tự động vào hòm thư của bạn.",
      "Đồng thời, trong vòng 30 phút (giờ hành chính), nhân viên HoangShop sẽ **gọi điện trực tiếp** để xác nhận thông tin giao hàng.",
    ],
  },
  {
    id: 2,
    category: "shipping",
    question: "Quy trình nhận hàng diễn ra như thế nào?",
    answer: [
      "1. Nhân viên shop gọi báo trước khi giao 15 - 30 phút.",
      "2. Bạn nhận hàng và **được quyền mở hộp kiểm tra** sản phẩm tại chỗ.",
      "3. Nếu hài lòng, bạn ký xác nhận và thanh toán (nếu chọn thanh toán khi nhận hàng COD).",
      "4. Nhân viên sẽ kích hoạt bảo hành điện tử ngay sau đó.",
    ],
  },
  {
    id: 3,
    category: "shipping",
    question: "Tôi có thể yêu cầu giao hàng vào giờ cụ thể không?",
    answer: [
      "Hoàn toàn được. Vì chúng tôi sử dụng **đội ngũ giao hàng nội bộ**, bạn có thể thỏa thuận trực tiếp với nhân viên xác nhận đơn hàng về khung giờ có mặt tại nhà *(Ví dụ: Sau 18h hoặc chiều Thứ 7)*.",
    ],
  },
  {
    id: 4,
    category: "warranty",
    question: "Shop bán đa dạng mặt hàng, bảo hành có khác nhau không?",
    answer: [
      "Tất cả sản phẩm chính hãng tại HoangShop đều tuân thủ chính sách bảo hành của nhà sản xuất.",
      "Ngoài ra, chúng tôi tặng thêm gói **Bảo trì miễn phí** tại cửa hàng đối với các sản phẩm gia dụng và điện tử.",
    ],
  },
  {
    id: 5,
    category: "order",
    question: "Tôi có thể hủy hoặc thay đổi thông tin đơn hàng sau khi đặt không?",
    answer: [
      "Bạn có thể hủy hoặc chỉnh sửa đơn hàng bằng cách gọi trực tiếp đến **Hotline 0123 456 789** trước khi đơn hàng chuyển sang trạng thái *Đang giao*, hoặc thao tác tại mục **Quản lý đơn hàng** trong tài khoản cá nhân.",
    ],
  },
  {
    id: 6,
    category: "warranty",
    question: "Chính sách 1 đổi 1 trong vòng 7 ngày áp dụng ra sao?",
    answer: [
      "Sản phẩm áp dụng đổi trả 1 đổi 1 nếu phát sinh **lỗi từ nhà sản xuất** trong vòng 7 ngày đầu tiên kể từ khi nhận hàng.",
      "Sản phẩm đổi trả cần giữ nguyên tem mác, hộp đựng và phụ kiện đi kèm.",
    ],
  },
];

const CATEGORIES = [
  { id: "all", label: "Tất cả", icon: null },
  { id: "order", label: "Đơn hàng", icon: ShoppingBag },
  { id: "shipping", label: "Vận chuyển", icon: Truck },
  { id: "warranty", label: "Bảo hành & Đổi trả", icon: ShieldCheck },
] as const;

const HIGHLIGHTS = [
  {
    title: "Giao siêu tốc",
    desc: "Nội thành trong 2H",
    icon: Truck,
  },
  {
    title: "Chính hãng 100%",
    desc: "Bảo hành điện tử",
    icon: ShieldCheck,
  },
  {
    title: "Đổi trả 7 ngày",
    desc: "Lỗi là đổi mới",
    icon: RotateCcw,
  },
  {
    title: "Hỗ trợ 24/7",
    desc: "Tư vấn tận tâm",
    icon: Headset,
  },
];

function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*.*?\*\*|\*.*?\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={index} className="font-semibold text-text-main">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <em key={index} className="italic text-text-sub">
              {part.slice(1, -1)}
            </em>
          );
        }
        return part;
      })}
    </>
  );
}

export default function FAQPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [openId, setOpenId] = useState<number | null>(1);

  const filteredFaqs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return FAQ_DATA.filter((item) => {
      const matchCategory =
        selectedCategory === "all" || item.category === selectedCategory;
      if (!matchCategory) return false;
      if (!query) return true;

      return (
        item.question.toLowerCase().includes(query) ||
        item.answer.some((line) => line.toLowerCase().includes(query))
      );
    });
  }, [searchQuery, selectedCategory]);

  const toggleAccordion = (id: number) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="min-h-screen bg-surface-bg text-text-main">
      <main className="mx-auto max-w-[1240px] px-4 py-6 md:py-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-5 flex items-center gap-2 text-xs text-text-muted sm:text-sm"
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
            Hỏi đáp &amp; Hướng dẫn
          </span>
        </nav>

        {/* Hero Search Banner */}
        <section className="mb-6 rounded-2xl bg-primary px-6 py-8 text-primary-contrast md:px-10 md:py-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-block rounded-lg bg-white/15 px-3 py-1 text-xs font-semibold tracking-wide">
              Trung tâm hỗ trợ HoangShop
            </span>
            <h1 className="text-2xl font-bold tracking-tight md:text-4xl">
              Chúng tôi có thể giúp gì cho bạn?
            </h1>
            <p className="text-xs leading-relaxed text-white/85 md:text-sm">
              Tra cứu nhanh câu hỏi thường gặp về đơn hàng, chính sách đổi trả,
              bảo hành và dịch vụ giao hàng.
            </p>

            {/* Search Input */}
            <div className="relative pt-2">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 pt-0.5 text-text-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nhập từ khóa tìm kiếm (ví dụ: đổi trả, bảo hành, thanh toán...)"
                className="h-11 w-full rounded-xl border border-transparent bg-white pl-10 pr-10 text-sm text-text-main placeholder:text-text-muted outline-none transition focus:border-white/50 focus:ring-2 focus:ring-white/30"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-lg p-1 text-text-muted transition-colors hover:bg-surface-hover hover:text-text-main"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Cam kết dịch vụ */}
        <section className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {HIGHLIGHTS.map((item) => {
            const IconComp = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-center gap-3 rounded-2xl border border-surface-border bg-surface-card p-3.5 md:p-4"
              >
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                  <IconComp className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-xs font-bold text-text-main md:text-sm">
                    {item.title}
                  </h2>
                  <p className="mt-0.5 truncate text-[11px] text-text-muted">
                    {item.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Nội dung chính + Sidebar */}
        <div className="flex flex-col gap-6 lg:flex-row">
          {/* Cột trái: Bộ lọc + Danh sách FAQ */}
          <div className="w-full space-y-4 lg:w-3/4">
            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => {
                const IconComponent = cat.icon;
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors sm:text-sm ${
                      isActive
                        ? "border-primary bg-primary text-primary-contrast"
                        : "border-surface-border bg-surface-card text-text-sub hover:bg-surface-hover hover:text-text-main"
                    }`}
                  >
                    {IconComponent && (
                      <IconComponent className="size-3.5" aria-hidden="true" />
                    )}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Khung danh sách câu hỏi */}
            <div className="rounded-2xl border border-surface-border bg-surface-card p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-surface-border pb-3.5">
                <h2 className="text-base font-bold text-text-main sm:text-lg">
                  Câu hỏi thường gặp
                </h2>
                <span className="rounded-lg bg-surface-bg px-2.5 py-1 text-xs font-semibold text-text-sub">
                  {filteredFaqs.length} câu hỏi
                </span>
              </div>

              {filteredFaqs.length === 0 ? (
                <div className="py-12 text-center">
                  <Search
                    className="mx-auto mb-2.5 size-7 text-text-muted"
                    aria-hidden="true"
                  />
                  <h3 className="text-sm font-semibold text-text-main">
                    Không tìm thấy câu hỏi phù hợp
                  </h3>
                  <p className="mt-1 text-xs text-text-sub">
                    Vui lòng thử từ khóa khác hoặc liên hệ trực tiếp Hotline để
                    được hỗ trợ.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-surface-border">
                  {filteredFaqs.map((item) => {
                    const isOpen = openId === item.id;
                    return (
                      <div key={item.id} className="py-1 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => toggleAccordion(item.id)}
                          className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-xl py-3 text-left transition-colors hover:text-primary"
                        >
                          <span
                            className={`text-sm font-semibold sm:text-base ${
                              isOpen ? "text-primary" : "text-text-main"
                            }`}
                          >
                            {item.question}
                          </span>
                          <ChevronDown
                            className={`size-4 shrink-0 text-text-muted transition-transform duration-200 ${
                              isOpen ? "rotate-180 text-primary" : ""
                            }`}
                            aria-hidden="true"
                          />
                        </button>

                        {isOpen && (
                          <div className="mb-3 space-y-2 rounded-xl bg-surface-bg/80 px-4 py-3.5 text-xs leading-relaxed text-text-sub sm:text-sm">
                            {item.answer.map((line, idx) => (
                              <p key={idx}>
                                <FormattedText text={line} />
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Cột phải: Sidebar hỗ trợ */}
          <aside className="w-full lg:w-1/4">
            <div className="sticky top-6 space-y-4">
              {/* Liên hệ trực tiếp */}
              <div className="space-y-3 rounded-2xl border border-primary/20 bg-primary p-5 text-primary-contrast">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/85">
                  <Headset className="size-4" aria-hidden="true" />
                  <span>Cần hỗ trợ riêng?</span>
                </div>
                <p className="text-xs leading-relaxed text-white/90">
                  Đội ngũ chăm sóc khách hàng sẵn sàng giải đáp thắc mắc qua
                  Hotline hoặc Zalo.
                </p>

                <div className="space-y-2 pt-1">
                  <a
                    href="tel:0123456789"
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-xs font-bold text-primary transition-colors hover:bg-white/90 sm:text-sm"
                  >
                    <Phone className="size-4" aria-hidden="true" />
                    <span>0123 456 789</span>
                  </a>

                  <a
                    href="https://zalo.me"
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:text-sm"
                  >
                    <MessageSquare className="size-4" aria-hidden="true" />
                    <span>Chat Zalo CSKH</span>
                  </a>
                </div>
              </div>

              {/* Giờ làm việc */}
              <div className="rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-text-main">
                  <Clock className="size-4 text-primary" aria-hidden="true" />
                  <span>Thời gian làm việc</span>
                </h3>
                <ul className="space-y-2 text-xs text-text-sub">
                  <li className="flex justify-between border-b border-surface-border pb-2">
                    <span>Thứ 2 – Thứ 6</span>
                    <span className="font-semibold text-text-main">
                      08:00 – 21:00
                    </span>
                  </li>
                  <li className="flex justify-between border-b border-surface-border pb-2">
                    <span>Thứ 7 – Chủ nhật</span>
                    <span className="font-semibold text-text-main">
                      08:30 – 20:30
                    </span>
                  </li>
                  <li className="flex items-center justify-between pt-0.5 font-semibold text-status-success">
                    <span>Trạng thái</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-status-success" />
                      Đang hoạt động
                    </span>
                  </li>
                </ul>
              </div>

              {/* Hệ thống cửa hàng */}
              <div className="rounded-2xl border border-surface-border bg-surface-card p-5">
                <h3 className="mb-1.5 flex items-center gap-2 text-sm font-bold text-text-main">
                  <Store className="size-4 text-primary" aria-hidden="true" />
                  <span>Ghé thăm cửa hàng</span>
                </h3>
                <p className="mb-3 text-xs leading-relaxed text-text-sub">
                  Trải nghiệm trực tiếp và dùng thử sản phẩm tại showroom
                  HoangShop gần nhất.
                </p>
                <Link
                  href={ROUTES.STORES}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <span>Xem hệ thống cửa hàng</span>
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
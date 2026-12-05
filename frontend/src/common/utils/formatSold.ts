/**
 * Hàm format số lượng đã bán dùng chung cho toàn bộ dự án (chuẩn Việt Nam).
 * Nhận giá trị kiểu number, string, null hoặc undefined.
 *
 * @param sold - Số lượng đã bán cần định dạng (VD: 16500 hoặc "1200000")
 * @returns Chuỗi hiển thị rút gọn (VD: "950", "16,5k", "1,2tr")
 */
export const formatSold = (
  sold: number | string | null | undefined
): string => {
  if (sold === null || sold === undefined) return "0";

  const numericSold = typeof sold === "string" ? parseFloat(sold) : sold;
  if (isNaN(numericSold) || numericSold < 0) return "0";

  // Hàm phụ định dạng tối đa 1 chữ số thập phân chuẩn VN (bỏ .0 nếu tròn)
  const formatDecimal = (num: number): string => {
    // Làm tròn xuống 1 chữ số thập phân (tránh làm tròn lên 1.999 -> 2k khi chưa đủ)
    const truncated = Math.floor(num * 10) / 10;
    return truncated.toLocaleString("vi-VN", {
      maximumFractionDigits: 1,
    });
  };

  if (numericSold >= 1_000_000_000) {
    return `${formatDecimal(numericSold / 1_000_000_000)}tỷ`;
  }

  if (numericSold >= 1_000_000) {
    return `${formatDecimal(numericSold / 1_000_000)}tr`;
  }

  if (numericSold >= 1_000) {
    return `${formatDecimal(numericSold / 1_000)}k`;
  }

  return Math.floor(numericSold).toString();
};

export default formatSold;
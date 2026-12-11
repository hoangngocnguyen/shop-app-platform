export interface FormattedDateParts {
  date: string;
  time: string;
}

/**
 * Tách chuỗi ngày giờ thành phần ngày (dd/MM/yyyy) và giờ (HH:mm) theo locale vi-VN.
 */
export function formatDateParts(dateStr?: string | null): FormattedDateParts {
  if (!dateStr) return { date: "—", time: "" };

  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return { date: dateStr, time: "" };
  }

  const date = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);

  const time = new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);

  return { date, time };
}

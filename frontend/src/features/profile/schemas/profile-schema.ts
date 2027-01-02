import { z } from "zod";

const VIETNAM_PHONE_REGEX = /^0[35789][0-9]{8}$/;

export const profileSchema = z.object({
    name: z
        .string()
        .trim()
        .max(50, "Họ và tên không được vượt quá 50 ký tự")
        .transform((val) => (val === "" ? null : val)),
    username: z
        .string()
        .trim()
        .refine(
            (val) => val === "" || val.length >= 3,
            "Tên người dùng phải có ít nhất 3 ký tự",
        )
        .refine(
            (val) => val === "" || /^[a-zA-Z0-9_.-]+$/.test(val),
            "Username chỉ chứa chữ cái, số, dấu gạch dưới, gạch ngang và chấm",
        )
        .transform((val) => (val === "" ? null : val)),
    phone: z
        .string()
        .trim()
        .refine(
            (val) => val === "" || VIETNAM_PHONE_REGEX.test(val),
            "Số điện thoại không đúng định dạng Việt Nam",
        )
        .transform((val) => (val === "" ? null : val)),
    date_of_birth: z
        .string()
        .refine((val) => !val || new Date(val) <= new Date(), {
            message: "Ngày sinh không thể là ngày trong tương lai",
        })
        .or(z.literal(""))
        .transform((val) => (val === "" ? null : val)),
});

// Type cho các trường trong Form React (Toàn bộ là string)
export type ProfileFormInput = z.input<typeof profileSchema>;

// Type cho dữ liệu đầu ra gửi đi API (Đã transform các trường tùy chọn rỗng thành null)
export type ProfileFormOutput = z.output<typeof profileSchema>;
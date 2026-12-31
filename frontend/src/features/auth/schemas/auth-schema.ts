import { z } from "zod";
import {
  hasPasswordWhitespace,
  NO_WHITESPACE_PASSWORD_MESSAGE,
} from "../utils/password";

/**
 * Zod Schema cho Form Đăng nhập.
 */
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, "Vui lòng nhập địa chỉ email.")
    .email("Địa chỉ email không đúng định dạng.")
    .trim(),
  password: z
    .string()
    .min(1, "Vui lòng nhập mật khẩu.")
    .refine((val) => !hasPasswordWhitespace(val), NO_WHITESPACE_PASSWORD_MESSAGE),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

/**
 * Zod Schema cho Form Đăng ký tài khoản.
 */
export const registerSchema = z
  .object({
    email: z
      .string()
      .min(1, "Vui lòng nhập địa chỉ email.")
      .email("Địa chỉ email không đúng định dạng.")
      .trim(),
    password: z
      .string()
      .min(6, "Mật khẩu phải có ít nhất 6 ký tự.")
      .refine((val) => !hasPasswordWhitespace(val), NO_WHITESPACE_PASSWORD_MESSAGE),
    confirmPassword: z
      .string()
      .min(1, "Vui lòng xác nhận mật khẩu.")
      .refine((val) => !hasPasswordWhitespace(val), NO_WHITESPACE_PASSWORD_MESSAGE),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không trùng khớp.",
    path: ["confirmPassword"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

/**
 * Zod Schema cho Form Quên mật khẩu.
 */
export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Vui lòng nhập địa chỉ email.")
    .email("Địa chỉ email không đúng định dạng.")
    .trim(),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

/**
 * Zod Schema cho Form Đặt lại mật khẩu mới.
 */
export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(6, "Mật khẩu mới phải có ít nhất 6 ký tự.")
      .refine((val) => !hasPasswordWhitespace(val), NO_WHITESPACE_PASSWORD_MESSAGE),
    confirmPassword: z
      .string()
      .min(1, "Vui lòng xác nhận lại mật khẩu mới.")
      .refine((val) => !hasPasswordWhitespace(val), NO_WHITESPACE_PASSWORD_MESSAGE),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu xác nhận không trùng khớp.",
    path: ["confirmPassword"],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

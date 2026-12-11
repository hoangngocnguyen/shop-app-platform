import axios from "axios";
import type { ApiErrorResponse } from "@/types/api";

export interface ParsedError {
    message: string;
    errorCode: string;
    errors: Record<string, string>;
    details: unknown;
}

export const parseError = (
    err: unknown,
    fallback = "Đã xảy ra lỗi, vui lòng thử lại sau."
): ParsedError => {
    if (axios.isAxiosError<ApiErrorResponse>(err) && err.response?.data) {
        const data = err.response.data;
        const errors = data.errors || {};
        const firstFieldError = Object.values(errors).find(
            (msg) => typeof msg === "string" && msg.trim().length > 0
        );
        const resolvedMessage =
            data.message === "Dữ liệu đầu vào không hợp lệ" && firstFieldError
                ? firstFieldError
                : data.message || firstFieldError || fallback;

        return {
            message: resolvedMessage,
            errorCode: data.error_code || "BUSINESS_ERROR",
            errors,
            details: data.details,
        };
    }

    if (axios.isAxiosError(err) && !err.response) {
        return {
            message: "Không thể kết nối đến máy chủ. Vui lòng kiểm tra lại mạng.",
            errorCode: "NETWORK_ERROR",
            errors: {},
            details: undefined,
        };
    }

    if (err instanceof Error) {
        return {
            message: err.message || fallback,
            errorCode: "CLIENT_ERROR",
            errors: {},
            details: undefined,
        };
    }

    return {
        message: fallback,
        errorCode: "UNKNOWN_ERROR",
        errors: {},
        details: undefined,
    };
};

export const parseErrorMessage = (err: unknown, fallback = "Đã xảy ra lỗi"): string => {
    return parseError(err, fallback).message;
};

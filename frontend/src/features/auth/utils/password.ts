export const NO_WHITESPACE_PASSWORD_MESSAGE =
  "Mật khẩu không được chứa khoảng trắng.";

const WHITESPACE_PATTERN = /\s/;
const WHITESPACE_GLOBAL_PATTERN = /\s+/g;

export function hasPasswordWhitespace(value: string): boolean {
  return WHITESPACE_PATTERN.test(value);
}

export function stripPasswordWhitespace(value: string): string {
  return value.replace(WHITESPACE_GLOBAL_PATTERN, "");
}

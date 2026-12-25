# Frontend

Giao diện web của Shop App Platform sử dụng Next.js, React và TypeScript.

## Chạy local

Xem [hướng dẫn setup đầy đủ](../docs/development/setup.md). Từ thư mục `frontend/`:

```powershell
pnpm install
Copy-Item .env.local.example .env.local
```

Đặt `NEXT_PUBLIC_API_URL` trỏ tới backend local (mặc định `http://localhost:8000/api/v1`), cấu hình biến Supabase nếu luồng xác thực cần dùng, sau đó:

```bash
pnpm dev
```

Mở `http://localhost:3000`.

## Lệnh

```bash
pnpm lint
pnpm build
pnpm start
```

## Tài liệu frontend

- [Hướng dẫn lệnh](../docs/frontend/instruction.md)
- [Quy chuẩn phát triển](../docs/frontend/standards.md)

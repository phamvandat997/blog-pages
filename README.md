# DevBlog — Blog cộng đồng lập trình

Blog full-stack xây bằng **Next.js 14 (App Router) + SQLite (better-sqlite3)**.

## Tính năng

- Danh sách bài viết dạng lưới (3 cột), tìm kiếm trên navigation, lọc theo tag, phân trang (30 bài/trang)
- Banner bài viết (ảnh hoặc video), sắp xếp theo tương tác (sao + bình luận)
- Đăng ký / đăng nhập (bcrypt + session cookie HMAC) và đăng nhập GitHub / Google / Facebook (OAuth)
- Soạn thảo rich text (heading, đậm/nghiêng, danh sách, chèn ảnh/video…) khi viết bài
- Đánh giá sao 1–5 ngay trên dòng meta, bài ≥ 4 sao là "đánh giá cao" cần đăng nhập để đọc
- Bình luận (đính kèm ảnh/video), trả lời, sửa/xoá, thả cảm xúc (reaction)
- Đếm lượt xem
- Khu quản trị: Dashboard thống kê + trang quản lý bài viết (tạo / sửa / xoá) cho bài của chính mình

## Chạy dự án

```bash
npm install
npm run dev
```

Mở http://localhost:3000. Lần chạy đầu, `blog.db` được tạo tự động kèm ~66 bài mẫu.

**Tài khoản demo:** `demo@example.com` / `123456` (hoặc `alice@example.com`, `bob@example.com`).

## Cấu hình tuỳ chọn (biến môi trường)

- `AUTH_SECRET` — secret ký session khi deploy
- OAuth: `GITHUB_CLIENT_ID/SECRET`, `GOOGLE_CLIENT_ID/SECRET`, `FACEBOOK_CLIENT_ID/SECRET`, `APP_URL`
  - Redirect URI: `<APP_URL>/api/auth/oauth/<provider>/callback`

## Cấu trúc

```
lib/db.js          # SQLite: schema, migrate, seed, bổ sung bài demo
lib/auth.js        # Session cookie (HMAC)
lib/oauth.js       # Cấu hình OAuth GitHub/Google/Facebook
lib/upload.js      # Lưu ảnh/video vào public/uploads
lib/sanitize.js    # Lọc HTML cơ bản cho nội dung rich text
app/api/*          # REST API: auth, posts, comments, upload, manage
app/components/*    # Nav, RichEditor, Comments, PostBanner, TagCarousel…
app/page.jsx       # Trang chủ (lưới + tìm kiếm + phân trang)
app/posts/[id]/    # Chi tiết bài + đánh giá + bình luận + bài liên quan
app/write/         # Viết / sửa bài (rich text)
app/dashboard/     # Thống kê
app/manage/        # Quản lý bài viết (CRUD)
```

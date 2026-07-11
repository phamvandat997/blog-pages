import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { sendMail } from '@/lib/email';

export const dynamic = 'force-dynamic';

// Admin phê duyệt (approve) hoặc từ chối (reject) một bài viết
export async function POST(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }
  if (!isAdmin(user)) {
    return NextResponse.json({ error: 'Chỉ quản trị viên mới thao tác được' }, { status: 403 });
  }

  const { action, feedback } = await req.json();
  if (!['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: 'Hành động không hợp lệ' }, { status: 400 });
  }
  const note = (feedback || '').trim();
  // Từ chối bắt buộc phải có lý do phản hồi
  if (action === 'reject' && !note) {
    return NextResponse.json({ error: 'Vui lòng nhập phản hồi khi từ chối bài viết' }, { status: 400 });
  }

  const db = getDb();
  const post = db
    .prepare(
      `SELECT p.id, p.title, u.name AS author, u.email AS author_email
       FROM posts p JOIN users u ON u.id = p.author_id WHERE p.id = ?`
    )
    .get(params.id);
  if (!post) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }

  const status = action === 'approve' ? 'published' : 'rejected';
  db.prepare('UPDATE posts SET status = ?, review_feedback = ? WHERE id = ?')
    .run(status, note || null, post.id);

  // Thông báo cho tác giả về kết quả duyệt kèm phản hồi
  if (post.author_email) {
    const base =
      action === 'approve'
        ? `Chúc mừng ${post.author}! Bài viết "${post.title}" đã được phê duyệt và đăng lên trang.`
        : `Rất tiếc, bài viết "${post.title}" chưa được duyệt. Bạn có thể chỉnh sửa và gửi lại.`;
    await sendMail({
      to: post.author_email,
      subject:
        action === 'approve'
          ? `[DevBlog] Bài viết của bạn đã được duyệt: ${post.title}`
          : `[DevBlog] Bài viết của bạn bị từ chối: ${post.title}`,
      text: note ? `${base}\n\n--- Phản hồi từ quản trị viên ---\n${note}` : base,
    });
  }

  return NextResponse.json({ ok: true, status });
}

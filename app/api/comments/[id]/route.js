import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_LEN = 2000;

export async function PATCH(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }

  const { content } = await req.json();
  const text = (content || '').trim();
  if (!text) {
    return NextResponse.json({ error: 'Nội dung không được để trống' }, { status: 400 });
  }
  if (text.length > MAX_LEN) {
    return NextResponse.json({ error: `Bình luận tối đa ${MAX_LEN} ký tự` }, { status: 400 });
  }

  const db = getDb();
  const comment = db.prepare('SELECT user_id FROM comments WHERE id = ?').get(params.id);
  if (!comment) {
    return NextResponse.json({ error: 'Không tìm thấy bình luận' }, { status: 404 });
  }
  if (comment.user_id !== user.id) {
    return NextResponse.json({ error: 'Bạn chỉ có thể sửa bình luận của mình' }, { status: 403 });
  }

  db.prepare('UPDATE comments SET content = ? WHERE id = ?').run(text, params.id);
  return NextResponse.json({ ok: true, content: text });
}

export async function DELETE(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }

  const db = getDb();
  const comment = db.prepare('SELECT user_id FROM comments WHERE id = ?').get(params.id);
  if (!comment) {
    return NextResponse.json({ error: 'Không tìm thấy bình luận' }, { status: 404 });
  }
  if (comment.user_id !== user.id) {
    return NextResponse.json({ error: 'Bạn chỉ có thể xoá bình luận của mình' }, { status: 403 });
  }

  // Xoá luôn các trả lời của bình luận này (nếu là bình luận gốc)
  db.prepare('DELETE FROM comments WHERE id = ? OR parent_id = ?').run(params.id, params.id);
  return NextResponse.json({ ok: true });
}

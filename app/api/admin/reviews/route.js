import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }
  if (!isAdmin(user)) {
    return NextResponse.json({ error: 'Chỉ quản trị viên mới truy cập được' }, { status: 403 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT p.id, p.title, p.tags, p.created_at, p.status, u.name AS author, u.email AS author_email
       FROM posts p JOIN users u ON u.id = p.author_id
       WHERE p.status = 'pending'
       ORDER BY p.created_at ASC, p.id ASC`
    )
    .all();

  const posts = rows.map((p) => ({
    id: p.id,
    title: p.title,
    tags: p.tags ? p.tags.split(',').filter(Boolean) : [],
    created_at: p.created_at,
    author: p.author,
    author_email: p.author_email,
  }));

  const pendingCount = posts.length;
  return NextResponse.json({ posts, pendingCount });
}

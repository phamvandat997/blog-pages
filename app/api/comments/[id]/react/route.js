import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ALLOWED = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

export async function POST(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập để bày tỏ cảm xúc' }, { status: 401 });
  }

  const { emoji } = await req.json();
  if (!ALLOWED.includes(emoji)) {
    return NextResponse.json({ error: 'Biểu tượng không hợp lệ' }, { status: 400 });
  }

  const db = getDb();
  const comment = db.prepare('SELECT id FROM comments WHERE id = ?').get(params.id);
  if (!comment) {
    return NextResponse.json({ error: 'Không tìm thấy bình luận' }, { status: 404 });
  }

  const existing = db
    .prepare('SELECT 1 FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?')
    .get(comment.id, user.id, emoji);

  if (existing) {
    db.prepare('DELETE FROM comment_reactions WHERE comment_id = ? AND user_id = ? AND emoji = ?')
      .run(comment.id, user.id, emoji);
  } else {
    db.prepare('INSERT INTO comment_reactions (comment_id, user_id, emoji) VALUES (?, ?, ?)')
      .run(comment.id, user.id, emoji);
  }

  const reactions = db
    .prepare(
      `SELECT emoji, COUNT(*) AS count,
              SUM(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS mine
       FROM comment_reactions WHERE comment_id = ?
       GROUP BY emoji`
    )
    .all(user.id, comment.id)
    .map((r) => ({ emoji: r.emoji, count: r.count, mine: r.mine > 0 }));

  return NextResponse.json({ reactions });
}

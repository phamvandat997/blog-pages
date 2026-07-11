import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

export async function POST(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập để đánh giá' }, { status: 401 });
  }
  const { stars } = await req.json();
  const s = Number(stars);
  if (!Number.isInteger(s) || s < 1 || s > 5) {
    return NextResponse.json({ error: 'Số sao phải từ 1 đến 5' }, { status: 400 });
  }
  const db = getDb();
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(params.id);
  if (!post) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }
  db.prepare(
    `INSERT INTO ratings (post_id, user_id, stars) VALUES (?, ?, ?)
     ON CONFLICT(post_id, user_id) DO UPDATE SET stars = excluded.stars`
  ).run(post.id, user.id, s);

  const agg = db
    .prepare('SELECT AVG(stars) AS avg, COUNT(*) AS count FROM ratings WHERE post_id = ?')
    .get(post.id);
  return NextResponse.json({
    avg_rating: Math.round(agg.avg * 10) / 10,
    rating_count: agg.count,
    myRating: s,
  });
}

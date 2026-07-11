import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }

  const admin = isAdmin(user);
  const db = getDb();
  // Admin thấy tất cả bài của hệ thống; user thường chỉ thấy bài của chính mình
  const rows = db
    .prepare(
      `SELECT p.id, p.title, p.tags, p.created_at, p.views, p.format, p.status, p.review_feedback,
              p.author_id, u.name AS author,
              COALESCE(AVG(r.stars), 0) AS avg_rating,
              COUNT(r.stars) AS rating_count,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p
       JOIN users u ON u.id = p.author_id
       LEFT JOIN ratings r ON r.post_id = p.id
       ${admin ? '' : 'WHERE p.author_id = ?'}
       GROUP BY p.id
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all(...(admin ? [] : [user.id]));

  const posts = rows.map((p) => ({
    id: p.id,
    title: p.title,
    tags: p.tags ? p.tags.split(',').filter(Boolean) : [],
    author: p.author,
    mine: p.author_id === user.id,
    created_at: p.created_at,
    status: p.status || 'published',
    review_feedback: p.review_feedback || null,
    views: p.views || 0,
    avg_rating: Math.round(p.avg_rating * 10) / 10,
    rating_count: p.rating_count,
    comment_count: p.comment_count,
  }));

  const totalRatings = posts.reduce((s, p) => s + p.rating_count, 0);
  const ratingMass = posts.reduce((s, p) => s + p.avg_rating * p.rating_count, 0);
  const stats = {
    totalPosts: posts.length,
    totalViews: posts.reduce((s, p) => s + p.views, 0),
    totalRatings,
    totalComments: posts.reduce((s, p) => s + p.comment_count, 0),
    avgRating: totalRatings ? Math.round((ratingMass / totalRatings) * 10) / 10 : 0,
  };

  return NextResponse.json({ posts, stats, user: { name: user.name, isAdmin: admin } });
}

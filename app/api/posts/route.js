import { NextResponse } from 'next/server';
import { getDb, PREMIUM_THRESHOLD } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { sanitizeHtml } from '@/lib/sanitize';
import { sendMail, getAdminEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const tag = (searchParams.get('tag') || '').trim();

  const db = getDb();
  const user = getCurrentUser();

  const where = [];
  const params = [];
  if (q) {
    where.push('(p.title LIKE ? OR p.content LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (tag) {
    where.push("(',' || p.tags || ',') LIKE '%,' || ? || ',%'");
    params.push(tag);
  }
  // Chỉ hiển thị bài đã được duyệt
  where.push("p.status = 'published'");

  const rows = db
    .prepare(
      `SELECT p.id, p.title, p.content, p.tags, p.image, p.views, p.created_at,
              u.name AS author,
              COALESCE(AVG(r.stars), 0) AS avg_rating,
              COUNT(r.stars) AS rating_count,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p
       JOIN users u ON u.id = p.author_id
       LEFT JOIN ratings r ON r.post_id = p.id
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       GROUP BY p.id
       ORDER BY (COALESCE(AVG(r.stars), 0) * COUNT(r.stars)
                 + (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) * 2) DESC,
                p.created_at DESC, p.id DESC`
    )
    .all(...params);

  const posts = rows.map((p) => {
    const premium = p.rating_count > 0 && p.avg_rating >= PREMIUM_THRESHOLD;
    const locked = premium && !user;
    return {
      id: p.id,
      title: p.title,
      tags: p.tags ? p.tags.split(',').filter(Boolean) : [],
      image: p.image || null,
      views: p.views || 0,
      author: p.author,
      created_at: p.created_at,
      avg_rating: Math.round(p.avg_rating * 10) / 10,
      rating_count: p.rating_count,
      comment_count: p.comment_count,
      premium,
      locked,
      excerpt: locked
        ? 'Bài viết được cộng đồng đánh giá cao.'
        : p.content.replace(/<[^>]*>/g, '').slice(0, 180) + (p.content.length > 180 ? '…' : ''),
    };
  });

  // Chỉ đếm tag & tổng số trên bài đã được duyệt (published)
  const tagCounts = new Map();
  db.prepare("SELECT tags FROM posts WHERE status = 'published'").all().forEach((r) => {
    (r.tags || '').split(',').filter(Boolean).forEach((t) => {
      tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
    });
  });
  const tags = [...tagCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const totalPosts = db.prepare("SELECT COUNT(*) AS c FROM posts WHERE status = 'published'").get().c;

  return NextResponse.json({ posts, tags, totalPosts, loggedIn: !!user });
}

export async function POST(req) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập để viết bài' }, { status: 401 });
  }
  const { title, content, tags, format, image } = await req.json();
  const isHtml = format === 'html';
  const cleanContent = isHtml ? sanitizeHtml(content) : (content || '').trim();

  const hasContent = isHtml
    ? cleanContent.replace(/<[^>]*>/g, '').trim().length > 0 || /<(img|video)\b/i.test(cleanContent)
    : cleanContent.length > 0;

  const cleanTags = (tags || '')
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean)
    .join(',');

  if (!title?.trim()) {
    return NextResponse.json({ error: 'Tiêu đề không được để trống' }, { status: 400 });
  }
  if (!cleanTags) {
    return NextResponse.json({ error: 'Vui lòng nhập ít nhất một tag' }, { status: 400 });
  }
  if (!image) {
    return NextResponse.json({ error: 'Vui lòng tải ảnh/video bìa lên' }, { status: 400 });
  }
  if (!hasContent) {
    return NextResponse.json({ error: 'Nội dung không được để trống' }, { status: 400 });
  }

  const db = getDb();
  if (db.prepare('SELECT 1 FROM posts WHERE title = ?').get(title.trim())) {
    return NextResponse.json({ error: 'Tiêu đề bài viết đã tồn tại, vui lòng chọn tiêu đề khác' }, { status: 409 });
  }

  // Admin đăng thẳng (published); user thường phải chờ duyệt (pending)
  const status = isAdmin(user) ? 'published' : 'pending';

  const { lastInsertRowid } = db
    .prepare('INSERT INTO posts (title, content, tags, author_id, format, image, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(title.trim(), cleanContent, cleanTags, user.id, isHtml ? 'html' : 'text', image || null, status);

  if (status === 'pending') {
    await sendMail({
      to: getAdminEmail(),
      subject: `[DevBlog] Bài viết mới chờ duyệt: ${title.trim()}`,
      text:
        `${user.name} vừa gửi một bài viết chờ duyệt.\n\n` +
        `Tiêu đề: ${title.trim()}\n` +
        `Tác giả: ${user.name} (${user.email})\n\n` +
        `Vào trang duyệt bài để xem và phê duyệt: /admin`,
    });
  }

  return NextResponse.json({ id: lastInsertRowid, status });
}

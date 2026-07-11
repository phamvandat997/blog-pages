import { NextResponse } from 'next/server';
import { getDb, PREMIUM_THRESHOLD } from '@/lib/db';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { sanitizeHtml } from '@/lib/sanitize';
import { sendMail, getAdminEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const db = getDb();
  const user = getCurrentUser();

  const p = db
    .prepare(
      `SELECT p.*, u.name AS author,
              COALESCE(AVG(r.stars), 0) AS avg_rating,
              COUNT(r.stars) AS rating_count
       FROM posts p
       JOIN users u ON u.id = p.author_id
       LEFT JOIN ratings r ON r.post_id = p.id
       WHERE p.id = ?
       GROUP BY p.id`
    )
    .get(params.id);

  if (!p) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }

  // Bài chưa duyệt chỉ tác giả hoặc admin mới xem được
  const status = p.status || 'published';
  const canManage = user && (user.id === p.author_id || isAdmin(user));
  if (status !== 'published' && !canManage) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }

  // Tăng lượt xem (chỉ với bài đã đăng)
  let views = p.views || 0;
  if (status === 'published') {
    db.prepare('UPDATE posts SET views = COALESCE(views, 0) + 1 WHERE id = ?').run(p.id);
    views = views + 1;
  }

  const premium = p.rating_count > 0 && p.avg_rating >= PREMIUM_THRESHOLD;
  const locked = premium && !user;

  let myRating = null;
  if (user) {
    myRating =
      db
        .prepare('SELECT stars FROM ratings WHERE post_id = ? AND user_id = ?')
        .get(p.id, user.id)?.stars ?? null;
  }

  const tags = p.tags ? p.tags.split(',').filter(Boolean) : [];
  let related = [];
  if (tags.length) {
    const cond = tags.map(() => "(',' || p.tags || ',') LIKE '%,' || ? || ',%'").join(' OR ');
    related = db
      .prepare(
        `SELECT p.id, p.title, p.tags, p.image, p.views,
                COALESCE(AVG(r.stars), 0) AS avg_rating,
                COUNT(r.stars) AS rating_count,
                (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
         FROM posts p
         LEFT JOIN ratings r ON r.post_id = p.id
         WHERE p.id != ? AND p.status = 'published' AND (${cond})
         GROUP BY p.id
         ORDER BY avg_rating DESC, rating_count DESC, p.created_at DESC
         LIMIT 4`
      )
      .all(p.id, ...tags)
      .map((r) => ({
        id: r.id,
        title: r.title,
        tags: r.tags ? r.tags.split(',').filter(Boolean) : [],
        image: r.image || null,
        views: r.views || 0,
        avg_rating: Math.round(r.avg_rating * 10) / 10,
        rating_count: r.rating_count,
        comment_count: r.comment_count,
      }));
  }

  return NextResponse.json({
    post: {
      id: p.id,
      title: p.title,
      tags,
      image: p.image || null,
      views,
      format: p.format || 'text',
      status,
      review_feedback: canManage ? (p.review_feedback || null) : null,
      author: p.author,
      created_at: p.created_at,
      avg_rating: Math.round(p.avg_rating * 10) / 10,
      rating_count: p.rating_count,
      premium,
      locked,
      content: locked ? null : p.content,
      myRating,
    },
    related,
    loggedIn: !!user,
  });
}

// Sửa bài viết (chỉ tác giả)
export async function PATCH(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }
  const db = getDb();
  const post = db.prepare('SELECT author_id, status FROM posts WHERE id = ?').get(params.id);
  if (!post) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }
  // Chỉ tác giả mới được sửa (admin không có quyền sửa bài người khác)
  if (post.author_id !== user.id) {
    return NextResponse.json({ error: 'Bạn chỉ có thể sửa bài viết của mình' }, { status: 403 });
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
  if (db.prepare('SELECT 1 FROM posts WHERE title = ? AND id != ?').get(title.trim(), params.id)) {
    return NextResponse.json({ error: 'Tiêu đề bài viết đã tồn tại, vui lòng chọn tiêu đề khác' }, { status: 409 });
  }

  // Admin sửa giữ nguyên trạng thái; user thường sửa thì phải duyệt lại
  const newStatus = isAdmin(user) ? post.status : 'pending';

  db.prepare(
    'UPDATE posts SET title = ?, content = ?, tags = ?, format = ?, image = ?, status = ? WHERE id = ?'
  ).run(title.trim(), cleanContent, cleanTags, isHtml ? 'html' : 'text', image || null, newStatus, params.id);

  if (newStatus === 'pending' && post.status !== 'pending') {
    await sendMail({
      to: getAdminEmail(),
      subject: `[DevBlog] Bài viết đã sửa, chờ duyệt lại: ${title.trim()}`,
      text: `${user.name} vừa sửa bài "${title.trim()}" và cần được duyệt lại.\n\nVào trang duyệt bài: /admin`,
    });
  }

  return NextResponse.json({ id: Number(params.id), status: newStatus });
}

// Xoá bài viết + dữ liệu liên quan (chỉ tác giả)
export async function DELETE(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập' }, { status: 401 });
  }
  const db = getDb();
  const post = db.prepare('SELECT author_id FROM posts WHERE id = ?').get(params.id);
  if (!post) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }
  // Chỉ tác giả mới được xoá (admin chỉ có quyền xem bài người khác)
  if (post.author_id !== user.id) {
    return NextResponse.json({ error: 'Bạn chỉ có thể xoá bài viết của mình' }, { status: 403 });
  }

  const commentIds = db.prepare('SELECT id FROM comments WHERE post_id = ?').all(params.id).map((c) => c.id);
  if (commentIds.length) {
    const ph = commentIds.map(() => '?').join(',');
    db.prepare(`DELETE FROM comment_reactions WHERE comment_id IN (${ph})`).run(...commentIds);
  }
  db.prepare('DELETE FROM comments WHERE post_id = ?').run(params.id);
  db.prepare('DELETE FROM ratings WHERE post_id = ?').run(params.id);
  db.prepare('DELETE FROM posts WHERE id = ?').run(params.id);

  return NextResponse.json({ ok: true });
}

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';
import { saveMedia } from '@/lib/upload';

export const dynamic = 'force-dynamic';

const MAX_LEN = 2000;

export async function GET(req, { params }) {
  const db = getDb();
  const user = getCurrentUser();
  const uid = user ? user.id : -1;

  const rows = db
    .prepare(
      `SELECT c.id, c.content, c.created_at, c.user_id, c.parent_id, c.video, c.image, u.name AS author, u.avatar
       FROM comments c
       JOIN users u ON u.id = c.user_id
       WHERE c.post_id = ?
       ORDER BY c.created_at ASC, c.id ASC`
    )
    .all(params.id);

  const reactionMap = new Map();
  if (rows.length) {
    const ids = rows.map((r) => r.id);
    const ph = ids.map(() => '?').join(',');
    const rx = db
      .prepare(
        `SELECT comment_id, emoji, COUNT(*) AS count,
                SUM(CASE WHEN user_id = ? THEN 1 ELSE 0 END) AS mine
         FROM comment_reactions
         WHERE comment_id IN (${ph})
         GROUP BY comment_id, emoji`
      )
      .all(uid, ...ids);
    rx.forEach((r) => {
      if (!reactionMap.has(r.comment_id)) reactionMap.set(r.comment_id, []);
      reactionMap.get(r.comment_id).push({ emoji: r.emoji, count: r.count, mine: r.mine > 0 });
    });
  }

  const all = rows.map((r) => ({
    id: r.id,
    content: r.content,
    created_at: r.created_at,
    author: r.author,
    avatar: r.avatar,
    parent_id: r.parent_id,
    video: r.video || null,
    image: r.image || null,
    mine: user ? r.user_id === user.id : false,
    reactions: reactionMap.get(r.id) || [],
    replies: [],
  }));

  const byId = new Map(all.map((c) => [c.id, c]));
  const roots = [];
  for (const c of all) {
    if (c.parent_id && byId.has(c.parent_id)) byId.get(c.parent_id).replies.push(c);
    else roots.push(c);
  }
  roots.reverse();

  return NextResponse.json({ comments: roots, total: all.length, loggedIn: !!user });
}

export async function POST(req, { params }) {
  const user = getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Bạn cần đăng nhập để bình luận' }, { status: 401 });
  }

  const form = await req.formData();
  const text = (form.get('content') || '').toString().trim();
  const parentId = form.get('parentId') ? Number(form.get('parentId')) : null;
  const file = form.get('file') || form.get('video');
  const hasFile = file && typeof file.arrayBuffer === 'function' && file.size > 0;

  if (!text && !hasFile) {
    return NextResponse.json({ error: 'Bình luận cần nội dung hoặc tệp đính kèm' }, { status: 400 });
  }
  if (text.length > MAX_LEN) {
    return NextResponse.json({ error: `Bình luận tối đa ${MAX_LEN} ký tự` }, { status: 400 });
  }

  const db = getDb();
  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(params.id);
  if (!post) {
    return NextResponse.json({ error: 'Không tìm thấy bài viết' }, { status: 404 });
  }

  let parent = null;
  if (parentId) {
    const p = db
      .prepare('SELECT id, post_id, parent_id FROM comments WHERE id = ?')
      .get(parentId);
    if (!p || p.post_id !== post.id) {
      return NextResponse.json({ error: 'Bình luận gốc không hợp lệ' }, { status: 400 });
    }
    parent = p.parent_id || p.id;
  }

  let videoUrl = null;
  let imageUrl = null;
  if (hasFile) {
    try {
      const media = await saveMedia(file);
      if (media?.kind === 'video') videoUrl = media.url;
      else if (media?.kind === 'image') imageUrl = media.url;
    } catch (e) {
      return NextResponse.json({ error: e.message || 'Không tải được tệp' }, { status: 400 });
    }
  }

  const { lastInsertRowid } = db
    .prepare('INSERT INTO comments (post_id, user_id, content, parent_id, video, image) VALUES (?, ?, ?, ?, ?, ?)')
    .run(post.id, user.id, text, parent, videoUrl, imageUrl);

  const row = db
    .prepare(
      `SELECT c.id, c.content, c.created_at, c.parent_id, c.video, c.image, u.name AS author, u.avatar
       FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?`
    )
    .get(lastInsertRowid);

  return NextResponse.json(
    { comment: { ...row, video: row.video || null, image: row.image || null, mine: true, reactions: [], replies: [] } },
    { status: 201 }
  );
}

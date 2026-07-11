'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

const STATUS = {
  published: { label: '✅ Đã đăng', cls: 'ok' },
  pending: { label: '⏳ Chờ duyệt', cls: 'pending' },
  rejected: { label: '❌ Từ chối', cls: 'rejected' },
};

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.published;
  return <span className={`status-badge ${s.cls}`}>{s.label}</span>;
}

const SORTS = {
  newest: { label: 'Mới nhất', fn: (a, b) => (a.created_at < b.created_at ? 1 : -1) },
  oldest: { label: 'Cũ nhất', fn: (a, b) => (a.created_at > b.created_at ? 1 : -1) },
  views: { label: 'Lượt xem cao', fn: (a, b) => b.views - a.views },
  rating: { label: 'Đánh giá cao', fn: (a, b) => b.avg_rating - a.avg_rating || b.rating_count - a.rating_count },
  comments: { label: 'Nhiều bình luận', fn: (a, b) => b.comment_count - a.comment_count },
  title: { label: 'Tiêu đề A→Z', fn: (a, b) => a.title.localeCompare(b.title) },
};

export default function ManagePage() {
  const [loaded, setLoaded] = useState(false);
  const [authed, setAuthed] = useState(true);
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [statusFilter, setStatusFilter] = useState('');

  async function load() {
    const res = await fetch('/api/manage');
    if (res.status === 401) {
      setAuthed(false);
      setLoaded(true);
      return;
    }
    const d = await res.json();
    setPosts(d.posts || []);
    setStats(d.stats || null);
    setIsAdmin(!!d.user?.isAdmin);
    setLoaded(true);
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(id, title) {
    if (!confirm(`Xoá bài viết “${title}”? Hành động này không thể hoàn tác.`)) return;
    const res = await fetch(`/api/posts/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (d.ok) setPosts((list) => list.filter((p) => p.id !== id));
    else alert(d.error || 'Không xoá được');
  }

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = posts.filter((p) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        (isAdmin && (p.author || '').toLowerCase().includes(q)) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return list.sort(SORTS[sort].fn);
  }, [posts, query, sort, statusFilter, isAdmin]);

  if (!loaded) return <p className="empty">Đang tải…</p>;

  if (!authed) {
    return (
      <div className="card form-card">
        <h1>Quản lý bài viết</h1>
        <p>Bạn cần đăng nhập để quản lý bài viết của mình.</p>
        <p className="hint"><Link href="/login">Đăng nhập</Link></p>
      </div>
    );
  }

  return (
    <div className="manage-page">
      <div className="manage-head">
        <h1 style={{ fontSize: '1.6rem' }}>
          {isAdmin ? 'Quản lý bài viết (toàn hệ thống)' : 'Quản lý bài viết'}
        </h1>
        <div className="manage-head-actions">
          <Link href="/dashboard" className="btn btn-outline btn-sm">📊 Dashboard</Link>
          <Link href="/write" className="btn btn-primary btn-sm">✍️ Tạo bài viết mới</Link>
        </div>
      </div>

      {stats && (
        <div className="stat-cards small">
          <div className="stat-card"><span className="stat-num">{stats.totalPosts}</span><span className="stat-label">Bài viết</span></div>
          <div className="stat-card"><span className="stat-num">👁️ {stats.totalViews}</span><span className="stat-label">Lượt xem</span></div>
          <div className="stat-card"><span className="stat-num">⭐ {stats.totalRatings}</span><span className="stat-label">Đánh giá</span></div>
          <div className="stat-card"><span className="stat-num">💬 {stats.totalComments}</span><span className="stat-label">Bình luận</span></div>
        </div>
      )}

      {posts.length === 0 ? (
        <p className="empty">Bạn chưa có bài viết nào. <Link href="/write">Tạo bài đầu tiên</Link>.</p>
      ) : (
        <>
          <div className="manage-toolbar">
            <input
              className="manage-search"
              placeholder={isAdmin ? 'Tìm theo tiêu đề, tác giả, tag…' : 'Tìm theo tiêu đề, tag…'}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              <option value="published">✅ Đã đăng</option>
              <option value="pending">⏳ Chờ duyệt</option>
              <option value="rejected">❌ Từ chối</option>
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>Sắp xếp: {s.label}</option>
              ))}
            </select>
          </div>

          {visible.length === 0 ? (
            <p className="empty">Không có bài viết nào khớp bộ lọc.</p>
          ) : (
            <div className="manage-table">
              <div className="manage-row manage-header">
                <span>Tiêu đề</span>
                <span className="col-stat">👁️</span>
                <span className="col-stat">⭐</span>
                <span className="col-stat">💬</span>
                <span className="col-actions">Thao tác</span>
              </div>
              {visible.map((p) => (
                <div key={p.id} className="manage-row">
                  <span className="col-title">
                    <span className="col-title-line">
                      <Link href={`/posts/${p.id}`}>{p.title}</Link>
                      <StatusBadge status={p.status} />
                    </span>
                    <span className="col-date">
                      {isAdmin && <>✍️ {p.author} · </>}{p.created_at?.slice(0, 10)}
                    </span>
                    {p.status === 'rejected' && p.review_feedback && (
                      <span className="col-feedback">💬 {p.review_feedback}</span>
                    )}
                  </span>
                  <span className="col-stat">{p.views}</span>
                  <span className="col-stat">{p.rating_count}</span>
                  <span className="col-stat">{p.comment_count}</span>
                  <span className="col-actions">
                    <Link href={`/posts/${p.id}`} className="btn btn-outline btn-sm">Xem</Link>
                    {p.mine && (
                      <>
                        <Link href={`/write?edit=${p.id}`} className="btn btn-outline btn-sm">Sửa</Link>
                        <button className="btn btn-sm btn-danger" onClick={() => remove(p.id, p.title)}>Xoá</button>
                      </>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

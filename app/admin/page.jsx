'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function AdminPage() {
  const [loaded, setLoaded] = useState(false);
  const [state, setState] = useState('ok'); // ok | unauth | forbidden
  const [posts, setPosts] = useState([]);
  const [feedbacks, setFeedbacks] = useState({});
  const [busyId, setBusyId] = useState(null);
  const [errId, setErrId] = useState(null);

  async function load() {
    const res = await fetch('/api/admin/reviews');
    if (res.status === 401) { setState('unauth'); setLoaded(true); return; }
    if (res.status === 403) { setState('forbidden'); setLoaded(true); return; }
    const d = await res.json();
    setPosts(d.posts || []);
    setState('ok');
    setLoaded(true);
  }

  useEffect(() => {
    load();
  }, []);

  async function decide(id, action) {
    const feedback = (feedbacks[id] || '').trim();
    if (action === 'reject' && !feedback) {
      setErrId(id);
      return;
    }
    setErrId(null);
    setBusyId(id);
    const res = await fetch(`/api/admin/reviews/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, feedback }),
    });
    const d = await res.json();
    setBusyId(null);
    if (d.ok) setPosts((list) => list.filter((p) => p.id !== id));
    else alert(d.error || 'Không thực hiện được');
  }

  if (!loaded) return <p className="empty">Đang tải…</p>;

  if (state === 'unauth') {
    return (
      <div className="card form-card">
        <h1>Duyệt bài viết</h1>
        <p>Bạn cần đăng nhập.</p>
        <p className="hint"><Link href="/login">Đăng nhập</Link></p>
      </div>
    );
  }
  if (state === 'forbidden') {
    return (
      <div className="card form-card">
        <h1>Duyệt bài viết</h1>
        <p>Trang này chỉ dành cho quản trị viên.</p>
        <p className="hint"><Link href="/">← Về trang chủ</Link></p>
      </div>
    );
  }

  return (
    <div className="manage-page">
      <div className="manage-head">
        <h1 style={{ fontSize: '1.6rem' }}>🛡️ Duyệt bài viết {posts.length > 0 && <span className="review-count">{posts.length}</span>}</h1>
        <Link href="/dashboard" className="btn btn-outline btn-sm">📊 Dashboard</Link>
      </div>

      {posts.length === 0 ? (
        <p className="empty">🎉 Không có bài viết nào đang chờ duyệt.</p>
      ) : (
        <div className="review-list">
          {posts.map((p) => (
            <div key={p.id} className="review-item">
              <div className="review-info">
                <Link href={`/posts/${p.id}`} className="review-title">{p.title}</Link>
                <span className="review-meta">
                  ✍️ {p.author} · {p.created_at?.slice(0, 16).replace('T', ' ')}
                </span>
                <div className="tags" style={{ margin: '6px 0 0' }}>
                  {p.tags.map((t) => <span key={t} className="tag small">#{t}</span>)}
                </div>
                <textarea
                  className="review-feedback-input"
                  placeholder="Phản hồi gửi tác giả (bắt buộc khi từ chối)…"
                  rows={2}
                  value={feedbacks[p.id] || ''}
                  onChange={(e) => setFeedbacks((f) => ({ ...f, [p.id]: e.target.value }))}
                />
                {errId === p.id && <span className="field-error">Vui lòng nhập phản hồi khi từ chối bài viết</span>}
              </div>
              <div className="review-actions">
                <Link href={`/posts/${p.id}`} className="btn btn-outline btn-sm">Xem</Link>
                <button className="btn btn-sm btn-approve" disabled={busyId === p.id} onClick={() => decide(p.id, 'approve')}>
                  ✔ Duyệt
                </button>
                <button className="btn btn-sm btn-danger" disabled={busyId === p.id} onClick={() => decide(p.id, 'reject')}>
                  ✕ Từ chối
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

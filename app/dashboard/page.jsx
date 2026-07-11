'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';

function StatCard({ icon, num, label, accent }) {
  return (
    <div className={`stat-card big ${accent || ''}`}>
      <span className="stat-icon">{icon}</span>
      <span className="stat-num">{num}</span>
      <span className="stat-label">{label}</span>
    </div>
  );
}

export default function DashboardPage() {
  const [loaded, setLoaded] = useState(false);
  const [authed, setAuthed] = useState(true);
  const [posts, setPosts] = useState([]);
  const [stats, setStats] = useState(null);
  const [name, setName] = useState('');

  useEffect(() => {
    fetch('/api/manage').then(async (res) => {
      if (res.status === 401) {
        setAuthed(false);
        setLoaded(true);
        return;
      }
      const d = await res.json();
      setPosts(d.posts || []);
      setStats(d.stats || null);
      setName(d.user?.name || '');
      setLoaded(true);
    });
  }, []);

  if (!loaded) return <p className="empty">Đang tải…</p>;

  if (!authed) {
    return (
      <div className="card form-card">
        <h1>Dashboard</h1>
        <p>Bạn cần đăng nhập để xem thống kê.</p>
        <p className="hint"><Link href="/login">Đăng nhập</Link></p>
      </div>
    );
  }

  const topPosts = [...posts]
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  return (
    <div className="dashboard-page">
      <div className="manage-head">
        <div>
          <h1 style={{ fontSize: '1.6rem' }}>Dashboard</h1>
          {name && <p className="hint" style={{ marginTop: 4 }}>Xin chào, {name} 👋</p>}
        </div>
        <div className="manage-head-actions">
          <Link href="/manage" className="btn btn-outline btn-sm">📝 Quản lý bài viết</Link>
          <Link href="/write" className="btn btn-primary btn-sm">✍️ Tạo bài viết mới</Link>
        </div>
      </div>

      <div className="stat-cards">
        <StatCard icon="📝" num={stats.totalPosts} label="Tổng bài viết" accent="a-blue" />
        <StatCard icon="👁️" num={stats.totalViews} label="Tổng lượt xem" accent="a-green" />
        <StatCard icon="⭐" num={stats.totalRatings} label="Tổng lượt đánh giá" accent="a-gold" />
        <StatCard icon="💬" num={stats.totalComments} label="Tổng bình luận" accent="a-purple" />
        <StatCard icon="📊" num={stats.avgRating || 0} label="Điểm đánh giá TB" accent="a-gold" />
      </div>

      <h3 className="section-title">Bài viết nhiều lượt xem nhất</h3>
      {topPosts.length === 0 ? (
        <p className="empty">Chưa có bài viết nào.</p>
      ) : (
        <div className="manage-table stats-table">
          <div className="manage-row manage-header">
            <span>Tiêu đề</span>
            <span className="col-stat">👁️</span>
            <span className="col-stat">⭐</span>
            <span className="col-stat">💬</span>
          </div>
          {topPosts.map((p) => (
            <div key={p.id} className="manage-row">
              <span className="col-title">
                <Link href={`/posts/${p.id}`}>{p.title}</Link>
                <span className="col-date">{p.created_at?.slice(0, 10)}</span>
              </span>
              <span className="col-stat">{p.views}</span>
              <span className="col-stat">{p.avg_rating || 0} ({p.rating_count})</span>
              <span className="col-stat">{p.comment_count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

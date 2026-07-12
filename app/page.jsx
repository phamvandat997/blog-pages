'use client';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TagCarousel from './components/TagCarousel';
import PostBanner from './components/PostBanner';

function PostCard({ post }) {
  const inner = (
    <>
      {/* 1. Banner */}
      <div className="card-banner">
        <PostBanner post={post} variant="card" />
        {post.premium && <span className="banner-badge">⭐ Đánh giá cao</span>}
        {post.locked && <span className="banner-lock">🔒</span>}
      </div>

      {/* 2. Tiêu đề + mô tả ngắn */}
      <div className="card-main">
        <h2 className="card-title">{post.title}</h2>
        <p className="excerpt">{post.excerpt}</p>
      </div>

      {/* 3. Tác giả, ngày, lượt xem, số đánh giá */}
      <div className="card-footer">
        <span className="cf-author">✍️ {post.author}</span>
        <span>{post.created_at?.slice(0, 10)}</span>
        <span className="cf-stats">
          <span title="Lượt xem">👁️ {post.views}</span>
          <span title="Số đánh giá">⭐ {post.rating_count}</span>
        </span>
      </div>
    </>
  );

  return (
    <div className={`card post-card reveal ${post.locked ? 'locked' : ''}`}>
      {post.locked ? (
        <>
          {inner}
          <div className="lock-overlay">
            <Link href="/login" className="btn btn-primary">Đăng nhập</Link>
          </div>
        </>
      ) : (
        <Link href={`/posts/${post.id}`} className="card-link">{inner}</Link>
      )}
    </div>
  );
}

const PER_PAGE = 30; // 3 cột x 10 dòng

function HomeContent() {
  const searchParams = useSearchParams();
  const q = searchParams.get('q') || '';

  const [posts, setPosts] = useState([]);
  const [tags, setTags] = useState([]);
  const [totalPosts, setTotalPosts] = useState(0);
  const [loggedIn, setLoggedIn] = useState(false);
  const [activeTag, setActiveTag] = useState('');
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  async function load(tag = activeTag) {
    setLoading(true);
    setPage(1);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (tag) params.set('tag', tag);
    const res = await fetch(`/api/posts?${params}`);
    const data = await res.json();
    setPosts(data.posts);
    setTags(data.tags);
    setTotalPosts(data.totalPosts);
    setLoggedIn(data.loggedIn);
    setLoading(false);
  }

  // Tải lại khi từ khoá tìm kiếm trên URL thay đổi
  useEffect(() => {
    load(activeTag);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function pickTag(t) {
    const next = t === activeTag ? '' : t;
    setActiveTag(next);
    load(next);
  }

  const totalPages = Math.max(1, Math.ceil(posts.length / PER_PAGE));
  const current = Math.min(page, totalPages);
  const paged = posts.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  function goPage(p) {
    setPage(p);
    document.getElementById('posts')?.scrollIntoView({ behavior: 'smooth' });
  }

  // Hiện dần (reveal) các phần tử khi cuộn tới. Tôn trọng prefers-reduced-motion.
  const rootRef = useRef(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = [...root.querySelectorAll('.reveal:not(.in)')];
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof IntersectionObserver === 'undefined') {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.14 }
    );
    const vh = window.innerHeight;
    els.forEach((el) => {
      // Phần tử đã (gần) trong khung nhìn lúc tải: hiện ngay, không chờ observer
      // (an toàn nếu observer không kích hoạt, tránh nội dung kẹt ẩn).
      if (el.getBoundingClientRect().top < vh * 0.9) {
        el.classList.add('in');
      } else {
        obs.observe(el);
      }
    });
    return () => obs.disconnect();
  }, [loading, current, posts]);

  return (
    <div className="aether" ref={rootRef}>
      <header className="aether-hero reveal">
        <video className="aether-hero-video" autoPlay muted loop playsInline preload="auto">
          <source src="/video.mp4" type="video/mp4" />
        </video>
        <div className="aether-hero-inner">
          <div className="aether-kicker"><span></span> Cộng đồng lập trình · chia sẻ kiến thức</div>
          <h1 className="aether-title">DevBlog</h1>
          <p className="aether-sub">
            Kiến thức lập trình cho cộng đồng — mỗi bài viết là một ô cửa sáng đèn giữa màn đêm.
          </p>
        </div>
      </header>

      <div className="aether-wrap aether-wrap--flush">
        {q && (
          <p className="search-info reveal">
            Kết quả tìm kiếm cho “{q}” <Link href="/">✕ Xoá bộ lọc</Link>
          </p>
        )}

        <TagCarousel tags={tags} activeTag={activeTag} onPick={pickTag} totalPosts={totalPosts} />

        <div id="posts" style={{ scrollMarginTop: 80 }} />
        {loading ? (
          <p className="empty">Đang tải…</p>
        ) : posts.length === 0 ? (
          <p className="empty">Không tìm thấy bài viết nào.</p>
        ) : (
          <>
            <div className="post-grid">
              {paged.map((p) => <PostCard key={p.id} post={p} />)}
            </div>

            {totalPages > 1 && (
              <div className="list-footer">
                <div className="pagination">
                  <button className="page-btn" onClick={() => goPage(current - 1)} disabled={current === 1}>‹</button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      className={`page-btn ${p === current ? 'active' : ''}`}
                      onClick={() => goPage(p)}
                    >
                      {p}
                    </button>
                  ))}
                  <button className="page-btn" onClick={() => goPage(current + 1)} disabled={current === totalPages}>›</button>
                </div>
                <button
                  className="back-top-icon"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  aria-label="Lên đầu trang"
                  title="Lên đầu trang"
                >
                  ↑
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<p className="empty">Đang tải…</p>}>
      <HomeContent />
    </Suspense>
  );
}

'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Comments from '../../components/Comments';
import PostBanner from '../../components/PostBanner';
import TableOfContents from '../../components/TableOfContents';

function RelatedCarousel({ related }) {
  const carouselRef = useRef(null);

  const scroll = (direction) => {
    if (!carouselRef.current) return;
    const scrollAmount = 280;
    if (direction === 'left') {
      carouselRef.current.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    } else {
      carouselRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  return (
    <div className="related-carousel-wrapper">
      <button className="carousel-btn carousel-btn-left" onClick={() => scroll('left')} aria-label="Cuộn trái">‹</button>
      <div className="related-carousel" ref={carouselRef}>
        <div className="related-track">
          {related.map((r) => (
            <Link key={r.id} href={`/posts/${r.id}`} className="related-item">
              <PostBanner post={r} variant="related" />
              <div className="related-info">
                <span className="related-title">{r.title}</span>
                <span className="related-meta">
                  <span className="stars-display" title="Đánh giá">★ {r.avg_rating || 0}</span>
                  <span title="Lượt xem">👁️ {r.views}</span>
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
      <button className="carousel-btn carousel-btn-right" onClick={() => scroll('right')} aria-label="Cuộn phải">›</button>
    </div>
  );
}

export default function PostPage() {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [related, setRelated] = useState([]);
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState('');
  const [hover, setHover] = useState(0);
  const fetchedId = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    // Tránh gọi 2 lần (React StrictMode ở dev) khiến lượt xem +2
    if (fetchedId.current === id) return;
    fetchedId.current = id;
    fetch(`/api/posts/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else {
          setPost(d.post);
          setRelated(d.related || []);
          setLoggedIn(d.loggedIn);
        }
      });
  }, [id]);

  async function rate(stars) {
    const res = await fetch(`/api/posts/${id}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stars }),
    });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    setPost({ ...post, avg_rating: d.avg_rating, rating_count: d.rating_count, myRating: d.myRating });
  }

  if (error && !post) return <p className="empty">{error}</p>;
  if (!post) return <p className="empty">Đang tải…</p>;

  return (
    <div className="aether">
    <div className="aether-wrap">
    <div className="post-page">
    <article className="post-main">
      {post.status === 'pending' && (
        <div className="status-banner pending">⏳ Bài viết đang chờ quản trị viên duyệt. Chỉ bạn và admin nhìn thấy bài này.</div>
      )}
      {post.status === 'rejected' && (
        <div className="status-banner rejected">
          <div>❌ Bài viết đã bị từ chối. Bạn có thể <Link href={`/write?edit=${post.id}`}>chỉnh sửa</Link> và gửi lại.</div>
          {post.review_feedback && (
            <div className="review-feedback">💬 Phản hồi từ quản trị viên: {post.review_feedback}</div>
          )}
        </div>
      )}
      <div className="post-hero">
        <PostBanner post={post} variant="hero" />
      </div>
      <div className="post-header">
        <Link href="/" className="back-arrow" aria-label="Quay lại trang chủ">←</Link>
        <h1 className="post-title">{post.locked && '🔒 '}{post.title}</h1>
      </div>
      <div className="meta">
        <span>✍️ {post.author}</span>
        <span>{post.created_at?.slice(0, 10)}</span>
        <span title="Lượt xem">👁️ {post.views}</span>
        <span
          className="meta-rating"
          title={loggedIn ? (post.myRating ? `Bạn đã đánh giá ${post.myRating} sao` : 'Bấm để đánh giá') : 'Đăng nhập để đánh giá'}
        >
          {[1, 2, 3, 4, 5].map((s) => {
            const on = loggedIn
              ? (hover || post.myRating || 0) >= s
              : Math.round(post.avg_rating) >= s;
            return (
              <button
                key={s}
                className={`star-inline ${on ? 'on' : ''}`}
                disabled={!loggedIn}
                onMouseEnter={() => loggedIn && setHover(s)}
                onMouseLeave={() => loggedIn && setHover(0)}
                onClick={() => loggedIn && rate(s)}
                aria-label={`${s} sao`}
              >
                ★
              </button>
            );
          })}
          {post.rating_count > 0 && (
            <span className="rating-num">{post.avg_rating} ({post.rating_count})</span>
          )}
        </span>
        <span className="social-share">
          <a href={`https://www.facebook.com/sharer/sharer.php?u=${typeof window !== 'undefined' ? encodeURIComponent(window.location.href) : ''}`} target="_blank" rel="noopener noreferrer" title="Chia sẻ trên Facebook" aria-label="Chia sẻ trên Facebook">f</a>
          <a href={`https://twitter.com/intent/tweet?url=${typeof window !== 'undefined' ? encodeURIComponent(window.location.href) : ''}&text=${encodeURIComponent(post.title)}`} target="_blank" rel="noopener noreferrer" title="Chia sẻ trên Twitter" aria-label="Chia sẻ trên Twitter">𝕏</a>
        </span>
        {post.premium && <span className="badge-premium">⭐ Đánh giá cao</span>}
      </div>
      {error && <p className="error">{error}</p>}
      <div className="tags">
        {post.tags.map((t) => <span key={t} className="tag small">#{t}</span>)}
      </div>

      {post.locked ? (
        <div className="card locked">
          <p>Bài viết này được cộng đồng đánh giá cao và dành cho thành viên.</p>
          <p className="locked-note">
            <Link href="/login">Đăng nhập</Link> hoặc <Link href="/register">đăng ký miễn phí</Link> để đọc toàn bộ nội dung.
          </p>
        </div>
      ) : post.format === 'html' ? (
        <>
          <TableOfContents contentRef={contentRef} deps={post.id} />
          <div ref={contentRef} className="post-content rich" dangerouslySetInnerHTML={{ __html: post.content }} />
        </>
      ) : (
        <div className="post-content">{post.content}</div>
      )}

      {!post.locked && <Comments postId={post.id} />}
    </article>

      {related.length > 0 && (
        <section className="related-section">
          <h3 className="aside-title">Bài viết liên quan</h3>
          <RelatedCarousel related={related} />
        </section>
      )}
    </div>
    </div>
    </div>
  );
}

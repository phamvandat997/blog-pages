'use client';

// Kích thước ảnh placeholder theo ngữ cảnh hiển thị
const SIZE = {
  card: '800/450',
  hero: '1200/500',
  related: '400/300',
};

const VIDEO_RE = /\.(mp4|webm|ogv|mov)(\?|$)/i;

export default function PostBanner({ post, variant = 'card' }) {
  const cls = `post-banner banner-${variant}`;
  const hue = (Number(post.id) * 47) % 360;
  const bg = `linear-gradient(135deg, hsl(${hue} 65% 42%), hsl(${(hue + 45) % 360} 60% 26%))`;

  // Bìa là video: tự phát (muted để trình duyệt cho phép autoplay), lặp lại.
  // Trang chi tiết (hero) thêm controls để người xem bật tiếng/tạm dừng.
  if (post.image && VIDEO_RE.test(post.image)) {
    return (
      <video
        className={cls}
        src={post.image}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        controls={variant === 'hero'}
        style={{ background: bg }}
      />
    );
  }

  // Ưu tiên ảnh của bài viết; nếu chưa có thì dùng ảnh placeholder tất định theo id
  const src = post.image || `https://picsum.photos/seed/devblog${post.id}/${SIZE[variant] || SIZE.card}`;

  return <img className={cls} src={src} alt={post.title} loading="lazy" style={{ background: bg }} />;
}

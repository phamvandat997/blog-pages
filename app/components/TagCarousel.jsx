'use client';

export default function TagCarousel({ tags, activeTag, onPick, totalPosts = 0 }) {
  if (!tags || tags.length === 0) return null;

  const total = totalPosts;

  return (
    <div className="tag-carousel">
      <div className="tag-track">
        <button
          className={`tag tag-all ${activeTag === '' ? 'active' : ''}`}
          onClick={() => onPick('')}
        >
          Tất cả
          <span className="tag-count">{total}</span>
        </button>
        {tags.map((t) => (
          <button
            key={t.name}
            className={`tag ${t.name === activeTag ? 'active' : ''}`}
            onClick={() => onPick(t.name)}
          >
            {t.name.toLowerCase()}
            <span className="tag-count">{t.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

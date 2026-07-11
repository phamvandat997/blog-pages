'use client';
import { useEffect, useState } from 'react';

// Bỏ dấu tiếng Việt rồi tạo slug an toàn cho id/anchor.
function slugify(text, index) {
  const base = (text || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // bỏ dấu
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || `heading-${index}`;
}

export default function TableOfContents({ contentRef, deps }) {
  const [items, setItems] = useState([]);
  const [activeId, setActiveId] = useState('');

  // Quét heading, gán id và dựng danh sách mục lục mỗi khi nội dung đổi.
  useEffect(() => {
    const root = contentRef?.current;
    if (!root) return;

    const headings = Array.from(root.querySelectorAll('h1, h2, h3'));
    const used = new Set();
    const next = [];

    headings.forEach((h, i) => {
      const text = h.textContent.trim();
      if (!text) return;
      let id = h.id || slugify(text, i);
      let unique = id;
      let n = 2;
      while (used.has(unique)) unique = `${id}-${n++}`;
      used.add(unique);
      h.id = unique;
      next.push({ id: unique, text, level: Number(h.tagName[1]) });
    });

    setItems(next);
  }, [contentRef, deps]);

  // Scrollspy: heading đang đọc = heading cuối cùng đã trôi qua mốc dưới thanh nav.
  // Tính theo vị trí cuộn (không dùng IntersectionObserver) để không bị "hụt"
  // khi đang ở giữa một mục dài mà không có heading nào cắt qua vùng quan sát.
  useEffect(() => {
    if (items.length < 2) return;
    const nodes = items
      .map((it) => document.getElementById(it.id))
      .filter(Boolean);
    if (nodes.length === 0) return;

    const OFFSET = 90; // chừa chỗ cho thanh nav dính (sticky)

    const compute = () => {
      let current = nodes[0].id;
      for (const n of nodes) {
        if (n.getBoundingClientRect().top - OFFSET <= 0) current = n.id;
        else break;
      }
      setActiveId(current);
    };

    compute();
    window.addEventListener('scroll', compute, { passive: true });
    window.addEventListener('resize', compute);
    return () => {
      window.removeEventListener('scroll', compute);
      window.removeEventListener('resize', compute);
    };
  }, [items]);

  function handleClick(e, id) {
    e.preventDefault();
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
    }
  }

  if (items.length < 2) return null;

  return (
    <nav className="post-toc" aria-label="Mục lục">
      <div className="post-toc-title">Mục lục</div>
      {items.map((it) => (
        <a
          key={it.id}
          href={`#${it.id}`}
          className={`lvl-${it.level} ${activeId === it.id ? 'active' : ''}`}
          onClick={(e) => handleClick(e, it.id)}
        >
          {it.text}
        </a>
      ))}
    </nav>
  );
}

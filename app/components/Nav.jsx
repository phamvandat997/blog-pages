'use client';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';

// Chỉ tải editor (CodeMirror) khi người dùng mở playground lần đầu.
const CodePlayground = dynamic(() => import('./CodePlayground'), { ssr: false });

// Các trang ẩn ô tìm kiếm trên navigation
const HIDE_SEARCH = ['/manage'];

export default function Nav() {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef(null);
  const router = useRouter();
  const pathname = usePathname();
  const showSearch = !HIDE_SEARCH.includes(pathname);
  // Các trang dùng giao diện Aether (nền tối) → nav trong suốt đè lên hero
  const isAether = pathname === '/' || pathname.startsWith('/posts/');

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    function onClick(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  // Nav trong suốt trên hero → hiện nền tối mờ khi cuộn xuống (chỉ trang Aether)
  useEffect(() => {
    if (!isAether) {
      setScrolled(false);
      return;
    }
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isAether]);

  // Đồng bộ ô tìm kiếm với URL và đặt --nav-height cho các phần dính (sticky).
  // Dùng ResizeObserver để --nav-height luôn khớp chiều cao thực của nav (kể cả
  // khi nav wrap ở màn nhỏ), thay vì chỉ nghe sự kiện resize của window.
  useEffect(() => {
    setTerm(new URLSearchParams(window.location.search).get('q') || '');
    const nav = document.querySelector('.nav');
    if (!nav) return;
    const setH = () =>
      document.documentElement.style.setProperty('--nav-height', `${nav.offsetHeight}px`);
    setH();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(setH) : null;
    ro?.observe(nav);
    window.addEventListener('resize', setH);
    return () => { ro?.disconnect(); window.removeEventListener('resize', setH); };
  }, []);

  function onSearch(e) {
    e.preventDefault();
    const t = term.trim();
    router.push(t ? `/?q=${encodeURIComponent(t)}` : '/');
  }

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setOpen(false);
    router.push('/');
    router.refresh();
    window.location.reload();
  }

  return (
    <nav className={`nav ${isAether ? 'nav-overlay' : ''} ${isAether && scrolled ? 'nav-scrolled' : ''}`}>
      <div className="nav-inner">
        <Link href="/" className="brand">
          <svg className="brand-logo" viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
            <rect x="1" y="1" width="30" height="30" rx="8" fill="var(--accent)" />
            <path d="M12 10 L7 16 L12 22 M20 10 L25 16 L20 22" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>DevBlog</span>
        </Link>

        {showSearch && (
          <form className="nav-search" onSubmit={onSearch} role="search">
            <input
              type="search"
              placeholder="Tìm kiếm bài viết…"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              aria-label="Tìm kiếm bài viết"
            />
          </form>
        )}

        <div className="nav-links">
          <button
            className="code-nav-btn"
            onClick={() => setPlaygroundOpen(true)}
            aria-label="Chạy thử code"
            title="Chạy thử code"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M8 8 L4 12 L8 16 M16 8 L20 12 L16 16" />
            </svg>
          </button>
          {loaded && (user ? (
            <div className="user-menu" ref={menuRef}>
              <button
                className="user-trigger"
                onClick={() => setOpen((v) => !v)}
                aria-label="Tài khoản"
                aria-expanded={open}
              >
                {user.avatar ? (
                  <img className="nav-avatar" src={user.avatar} alt={user.name} />
                ) : (
                  <span className="user-icon">{(user.name || '?').charAt(0).toUpperCase()}</span>
                )}
              </button>
              {open && (
                <div className="user-dropdown">
                  <div className="user-dropdown-head">
                    <strong>{user.name}</strong>
                    {user.email && <span className="user-email">{user.email}</span>}
                  </div>
                  {user.role === 'admin' && (
                    <Link href="/admin" className="user-dropdown-item" onClick={() => setOpen(false)}>
                      🛡️ Duyệt bài
                    </Link>
                  )}
                  <Link href="/dashboard" className="user-dropdown-item" onClick={() => setOpen(false)}>
                    📊 Dashboard
                  </Link>
                  <Link href="/manage" className="user-dropdown-item" onClick={() => setOpen(false)}>
                    📝 Quản lý bài viết
                  </Link>
                  <Link href="/write" className="user-dropdown-item" onClick={() => setOpen(false)}>
                    ✍️ Viết bài mới
                  </Link>
                  <button className="user-dropdown-item" onClick={logout}>
                    ⎋ Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/login" className="btn btn-outline">Đăng nhập</Link>
              <Link href="/register" className="btn btn-register">Đăng ký</Link>
            </>
          ))}
        </div>
      </div>
      {playgroundOpen && <CodePlayground open onClose={() => setPlaygroundOpen(false)} />}
    </nav>
  );
}

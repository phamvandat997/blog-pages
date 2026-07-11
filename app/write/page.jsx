'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import RichEditor from '../components/RichEditor';
import { markdownToHtml } from '@/lib/markdown';

export default function WritePage() {
  const [user, setUser] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [editId, setEditId] = useState(null);
  const [ready, setReady] = useState(false);
  const [initialHtml, setInitialHtml] = useState('');
  const [title, setTitle] = useState('');
  const [tags, setTags] = useState('');
  const [content, setContent] = useState('');
  const [banner, setBanner] = useState('');
  const [bannerKind, setBannerKind] = useState('image');
  const [bannerBusy, setBannerBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const bannerInput = useRef(null);
  const mdInput = useRef(null);
  const editorRef = useRef(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('edit');
    setEditId(id);

    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setUser(d.user))
      .finally(() => setLoaded(true));

    if (id) {
      fetch(`/api/posts/${id}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.post) {
            setTitle(d.post.title);
            setTags((d.post.tags || []).join(', '));
            setBanner(d.post.image || '');
            setBannerKind(/\.(mp4|webm|ogv|mov)(\?|$)/i.test(d.post.image || '') ? 'video' : 'image');
            setContent(d.post.content || '');
            setInitialHtml(d.post.format === 'html' ? d.post.content || '' : `<p>${(d.post.content || '').replace(/\n/g, '<br/>')}</p>`);
          }
        })
        .finally(() => setReady(true));
    } else {
      setReady(true);
    }
  }, []);

  function clearError(field) {
    setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
  }

  async function uploadBanner(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const fd = new FormData();
    fd.set('file', f);
    setBannerBusy(true);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const d = await res.json();
    setBannerBusy(false);
    if (d.error) { setErrors((e) => ({ ...e, banner: d.error })); return; }
    setBanner(d.url);
    setBannerKind(d.kind);
    clearError('banner');
  }

  async function importMarkdown(e) {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let text;
    try {
      text = await f.text();
    } catch {
      setErrors((er) => ({ ...er, content: 'Không đọc được tệp Markdown' }));
      return;
    }
    const html = markdownToHtml(text);
    const current = (editorRef.current?.getHtml() || '').replace(/<[^>]*>/g, '').trim();
    if (current && !window.confirm('Nội dung hiện tại sẽ bị thay thế bằng tệp Markdown. Tiếp tục?')) {
      return;
    }
    editorRef.current?.setHtml(html);
    clearError('content');
  }

  function validate() {
    const plain = content.replace(/<[^>]*>/g, '').trim();
    const hasMedia = /<(img|video)\b/i.test(content);
    const next = {};
    if (!title.trim()) next.title = 'Tiêu đề không được để trống';
    if (!tags.trim()) next.tags = 'Vui lòng nhập ít nhất một tag';
    if (!banner) next.banner = 'Vui lòng tải ảnh/video bìa lên';
    if (!plain && !hasMedia) next.content = 'Nội dung không được để trống';
    return next;
  }

  async function submit(e) {
    e.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    const url = editId ? `/api/posts/${editId}` : '/api/posts';
    const method = editId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, content, tags, format: 'html', image: banner || null }),
    });
    const d = await res.json();
    setBusy(false);
    if (d.error) {
      // Gắn lỗi trùng tiêu đề vào đúng ô
      if (res.status === 409) setErrors({ title: d.error });
      else setErrors({ form: d.error });
      return;
    }
    // pending => tác giả xem bài với banner "chờ duyệt"
    window.location.href = `/posts/${d.id}`;
  }

  if (!loaded || !ready) return <p className="empty">Đang tải…</p>;

  if (!user) {
    return (
      <div className="card form-card">
        <h1>Viết bài</h1>
        <p>Bạn cần đăng nhập để viết bài chia sẻ với cộng đồng.</p>
        <p className="hint">
          <Link href="/login">Đăng nhập</Link> hoặc <Link href="/register">đăng ký</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="write-page">
      <div className="write-head">
        <h1 style={{ fontSize: '1.6rem' }}>{editId ? 'Sửa bài viết' : 'Viết bài mới'}</h1>
        <Link href="/manage" className="btn btn-outline btn-sm">← Quản lý bài viết</Link>
      </div>

      {user.role !== 'admin' && (
        <p className="review-note">ℹ️ Bài viết sẽ được gửi cho quản trị viên duyệt trước khi đăng.</p>
      )}

      <form onSubmit={submit} noValidate>
        <div className={`form-group ${errors.title ? 'has-error' : ''}`}>
          <label>Tiêu đề <span className="req">*</span></label>
          <input
            className="write-title"
            value={title}
            onChange={(e) => { setTitle(e.target.value); clearError('title'); }}
            placeholder="Tiêu đề bài viết…"
          />
          {errors.title && <span className="field-error">{errors.title}</span>}
        </div>

        <div className={`form-group ${errors.banner ? 'has-error' : ''}`}>
          <label>Ảnh/Video bìa (banner) <span className="req">*</span></label>
          {banner ? (
            <div className="banner-preview">
              {bannerKind === 'video' ? (
                <video src={banner} controls preload="metadata" />
              ) : (
                <img src={banner} alt="Ảnh bìa" />
              )}
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setBanner('')}>Xoá bìa</button>
            </div>
          ) : (
            <button
              type="button"
              className="banner-upload"
              onClick={() => bannerInput.current?.click()}
              disabled={bannerBusy}
            >
              {bannerBusy ? 'Đang tải…' : '🖼️ Tải ảnh hoặc video bìa lên'}
            </button>
          )}
          <input type="file" accept="image/*,video/*" hidden ref={bannerInput} onChange={uploadBanner} />
          {errors.banner && <span className="field-error">{errors.banner}</span>}
        </div>

        <div className={`form-group ${errors.tags ? 'has-error' : ''}`}>
          <label>Tags (phân cách bằng dấu phẩy) <span className="req">*</span></label>
          <input
            value={tags}
            onChange={(e) => { setTags(e.target.value); clearError('tags'); }}
            placeholder="javascript, react"
          />
          {errors.tags && <span className="field-error">{errors.tags}</span>}
        </div>

        <div className={`form-group field-content ${errors.content ? 'has-error' : ''}`}>
          <div className="content-head">
            <label>Nội dung <span className="req">*</span></label>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => mdInput.current?.click()}
              title="Nạp nội dung từ tệp .md (giữ nguyên định dạng)"
            >
              ⬇ Import Markdown
            </button>
            <input
              type="file"
              accept=".md,.markdown,text/markdown"
              hidden
              ref={mdInput}
              onChange={importMarkdown}
            />
          </div>
          <RichEditor ref={editorRef} onChange={(html) => { setContent(html); clearError('content'); }} initialHtml={initialHtml} />
          {errors.content && <span className="field-error">{errors.content}</span>}
        </div>

        {errors.form && <p className="error">{errors.form}</p>}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Đang lưu…' : editId ? 'Lưu thay đổi' : (user.role === 'admin' ? 'Đăng bài' : 'Gửi duyệt')}
        </button>
      </form>
    </div>
  );
}

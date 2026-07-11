'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🎉'];

function Avatar({ name, src }) {
  if (src) return <img className="comment-avatar" src={src} alt={name} />;
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return <span className="comment-avatar placeholder">{initial}</span>;
}

function fmtDate(s) {
  return s?.slice(0, 16).replace('T', ' ');
}

function Reactions({ comment, loggedIn, onReact }) {
  const [picker, setPicker] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    function onDoc(e) {
      if (ref.current && !ref.current.contains(e.target)) setPicker(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className="reactions">
      {comment.reactions.map((r) => (
        <button
          key={r.emoji}
          className={`reaction ${r.mine ? 'mine' : ''}`}
          onClick={() => loggedIn && onReact(comment.id, r.emoji)}
          disabled={!loggedIn}
        >
          <span>{r.emoji}</span> {r.count}
        </button>
      ))}
      {loggedIn && (
        <div className="reaction-add" ref={ref}>
          <button className="reaction add-btn" onClick={() => setPicker((v) => !v)} aria-label="Thêm cảm xúc">
            😊<span className="plus">+</span>
          </button>
          {picker && (
            <div className="reaction-picker">
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => { onReact(comment.id, e); setPicker(false); }}>
                  {e}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CommentItem({ comment, loggedIn, isReply, onReply, onEdit, onDelete, onReact }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.content);
  const [replying, setReplying] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyVideo, setReplyVideo] = useState(null);
  const [busy, setBusy] = useState(false);

  async function saveEdit() {
    const text = draft.trim();
    if (!text) return;
    setBusy(true);
    await onEdit(comment.id, text);
    setBusy(false);
    setEditing(false);
  }

  async function sendReply() {
    const text = replyText.trim();
    if (!text && !replyVideo) return;
    setBusy(true);
    await onReply(comment.id, text, replyVideo);
    setBusy(false);
    setReplyText('');
    setReplyVideo(null);
    setReplying(false);
  }

  return (
    <li className={`comment ${isReply ? 'reply' : ''}`}>
      <Avatar name={comment.author} src={comment.avatar} />
      <div className="comment-body">
        <div className="comment-head">
          <strong>{comment.author}</strong>
          <span className="comment-date">{fmtDate(comment.created_at)}</span>
        </div>

        {editing ? (
          <div className="comment-edit">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} maxLength={2000} />
            <div className="comment-actions">
              <button className="btn btn-primary btn-sm" disabled={busy || !draft.trim()} onClick={saveEdit}>Lưu</button>
              <button className="btn btn-outline btn-sm" onClick={() => { setEditing(false); setDraft(comment.content); }}>Huỷ</button>
            </div>
          </div>
        ) : (
          <>
            {comment.content && <p className="comment-text">{comment.content}</p>}
            {comment.image && (
              <a href={comment.image} target="_blank" rel="noreferrer">
                <img className="comment-image" src={comment.image} alt="đính kèm" loading="lazy" />
              </a>
            )}
            {comment.video && (
              <video className="comment-video" src={comment.video} controls preload="metadata" />
            )}
          </>
        )}

        {!editing && <Reactions comment={comment} loggedIn={loggedIn} onReact={onReact} />}

        {!editing && (
          <div className="comment-links">
            {loggedIn && !isReply && (
              <button className="comment-link" onClick={() => setReplying((v) => !v)}>Trả lời</button>
            )}
            {comment.mine && (
              <>
                <button className="comment-link" onClick={() => setEditing(true)}>Sửa</button>
                <button className="comment-link danger" onClick={() => onDelete(comment.id, isReply)}>Xoá</button>
              </>
            )}
          </div>
        )}

        {replying && (
          <div className="comment-edit">
            <textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder={`Trả lời ${comment.author}…`}
            />
            <div className="comment-attach">
              <label className="attach-label">
                📎 Ảnh/Video
                <input type="file" accept="image/*,video/*" hidden onChange={(e) => setReplyVideo(e.target.files[0] || null)} />
              </label>
              {replyVideo && <span className="attach-name">{replyVideo.name}<button onClick={() => setReplyVideo(null)}>✕</button></span>}
            </div>
            <div className="comment-actions">
              <button className="btn btn-primary btn-sm" disabled={busy || (!replyText.trim() && !replyVideo)} onClick={sendReply}>
                {busy ? 'Đang gửi…' : 'Gửi'}
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => { setReplying(false); setReplyText(''); setReplyVideo(null); }}>Huỷ</button>
            </div>
          </div>
        )}

        {comment.replies && comment.replies.length > 0 && (
          <ul className="comment-list replies">
            {comment.replies.map((r) => (
              <CommentItem
                key={r.id}
                comment={r}
                loggedIn={loggedIn}
                isReply
                onReply={onReply}
                onEdit={onEdit}
                onDelete={onDelete}
                onReact={onReact}
              />
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export default function Comments({ postId }) {
  const [comments, setComments] = useState([]);
  const [total, setTotal] = useState(0);
  const [loggedIn, setLoggedIn] = useState(false);
  const [content, setContent] = useState('');
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/posts/${postId}/comments`);
    const d = await res.json();
    setComments(d.comments || []);
    setTotal(d.total || 0);
    setLoggedIn(!!d.loggedIn);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [postId]);

  function applyReactions(list, id, reactions) {
    return list.map((c) => {
      if (c.id === id) return { ...c, reactions };
      if (c.replies?.length) {
        return { ...c, replies: c.replies.map((r) => (r.id === id ? { ...r, reactions } : r)) };
      }
      return c;
    });
  }

  async function submit(e) {
    e.preventDefault();
    if (!content.trim() && !video) return;
    setBusy(true);
    setError('');
    const fd = new FormData();
    fd.set('content', content.trim());
    if (video) fd.set('file', video);
    const res = await fetch(`/api/posts/${postId}/comments`, { method: 'POST', body: fd });
    const d = await res.json();
    setBusy(false);
    if (d.error) { setError(d.error); return; }
    setComments([d.comment, ...comments]);
    setTotal((t) => t + 1);
    setContent('');
    setVideo(null);
  }

  async function addReply(parentId, text, videoFile) {
    const fd = new FormData();
    fd.set('content', text || '');
    fd.set('parentId', String(parentId));
    if (videoFile) fd.set('file', videoFile);
    const res = await fetch(`/api/posts/${postId}/comments`, { method: 'POST', body: fd });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    setComments((list) =>
      list.map((c) => (c.id === parentId ? { ...c, replies: [...c.replies, d.comment] } : c))
    );
    setTotal((t) => t + 1);
  }

  async function editComment(id, text) {
    const res = await fetch(`/api/comments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text }),
    });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    setComments((list) =>
      list.map((c) => {
        if (c.id === id) return { ...c, content: text };
        return { ...c, replies: c.replies.map((r) => (r.id === id ? { ...r, content: text } : r)) };
      })
    );
  }

  async function deleteComment(id, isReply) {
    const res = await fetch(`/api/comments/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    if (isReply) {
      setComments((list) => list.map((c) => ({ ...c, replies: c.replies.filter((r) => r.id !== id) })));
      setTotal((t) => t - 1);
    } else {
      const removed = comments.find((c) => c.id === id);
      const count = 1 + (removed?.replies?.length || 0);
      setComments((list) => list.filter((c) => c.id !== id));
      setTotal((t) => t - count);
    }
  }

  async function react(id, emoji) {
    const res = await fetch(`/api/comments/${id}/react`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emoji }),
    });
    const d = await res.json();
    if (d.error) { setError(d.error); return; }
    setComments((list) => applyReactions(list, id, d.reactions));
  }

  return (
    <section className="comments">
      <h3 className="section-title">💬 Bình luận {total > 0 && `(${total})`}</h3>

      {loggedIn ? (
        <form className="comment-form" onSubmit={submit}>
          <textarea
            placeholder="Chia sẻ suy nghĩ của bạn…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            maxLength={2000}
          />
          <div className="comment-form-bottom">
            <div className="comment-attach">
              <label className="attach-label">
                📎 Đính kèm ảnh/video
                <input type="file" accept="image/*,video/*" hidden onChange={(e) => setVideo(e.target.files[0] || null)} />
              </label>
              {video && (
                <span className="attach-name">
                  {video.name}
                  <button type="button" onClick={() => setVideo(null)}>✕</button>
                </span>
              )}
            </div>
            <div className="comment-form-actions">
              {error && <span className="error">{error}</span>}
              <button className="btn btn-primary" disabled={busy || (!content.trim() && !video)}>
                {busy ? 'Đang gửi…' : 'Gửi bình luận'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <p className="hint">
          <Link href="/login">Đăng nhập</Link> để tham gia bình luận.
        </p>
      )}

      {loading ? (
        <p className="empty">Đang tải bình luận…</p>
      ) : comments.length === 0 ? (
        <p className="empty">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              loggedIn={loggedIn}
              onReply={addReply}
              onEdit={editComment}
              onDelete={deleteComment}
              onReact={react}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

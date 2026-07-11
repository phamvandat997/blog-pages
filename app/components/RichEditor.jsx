'use client';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';

const RichEditor = forwardRef(function RichEditor({ onChange, initialHtml = '' }, editorRef) {
  const ref = useRef(null);
  const imgInput = useRef(null);
  const vidInput = useRef(null);
  const [uploading, setUploading] = useState(false);

  // Cho phép component cha nạp/đọc nội dung sau khi đã mount (vd import Markdown)
  useImperativeHandle(editorRef, () => ({
    setHtml(html) {
      if (!ref.current) return;
      ref.current.innerHTML = html || '';
      emit();
    },
    getHtml() {
      return ref.current?.innerHTML || '';
    },
  }));

  useEffect(() => {
    if (initialHtml && ref.current) {
      ref.current.innerHTML = initialHtml;
      onChange?.(initialHtml);
    }
    // Chỉ nạp nội dung ban đầu một lần khi mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function emit() {
    onChange?.(ref.current?.innerHTML || '');
  }

  function exec(cmd, value = null) {
    ref.current?.focus();
    document.execCommand(cmd, false, value);
    emit();
  }

  function setBlock(tag) {
    if (!tag) return;
    ref.current?.focus();
    document.execCommand('formatBlock', false, tag);
    emit();
  }

  function addLink() {
    const url = prompt('Nhập URL liên kết:');
    if (url) exec('createLink', url);
  }

  async function upload(file, kind) {
    const fd = new FormData();
    fd.set('file', file);
    setUploading(true);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const d = await res.json();
    setUploading(false);
    if (d.error) {
      alert(d.error);
      return;
    }
    ref.current?.focus();
    const html =
      d.kind === 'video'
        ? `<video src="${d.url}" controls class="rich-media"></video><p><br/></p>`
        : `<img src="${d.url}" alt="" class="rich-media" /><p><br/></p>`;
    document.execCommand('insertHTML', false, html);
    emit();
  }

  function onFile(e, kind) {
    const f = e.target.files[0];
    if (f) upload(f, kind);
    e.target.value = '';
  }

  return (
    <div className="rich-editor">
      <div className="rich-toolbar">
        <select
          className="rich-block"
          defaultValue=""
          onChange={(e) => {
            setBlock(e.target.value);
            e.target.selectedIndex = 0;
          }}
        >
          <option value="" disabled>Định dạng</option>
          <option value="p">Đoạn văn</option>
          <option value="h1">Tiêu đề 1</option>
          <option value="h2">Tiêu đề 2</option>
          <option value="h3">Tiêu đề 3</option>
          <option value="blockquote">Trích dẫn</option>
          <option value="pre">Mã (code)</option>
        </select>

        <span className="rich-sep" />
        <button type="button" onClick={() => exec('bold')} title="Đậm"><b>B</b></button>
        <button type="button" onClick={() => exec('italic')} title="Nghiêng"><i>I</i></button>
        <button type="button" onClick={() => exec('underline')} title="Gạch chân"><u>U</u></button>
        <button type="button" onClick={() => exec('strikeThrough')} title="Gạch ngang"><s>S</s></button>

        <span className="rich-sep" />
        <button type="button" onClick={() => exec('insertUnorderedList')} title="Danh sách chấm">• ≡</button>
        <button type="button" onClick={() => exec('insertOrderedList')} title="Danh sách số">1. ≡</button>

        <span className="rich-sep" />
        <button type="button" onClick={addLink} title="Chèn liên kết">🔗</button>
        <button type="button" onClick={() => imgInput.current?.click()} title="Chèn ảnh">🖼️</button>
        <button type="button" onClick={() => vidInput.current?.click()} title="Chèn video">🎬</button>

        <span className="rich-sep" />
        <button type="button" onClick={() => exec('removeFormat')} title="Xoá định dạng">✕</button>

        {uploading && <span className="rich-uploading">Đang tải tệp…</span>}
      </div>

      <div
        className="rich-content"
        contentEditable
        ref={ref}
        onInput={emit}
        suppressContentEditableWarning
        data-placeholder="Soạn nội dung bài viết của bạn ở đây…"
      />

      <input type="file" accept="image/*" hidden ref={imgInput} onChange={(e) => onFile(e, 'image')} />
      <input type="file" accept="video/*" hidden ref={vidInput} onChange={(e) => onFile(e, 'video')} />
    </div>
  );
});

export default RichEditor;

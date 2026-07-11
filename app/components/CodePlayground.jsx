'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import CodeEditor from './CodeEditor';

const TEMPLATES = {
  javascript: 'console.log("Hello, world!");',
  python: 'print("Hello, world!")',
  java: 'class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello, world!");\n  }\n}',
};

const LANGUAGES = [
  { id: 'javascript', label: 'JavaScript' },
  { id: 'python', label: 'Python' },
  { id: 'java', label: 'Java' },
];

export default function CodePlayground({ open, onClose }) {
  const [language, setLanguage] = useState('javascript');
  const [code, setCode] = useState(TEMPLATES.javascript);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);
  const [theme, setTheme] = useState('dark');

  // Đọc theme hiện tại của web mỗi khi mở modal.
  useEffect(() => {
    if (open) {
      setTheme(document.documentElement.getAttribute('data-theme') || 'dark');
    }
  }, [open]);

  // Đóng bằng phím Esc.
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  function changeLanguage(next) {
    // Chỉ thay bằng template mới nếu người dùng chưa sửa template cũ.
    setCode((cur) => (cur === TEMPLATES[language] ? TEMPLATES[next] : cur));
    setLanguage(next);
    setResult(null);
  }

  async function run() {
    setRunning(true);
    setResult(null);
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language, code }),
      });
      const d = await res.json();
      setResult(d.error ? { error: d.error } : d);
    } catch {
      setResult({ error: 'Không gửi được yêu cầu chạy code' });
    } finally {
      setRunning(false);
    }
  }

  if (!open) return null;

  // Portal ra document.body để không bị .nav (có backdrop-filter) làm containing block,
  // khiến position:fixed bị tính theo nav thay vì theo viewport.
  return createPortal(
    <div className="code-modal-backdrop" onMouseDown={onClose}>
      <div className="code-modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="code-modal-head">
          <strong>⌨️ Chạy thử code</strong>
          <select
            className="code-lang"
            value={language}
            onChange={(e) => changeLanguage(e.target.value)}
            aria-label="Chọn ngôn ngữ"
          >
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <button className="btn btn-primary btn-sm code-run" onClick={run} disabled={running}>
            {running ? 'Đang chạy…' : '▶ Run'}
          </button>
          <button className="code-close" onClick={onClose} aria-label="Đóng">✕</button>
        </div>

        <div className="code-editor-wrap">
          <CodeEditor value={code} onChange={setCode} language={language} theme={theme} />
        </div>

        <div className="code-output" aria-live="polite">
          {result == null && !running && <span className="code-output-empty">Kết quả sẽ hiển thị ở đây…</span>}
          {running && <span className="code-output-empty">Đang chạy code…</span>}
          {result?.error && <div className="code-err">⚠ {result.error}</div>}
          {result && !result.error && (
            <>
              {result.compileError && <pre className="code-err-pre">{result.compileError}</pre>}
              {result.stdout ? <pre>{result.stdout}</pre> : (!result.compileError && <span className="code-output-empty">(không có output)</span>)}
              {result.exitCode != null && <div className="code-exit">exit code: {result.exitCode}</div>}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

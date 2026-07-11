'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import OAuthButtons from '../components/OAuthButtons';

const OAUTH_ERRORS = {
  notconfigured: 'Đăng nhập mạng xã hội chưa được cấu hình trên máy chủ.',
  oauth: 'Đăng nhập mạng xã hội thất bại, vui lòng thử lại.',
  state: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.',
  denied: 'Bạn đã huỷ cấp quyền đăng nhập.',
  provider: 'Nhà cung cấp không được hỗ trợ.',
};

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('error');
    if (code) {
      const provider = params.get('provider');
      const msg = OAUTH_ERRORS[code] || 'Đã xảy ra lỗi khi đăng nhập.';
      setError(provider ? `${msg} (${provider})` : msg);
    }
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const d = await res.json();
    if (d.error) {
      setError(d.error);
      setBusy(false);
    } else {
      window.location.href = '/';
    }
  }

  return (
    <div className="card form-card">
      <h1>Đăng nhập</h1>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="form-group">
          <label>Mật khẩu</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <OAuthButtons />
      <p className="hint">
        Chưa có tài khoản? <Link href="/register">Đăng ký</Link>
      </p>
      <p className="hint">Tài khoản demo: demo@example.com / 123456</p>
    </div>
  );
}

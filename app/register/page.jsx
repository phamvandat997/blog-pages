'use client';
import Link from 'next/link';
import { useState } from 'react';
import OAuthButtons from '../components/OAuthButtons';

export default function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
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
      <h1>Đăng ký tài khoản</h1>
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Tên hiển thị</label>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="form-group">
          <label>Mật khẩu (ít nhất 6 ký tự)</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" disabled={busy} style={{ width: '100%' }}>
          {busy ? 'Đang đăng ký…' : 'Đăng ký'}
        </button>
      </form>
      <OAuthButtons />
      <p className="hint">
        Đã có tài khoản? <Link href="/login">Đăng nhập</Link>
      </p>
    </div>
  );
}

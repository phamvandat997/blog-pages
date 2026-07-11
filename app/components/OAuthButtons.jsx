'use client';

const PROVIDERS = [
  { name: 'github', label: 'GitHub', icon: 'GH' },
  { name: 'google', label: 'Google', icon: 'G' },
  { name: 'facebook', label: 'Facebook', icon: 'f' },
];

export default function OAuthButtons() {
  return (
    <div className="oauth">
      <div className="oauth-divider"><span>hoặc tiếp tục với</span></div>
      <div className="oauth-buttons">
        {PROVIDERS.map((p) => (
          <a key={p.name} href={`/api/auth/oauth/${p.name}`} className={`oauth-btn ${p.name}`}>
            <span className="oauth-icon">{p.icon}</span>
            {p.label}
          </a>
        ))}
      </div>
    </div>
  );
}

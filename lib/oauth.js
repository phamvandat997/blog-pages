// Cấu hình OAuth cho GitHub / Google / Facebook.
// Client ID & secret được đọc từ biến môi trường:
//   GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET
//   GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET
//   FACEBOOK_CLIENT_ID / FACEBOOK_CLIENT_SECRET

const CONFIGS = {
  github: {
    label: 'GitHub',
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    userUrl: 'https://api.github.com/user',
    scope: 'read:user user:email',
  },
  google: {
    label: 'Google',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
    scope: 'openid email profile',
  },
  facebook: {
    label: 'Facebook',
    authUrl: 'https://www.facebook.com/v19.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v19.0/oauth/access_token',
    userUrl: 'https://graph.facebook.com/me?fields=id,name,email,picture.type(large)',
    scope: 'email public_profile',
  },
};

export const PROVIDER_NAMES = Object.keys(CONFIGS);

export function getProvider(name) {
  const base = CONFIGS[name];
  if (!base) return null;
  const prefix = name.toUpperCase();
  return {
    ...base,
    name,
    clientId: process.env[`${prefix}_CLIENT_ID`],
    clientSecret: process.env[`${prefix}_CLIENT_SECRET`],
  };
}

export function isConfigured(name) {
  const p = getProvider(name);
  return !!(p && p.clientId && p.clientSecret);
}

export function buildAuthUrl(provider, redirectUri, state) {
  const url = new URL(provider.authUrl);
  url.searchParams.set('client_id', provider.clientId);
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('scope', provider.scope);
  url.searchParams.set('state', state);
  url.searchParams.set('response_type', 'code');
  return url.toString();
}

export async function exchangeCode(provider, code, redirectUri) {
  const res = await fetch(provider.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      client_id: provider.clientId,
      client_secret: provider.clientSecret,
      code,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });
  const data = await res.json();
  if (!data.access_token) {
    throw new Error(data.error_description || data.error || 'Không lấy được access token');
  }
  return data.access_token;
}

// Lấy hồ sơ người dùng và chuẩn hoá về { provider, providerId, email, name, avatar }
export async function fetchProfile(provider, accessToken) {
  const res = await fetch(provider.userUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
      'User-Agent': 'dev-blog',
    },
  });
  const p = await res.json();

  if (provider.name === 'github') {
    let email = p.email;
    if (!email) {
      const er = await fetch('https://api.github.com/user/emails', {
        headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'dev-blog' },
      });
      const emails = await er.json();
      if (Array.isArray(emails)) {
        email = (emails.find((e) => e.primary && e.verified) || emails[0])?.email;
      }
    }
    return {
      provider: 'github',
      providerId: String(p.id),
      email,
      name: p.name || p.login,
      avatar: p.avatar_url,
    };
  }

  if (provider.name === 'google') {
    return {
      provider: 'google',
      providerId: String(p.id || p.sub),
      email: p.email,
      name: p.name,
      avatar: p.picture,
    };
  }

  if (provider.name === 'facebook') {
    return {
      provider: 'facebook',
      providerId: String(p.id),
      email: p.email,
      name: p.name,
      avatar: p.picture?.data?.url,
    };
  }

  throw new Error('Nhà cung cấp không hỗ trợ');
}

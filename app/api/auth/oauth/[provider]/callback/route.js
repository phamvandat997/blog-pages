import { NextResponse } from 'next/server';
import { getProvider, exchangeCode, fetchProfile } from '@/lib/oauth';
import { findOrCreateOAuthUser } from '@/lib/db';
import { sessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const name = params.provider;
  const provider = getProvider(name);
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const savedState = req.cookies.get('oauth_state')?.value;

  if (!provider || !provider.clientId) {
    return NextResponse.redirect(new URL('/login?error=provider', req.url));
  }
  if (url.searchParams.get('error')) {
    return NextResponse.redirect(new URL('/login?error=denied', req.url));
  }
  if (!code || !state || state !== savedState) {
    return NextResponse.redirect(new URL('/login?error=state', req.url));
  }

  const origin = process.env.APP_URL || url.origin;
  const redirectUri = `${origin}/api/auth/oauth/${name}/callback`;

  try {
    const accessToken = await exchangeCode(provider, code, redirectUri);
    const profile = await fetchProfile(provider, accessToken);
    if (!profile.providerId) throw new Error('Thiếu thông tin tài khoản');

    const userId = findOrCreateOAuthUser(profile);

    const res = NextResponse.redirect(new URL('/', req.url));
    const c = sessionCookie(userId);
    res.cookies.set(c.name, c.value, c.options);
    res.cookies.set('oauth_state', '', { path: '/', maxAge: 0 });
    return res;
  } catch (err) {
    console.error('OAuth callback error:', err);
    return NextResponse.redirect(new URL('/login?error=oauth', req.url));
  }
}

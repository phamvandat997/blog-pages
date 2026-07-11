import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getProvider, buildAuthUrl } from '@/lib/oauth';

export const dynamic = 'force-dynamic';

export async function GET(req, { params }) {
  const name = params.provider;
  const provider = getProvider(name);

  if (!provider) {
    return NextResponse.redirect(new URL('/login?error=provider', req.url));
  }
  if (!provider.clientId || !provider.clientSecret) {
    return NextResponse.redirect(
      new URL(`/login?error=notconfigured&provider=${name}`, req.url)
    );
  }

  const origin = process.env.APP_URL || new URL(req.url).origin;
  const redirectUri = `${origin}/api/auth/oauth/${name}/callback`;
  const state = crypto.randomBytes(16).toString('hex');

  const res = NextResponse.redirect(buildAuthUrl(provider, redirectUri, state));
  res.cookies.set('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  return res;
}

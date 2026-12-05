import { createRemoteJWKSet, jwtVerify, SignJWT } from 'jose';
import type { Context, Next } from 'hono';

const getJwtSecret = () =>
  new TextEncoder().encode(process.env.JWT_SECRET ?? 'dev-smackpricer-secret-change-me');

const GOOGLE_JWKS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const APPLE_JWKS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

export async function signUserJwt(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getJwtSecret());
}

export async function verifyUserJwt(token: string): Promise<string> {
  const { payload } = await jwtVerify(token, getJwtSecret());
  if (!payload.sub) {
    throw new Error('JWT missing sub claim');
  }
  return payload.sub;
}

export async function verifyGoogleIdToken(idToken: string) {
  const audience = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    ...(audience ? { audience } : {}),
  });
  return {
    providerUserId: String(payload.sub),
    email: typeof payload.email === 'string' ? payload.email : null,
  };
}

export async function verifyAppleIdToken(idToken: string) {
  const audience = process.env.APPLE_BUNDLE_ID;
  const { payload } = await jwtVerify(idToken, APPLE_JWKS, {
    issuer: 'https://appleid.apple.com',
    ...(audience ? { audience } : {}),
  });
  return {
    providerUserId: String(payload.sub),
    email: typeof payload.email === 'string' ? payload.email : null,
  };
}

export type AuthVariables = {
  userId: string;
};

/** Hono middleware requiring a valid Bearer JWT. */
export async function requireAuth(c: Context<{ Variables: AuthVariables }>, next: Next) {
  const authHeader = c.req.header('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return c.json({ error: 'Missing Authorization Bearer JWT' }, 401);
  }

  try {
    const userId = await verifyUserJwt(token);
    c.set('userId', userId);
    await next();
  } catch {
    return c.json({ error: 'Invalid or expired JWT' }, 401);
  }
}

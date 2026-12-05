import { Hono } from 'hono';
import { pool } from '../lib/db.js';
import {
  signUserJwt,
  verifyAppleIdToken,
  verifyGoogleIdToken,
} from '../lib/auth.js';

export const authRoutes = new Hono();

/** POST /api/auth/anonymous: Issue/refresh JWT for anonymous device_id. */
authRoutes.post('/anonymous', async (c) => {
  const { device_id } = await c.req.json<{ device_id?: string }>();
  if (!device_id || typeof device_id !== 'string') {
    return c.json({ error: 'device_id is required' }, 400);
  }

  const { rows } = await pool.query(
    `INSERT INTO public.users (device_id, auth_provider)
     VALUES ($1, 'anonymous')
     ON CONFLICT (device_id) DO UPDATE SET device_id = EXCLUDED.device_id
     RETURNING id, smack_level, smack_persona, accepted_ugc_terms, is_smack_pass, smack_pass_type, hide_sponsored`,
    [device_id],
  );

  const user = rows[0];
  const token = await signUserJwt(user.id);
  return c.json({ token, user });
});

/** POST /api/auth/google: Verify Google Cloud OAuth id_token & issue JWT. */
authRoutes.post('/google', async (c) => {
  const { id_token } = await c.req.json<{ id_token?: string }>();
  if (!id_token) return c.json({ error: 'id_token is required' }, 400);

  const { providerUserId, email } = await verifyGoogleIdToken(id_token);
  const { rows } = await pool.query(
    `INSERT INTO public.users (auth_provider, provider_user_id, email)
     VALUES ('google', $1, $2)
     ON CONFLICT (auth_provider, provider_user_id) WHERE provider_user_id IS NOT NULL
     DO UPDATE SET email = COALESCE(EXCLUDED.email, public.users.email)
     RETURNING id, smack_level, smack_persona, accepted_ugc_terms, is_smack_pass, smack_pass_type, hide_sponsored`,
    [providerUserId, email],
  );

  const user = rows[0];
  const token = await signUserJwt(user.id);
  return c.json({ token, user });
});

/** POST /api/auth/apple: Verify Apple Sign-In id_token & issue JWT. */
authRoutes.post('/apple', async (c) => {
  const { id_token } = await c.req.json<{ id_token?: string }>();
  if (!id_token) return c.json({ error: 'id_token is required' }, 400);

  const { providerUserId, email } = await verifyAppleIdToken(id_token);
  const { rows } = await pool.query(
    `INSERT INTO public.users (auth_provider, provider_user_id, email)
     VALUES ('apple', $1, $2)
     ON CONFLICT (auth_provider, provider_user_id) WHERE provider_user_id IS NOT NULL
     DO UPDATE SET email = COALESCE(EXCLUDED.email, public.users.email)
     RETURNING id, smack_level, smack_persona, accepted_ugc_terms, is_smack_pass, smack_pass_type, hide_sponsored`,
    [providerUserId, email],
  );

  const user = rows[0];
  const token = await signUserJwt(user.id);
  return c.json({ token, user });
});

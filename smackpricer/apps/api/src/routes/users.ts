import { Hono } from 'hono';
import { pool } from '../lib/db.js';
import { requireAuth, type AuthVariables } from '../lib/auth.js';

export const userRoutes = new Hono<{ Variables: AuthVariables }>();
userRoutes.use('*', requireAuth);

userRoutes.get('/me', async (c) => {
  const userId = c.get('userId');
  const { rows } = await pool.query(
    `SELECT id, smack_level, smack_persona, accepted_ugc_terms, is_smack_pass, smack_pass_type, hide_sponsored
     FROM public.users WHERE id = $1`,
    [userId],
  );
  if (!rows[0]) return c.json({ error: 'User not found' }, 404);
  return c.json({ user: rows[0] });
});

userRoutes.patch('/me', async (c) => {
  const userId = c.get('userId');
  const body = await c.req.json<Record<string, unknown>>();

  const allowed = [
    'smack_level',
    'smack_persona',
    'accepted_ugc_terms',
    'is_smack_pass',
    'smack_pass_type',
    'hide_sponsored',
    'push_token',
  ] as const;

  const sets: string[] = [];
  const values: unknown[] = [];

  for (const field of allowed) {
    if (body[field] !== undefined) {
      values.push(body[field]);
      sets.push(`${field} = $${values.length}`);
    }
  }

  if (sets.length === 0) {
    return c.json({ error: 'No valid fields provided' }, 400);
  }

  values.push(userId);
  const { rows } = await pool.query(
    `UPDATE public.users SET ${sets.join(', ')} WHERE id = $${values.length}
     RETURNING id, smack_level, smack_persona, accepted_ugc_terms, is_smack_pass, smack_pass_type, hide_sponsored`,
    values,
  );

  return c.json({ user: rows[0] });
});

import { Hono } from 'hono';
import { pool } from '../lib/db.js';
import { requireAuth, type AuthVariables } from '../lib/auth.js';
import { checkRateLimit, enforceClapBackReply } from '../lib/rateLimit.js';
import { generateClapBackCloser, type SmackLevel } from '../lib/gemini.js';

export const clapbackRoutes = new Hono<{ Variables: AuthVariables }>();
clapbackRoutes.use('*', requireAuth);

/** POST /api/clapback (<15 word mic-drop closer, 1-turn free / 3-turn Smack Pass). */
clapbackRoutes.post('/', async (c) => {
  const userId = c.get('userId');
  const rl = await checkRateLimit(userId, 'clapback');
  if (!rl.allowed) {
    return c.json({ error: 'Rate limit exceeded (25 Clap Backs/hr)' }, 429);
  }

  const {
    query = '',
    top_price = null,
    opening_smack = '',
    user_reply,
    turn_number = 1,
    smack_level = 'Spicy',
    persona = 'Default',
  } = await c.req.json<{
    query?: string;
    top_price?: string | null;
    opening_smack?: string;
    user_reply?: unknown;
    turn_number?: number;
    smack_level?: SmackLevel;
    persona?: string;
  }>();

  let safeReply: string;
  try {
    safeReply = enforceClapBackReply(user_reply);
  } catch (err) {
    return c.json({ error: err instanceof Error ? err.message : 'Invalid reply' }, 400);
  }

  const { rows } = await pool.query(
    `SELECT is_smack_pass, smack_persona FROM public.users WHERE id = $1`,
    [userId],
  );
  const userRow = rows[0];
  const isSmackPass = Boolean(userRow?.is_smack_pass);
  const activePersona = isSmackPass ? (userRow?.smack_persona ?? persona) : 'Default';
  const maxTurns = isSmackPass ? 3 : 1;

  if (turn_number > maxTurns) {
    return c.json(
      {
        error: 'Clap Back turn limit reached',
        max_turns: maxTurns,
        requires_smack_pass: !isSmackPass,
      },
      403,
    );
  }

  const closer = await generateClapBackCloser({
    smackLevel: smack_level,
    persona: activePersona,
    query,
    topPrice: top_price,
    openingSmack: opening_smack,
    userReply: safeReply,
  });

  return c.json({
    closer,
    turns_remaining: Math.max(0, maxTurns - turn_number),
  });
});

import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth.js';
import { userRoutes } from './routes/users.js';
import { searchRoutes } from './routes/search.js';
import { dealRoutes } from './routes/deals.js';
import { clapbackRoutes } from './routes/clapback.js';

const app = new Hono();

app.use('*', cors());

app.get('/health', (c) => c.json({ ok: true, service: 'smackpricer-api' }));

app.route('/api/auth', authRoutes);
app.route('/api/users', userRoutes);
app.route('/api/search', searchRoutes);
app.route('/api/deals', dealRoutes);
app.route('/api/clapback', clapbackRoutes);

const port = Number(process.env.PORT ?? 3000);
console.log(`SmackPricer API listening on port ${port}`);
serve({ fetch: app.fetch, port });

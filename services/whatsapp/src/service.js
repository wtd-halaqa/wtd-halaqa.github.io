import { hook } from './hook.js';
import { Oops, readText } from './oops.js';
import { readSite } from './site.js';
import { readSession } from './plan.js';
import { change, drop, hold, linked, settings, sync, tidy, view } from './jobs.js';
import { go } from './send.js';

const LEVEL = { viewer: 1, editor: 2, admin: 3 };
const ID = /^[\w-]{1,40}$/, KEY = /^[\w-]{1,40}@[0-6]$/;

const session = b => typeof b.w === 'string' && ID.test(b.w) && typeof b.k === 'string' && KEY.test(b.k) && (b.s === undefined || (typeof b.s === 'string' && ID.test(b.s)));
const setting = b => (b.on === undefined || typeof b.on === 'boolean') && [undefined, 'tap', 'auto'].includes(b.mode) && [undefined, true].includes(b.resume) && (b.on !== undefined || !!b.mode || !!b.resume);

const ROUTES = {
  '/state': { need: 'viewer', ok: b => !Object.keys(b).length || session(b), run: ({ env, conf, now, sess, body }) => conf.on && body.k ? (sess ? tidy(env, sess, now) : drop(env, body, now)) : undefined },
  '/sync': { need: 'editor', ok: session, run: ({ env, conf, now, sess, body }) => conf.on && (sess ? sync(env, sess, conf, now) : drop(env, body, now)) },
  '/hold': { need: 'editor', ok: session, run: ({ env, now, sess, body }) => sess && hold(env, sess, now, body.s) },
  '/go': { need: 'editor', ok: session, run: ({ env, conf, now, sess, body }) => go(env, sess, conf, now, body.s) },
  '/set': {
    need: 'admin', ok: setting,
    async run({ env, body, now }) {
      if (body.on && !linked(env)) throw new Oops(409, 'link');
      await change(env, body, now);
    },
  },
};

async function readBody(req) {
  try { return JSON.parse(await readText(req, 2e3)); } catch { return null; }
}

async function api(req, env, path, now) {
  const route = req.method === 'POST' && Object.hasOwn(ROUTES, path) && ROUTES[path];
  if (!route) throw new Oops(404, 'none');
  if (!(await env.RL.limit({ key: req.headers.get('cf-connecting-ip') || 'x' })).success) throw new Oops(429, 'busy');
  const body = await readBody(req);
  if (!body || typeof body !== 'object' || !route.ok(body)) throw new Oops(400, 'bad');
  const { role, docs } = await readSite(env, req.headers.get('authorization'), body.k ? ['app/config', 'app/students', 'app/wa', 'weeks/' + body.w] : []);
  if (LEVEL[role] < LEVEL[route.need]) throw new Oops(403, 'role');
  const sess = body.k && readSession({ config: docs['app/config'], students: docs['app/students'], wa: docs['app/wa'], week: docs['weeks/' + body.w] }, body.w, body.k);
  const add = await route.run({ env, body, now, sess, conf: await settings(env) });
  return { ...(await view(env, await settings(env), now, sess)), ...(add && { add }) };
}

export async function handle(req, env, now) {
  const url = new URL(req.url), origin = req.headers.get('origin'), headers = { 'cache-control': 'no-store', vary: 'origin' };
  if (origin && env.ORIGINS.split(' ').includes(origin)) Object.assign(headers, { 'access-control-allow-origin': origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const secret = url.pathname.startsWith('/w/');
  try {
    return secret ? await hook(req, env, url, now) : Response.json(await api(req, env, url.pathname, now), { headers });
  } catch (e) {
    if (e instanceof Oops) return Response.json({ e: e.message }, { status: e.code, headers });
    // اسم العطل فقط: لا بيانات، ولا العنوان السري
    console.error(JSON.stringify({ ev: 'error', at: secret ? '/w' : url.pathname, name: e.name }));
    return Response.json({ e: 'x' }, { status: 500, headers });
  }
}

export { tick } from './send.js';

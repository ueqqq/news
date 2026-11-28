/**
 * Pinar Press — minimal shared backend
 * Stores posts + staff in a local JSON file so everyone on the same
 * server sees the same news (not stuck in one browser's localStorage).
 *
 * Usage:
 *   cd backend
 *   npm install
 *   npm start
 *
 * Then open http://localhost:8787
 * Point the site at this API (see SETUP.md).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const PORT = process.env.PORT || 8787;
const DATA = path.join(__dirname, 'data.json');
const PUBLIC = path.join(__dirname, '..', 'public');
const CODE = process.env.NEWSROOM_CODE || '2011';

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA, 'utf8'));
  } catch {
    return { posts: [], staff: [], cfg: { invite: '', site: '', hook: '' } };
  }
}

function save(db) {
  fs.writeFileSync(DATA, JSON.stringify(db, null, 2));
}

function json(res, code, body) {
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, X-Newsroom-Code',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS'
  });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString() || '{}';
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function isStaff(req) {
  return (req.headers['x-newsroom-code'] || '') === CODE;
}

function contentType(file) {
  if (file.endsWith('.html')) return 'text/html; charset=utf-8';
  if (file.endsWith('.js')) return 'application/javascript';
  if (file.endsWith('.css')) return 'text/css';
  if (file.endsWith('.png')) return 'image/png';
  if (file.endsWith('.jpg') || file.endsWith('.jpeg')) return 'image/jpeg';
  if (file.endsWith('.webp')) return 'image/webp';
  if (file.endsWith('.svg')) return 'image/svg+xml';
  if (file.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return json(res, 204, {});
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  // ——— API ———
  if (p === '/api/health') {
    return json(res, 200, { ok: true, service: 'pinar-press' });
  }

  if (p === '/api/posts' && req.method === 'GET') {
    const db = load();
    const staff = isStaff(req);
    const posts = db.posts
      .filter(x => staff || !x.draft)
      .sort((a, b) => b.t - a.t);
    return json(res, 200, { posts, staff: db.staff, cfg: { invite: db.cfg.invite || '', site: db.cfg.site || '' } });
  }

  if (p === '/api/posts' && req.method === 'POST') {
    if (!isStaff(req)) return json(res, 401, { error: 'Newsroom code required' });
    try {
      const body = await readBody(req);
      if (!body.title || !String(body.title).trim()) {
        return json(res, 400, { error: 'Title required' });
      }
      const db = load();
      const post = {
        id: Date.now(),
        t: Date.now(),
        title: String(body.title).trim(),
        deck: body.deck || '',
        sec: body.sec || 'Province',
        author: body.author || 'Newsroom',
        cap: body.cap || '',
        body: body.body || '',
        br: !!body.br,
        draft: !!body.draft,
        img: body.img || null
      };
      db.posts.push(post);
      save(db);
      return json(res, 201, post);
    } catch (e) {
      return json(res, 400, { error: 'Bad JSON' });
    }
  }

  if (p.startsWith('/api/posts/') && req.method === 'PUT') {
    if (!isStaff(req)) return json(res, 401, { error: 'Newsroom code required' });
    const id = +p.split('/').pop();
    try {
      const body = await readBody(req);
      const db = load();
      const i = db.posts.findIndex(x => x.id === id);
      if (i < 0) return json(res, 404, { error: 'Not found' });
      db.posts[i] = { ...db.posts[i], ...body, id };
      save(db);
      return json(res, 200, db.posts[i]);
    } catch (e) {
      return json(res, 400, { error: 'Bad JSON' });
    }
  }

  if (p.startsWith('/api/posts/') && req.method === 'DELETE') {
    if (!isStaff(req)) return json(res, 401, { error: 'Newsroom code required' });
    const id = +p.split('/').pop();
    const db = load();
    db.posts = db.posts.filter(x => x.id !== id);
    save(db);
    return json(res, 200, { ok: true });
  }

  if (p === '/api/staff' && req.method === 'GET') {
    return json(res, 200, load().staff);
  }

  if (p === '/api/staff' && req.method === 'POST') {
    if (!isStaff(req)) return json(res, 401, { error: 'Newsroom code required' });
    try {
      const body = await readBody(req);
      if (!body.name || !String(body.name).trim()) {
        return json(res, 400, { error: 'Name required' });
      }
      const db = load();
      const member = {
        id: Date.now(),
        name: String(body.name).trim(),
        role: body.role || 'Reporter',
        bio: body.bio || '',
        photo: body.photo || null
      };
      db.staff.push(member);
      save(db);
      return json(res, 201, member);
    } catch (e) {
      return json(res, 400, { error: 'Bad JSON' });
    }
  }

  if (p === '/api/cfg' && req.method === 'GET') {
    const c = load().cfg;
    return json(res, 200, { invite: c.invite || '', site: c.site || '' });
  }

  if (p === '/api/cfg' && req.method === 'PUT') {
    if (!isStaff(req)) return json(res, 401, { error: 'Newsroom code required' });
    try {
      const body = await readBody(req);
      const db = load();
      db.cfg = {
        invite: body.invite || '',
        site: body.site || '',
        hook: body.hook !== undefined ? body.hook : (db.cfg.hook || '')
      };
      save(db);
      return json(res, 200, { invite: db.cfg.invite, site: db.cfg.site });
    } catch (e) {
      return json(res, 400, { error: 'Bad JSON' });
    }
  }

  // ——— Static files from /public ———
  let filePath = path.join(PUBLIC, p === '/' ? 'index.html' : p);
  if (!filePath.startsWith(PUBLIC)) {
    return json(res, 403, { error: 'Forbidden' });
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA-ish fallback
    filePath = path.join(PUBLIC, 'index.html');
  }
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end('Not found — put index.html and Images.png in /public');
  }
  res.writeHead(200, { 'Content-Type': contentType(filePath) });
  fs.createReadStream(filePath).pipe(res);
});

if (!fs.existsSync(DATA)) {
  save({ posts: [], staff: [], cfg: { invite: '', site: '', hook: '' } });
}

server.listen(PORT, () => {
  console.log('');
  console.log('  Pinar Press backend');
  console.log('  -------------------');
  console.log('  Site:  http://localhost:' + PORT);
  console.log('  API:   http://localhost:' + PORT + '/api/posts');
  console.log('  Code:  ' + CODE + '  (header X-Newsroom-Code)');
  console.log('');
});

// Campus Marketplace server: Node built-in modules only, no npm install needed.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const DATA = path.join(__dirname, 'data'), PUB = path.join(__dirname, 'public');
const SECRET = process.env.SECRET || 'change-this-secret-in-render-env';

const read = n => {
  try { const r = JSON.parse(fs.readFileSync(path.join(DATA, n), 'utf8')); return Array.isArray(r) ? r : (r.listings || []); }
  catch (e) { return []; }
};
const write = (n, d) => { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, n), JSON.stringify(d, null, 2)); };
const send = (res, c, o) => { res.writeHead(c, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };

const hash = (pw, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
const check = (pw, h) => { try { return crypto.timingSafeEqual(Buffer.from(hash(pw, h.split(':')[0])), Buffer.from(h)); } catch (e) { return false; } };
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('hex');
const token = id => { const b = Buffer.from(JSON.stringify({ id, exp: Date.now() + 30 * 864e5 })).toString('base64url'); return b + '.' + sign(b); };
const who = req => {
  const [b, s] = (req.headers.authorization || '').replace('Bearer ', '').split('.');
  if (!b || !s || sign(b) !== s) return null;
  try { const p = JSON.parse(Buffer.from(b, 'base64url')); return p.exp > Date.now() ? read('users.json').find(u => u.id === p.id) || null : null; }
  catch (e) { return null; }
};
const pub = u => ({ id: u.id, name: u.name, email: u.email, phone: u.phone });
const body = req => new Promise((ok, no) => {
  let d = '', n = 0;
  req.on('data', c => { n += c.length; if (n > 3e6) { no(new Error('big')); req.destroy(); } else d += c; });
  req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { ok({}); } });
});
const view = (l, u) => {
  const { pin, pinHash, ownerId, requests, ...r } = l;
  r.seller = l.sellerName || l.name || l.seller || 'Student';
  r.contact = u ? (l.contact || l.email || l.phone || '') : '';
  r.mine = !!u && ownerId === u.id;
  if (r.mine) r.requests = requests || [];
  return r;
};

http.createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname, m = req.method;
  if (p.startsWith('/api/')) {
    try {
      const u = who(req);
      if (p === '/api/register' && m === 'POST') {
        const b = await body(req), email = String(b.email || '').trim().toLowerCase();
        if (!b.name || !/^\S+@\S+\.\S+$/.test(email) || String(b.password || '').length < 6) return send(res, 400, { error: 'Enter name, valid email and a password of 6+ characters.' });
        const users = read('users.json');
        if (users.find(x => x.email === email)) return send(res, 400, { error: 'This email is already registered. Please login.' });
        const nu = { id: crypto.randomUUID(), name: String(b.name).trim().slice(0, 60), email, phone: String(b.phone || '').trim().slice(0, 20), pw: hash(b.password) };
        users.push(nu); write('users.json', users);
        return send(res, 200, { token: token(nu.id), user: pub(nu) });
      }
      if (p === '/api/login' && m === 'POST') {
        const b = await body(req), x = read('users.json').find(z => z.email === String(b.email || '').trim().toLowerCase());
        if (!x || !check(String(b.password || ''), x.pw)) return send(res, 400, { error: 'Wrong email or password.' });
        return send(res, 200, { token: token(x.id), user: pub(x) });
      }
      if (p === '/api/me') return u ? send(res, 200, { user: pub(u) }) : send(res, 401, { error: 'Please login.' });
      if (p === '/api/listings' && m === 'GET') return send(res, 200, read('listings.json').map(l => view(l, u)));
      if (p === '/api/listings' && m === 'POST') {
        if (!u) return send(res, 401, { error: 'Please login to sell.' });
        const b = await body(req), price = Number(b.price);
        if (!b.title || String(b.title).length > 100 || !(price >= 0)) return send(res, 400, { error: 'Enter a title and a valid price.' });
        const img = String(b.image || '');
        const l = {
          id: crypto.randomUUID(), ownerId: u.id, sellerName: u.name, contact: String(b.contact || u.phone || u.email).slice(0, 60),
          title: String(b.title).trim(), category: String(b.category || 'Other').slice(0, 30), condition: String(b.condition || '').slice(0, 20),
          price, description: String(b.description || '').slice(0, 500),
          image: img.startsWith('data:image/') && img.length < 1.5e6 ? img : '', sold: false, createdAt: new Date().toISOString(), requests: []
        };
        const all = read('listings.json'); all.unshift(l); write('listings.json', all);
        return send(res, 200, view(l, u));
      }
      const r = p.match(/^\/api\/listings\/([^/]+)(?:\/(sold|buy))?$/);
      if (r) {
        if (!u) return send(res, 401, { error: 'Please login first.' });
        const all = read('listings.json'), i = all.findIndex(l => String(l.id) === r[1]);
        if (i < 0) return send(res, 404, { error: 'Listing not found.' });
        const l = all[i], own = l.ownerId === u.id;
        if (r[2] === 'buy' && m === 'POST') {
          if (own || l.sold) return send(res, 400, { error: 'You cannot buy this item.' });
          l.requests = l.requests || [];
          if (!l.requests.find(q => q.userId === u.id)) l.requests.push({ userId: u.id, name: u.name, contact: u.phone || u.email, at: new Date().toISOString() });
          write('listings.json', all); return send(res, 200, { ok: true });
        }
        if (!own) return send(res, 403, { error: 'Only the seller can do this.' });
        if (r[2] === 'sold' && m === 'POST') { l.sold = !l.sold; write('listings.json', all); return send(res, 200, { ok: true }); }
        if (!r[2] && m === 'DELETE') { all.splice(i, 1); write('listings.json', all); return send(res, 200, { ok: true }); }
      }
      return send(res, 404, { error: 'Not found' });
    } catch (e) { return send(res, 500, { error: 'Server error. Try again.' }); }
  }
  let f = path.join(PUB, p === '/' ? 'index.html' : p);
  if (!f.startsWith(PUB) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(PUB, 'index.html');
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
  res.writeHead(200, { 'Content-Type': (types[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('Campus Marketplace running on port ' + PORT));

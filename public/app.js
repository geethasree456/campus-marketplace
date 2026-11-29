var T = localStorage.getItem('cm_t'), U = null, ALL = [], MINE = false, IMG = '';
var CATS = ['Books', 'Electronics', 'Cycles', 'Hostel', 'Lab equipment', 'Fashion', 'Other'];
var ICON = { Books: '📚', Electronics: '💻', Cycles: '🚲', Hostel: '🛏️', 'Lab equipment': '🥼', Fashion: '👕', Other: '🎁' };
var $ = function (s) { return document.querySelector(s); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

function api(path, method, data) {
  var h = { 'Content-Type': 'application/json' };
  if (T) h.Authorization = 'Bearer ' + T;
  return fetch('/api' + path, { method: method || 'GET', headers: h, body: data ? JSON.stringify(data) : undefined })
    .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Something went wrong'); return j; }); });
}
function modal(html) { $('#modal').innerHTML = '<div class="box" role="dialog" aria-modal="true"><button class="x" onclick="closeModal()" aria-label="Close">×</button>' + html + '</div>'; $('#modal').classList.add('on'); }
function closeModal() { $('#modal').classList.remove('on'); }
$('#modal').onclick = function (e) { if (e.target === this) closeModal(); };
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

/* ---------- auth ---------- */
function renderAuth() {
  $('#auth').innerHTML = U
    ? '<a href="#market" onclick="showMine(true)">My listings</a><span class="hi">Hi, ' + esc(U.name.split(' ')[0]) + '</span><button class="btn alt sm" onclick="logout()">Logout</button>'
    : '<button class="btn alt sm" onclick="authBox(\'login\')">Login</button><button class="btn main sm" onclick="authBox(\'register\')">Register</button>';
}
function authBox(mode) {
  var reg = mode === 'register';
  modal('<h2>' + (reg ? 'Create your account' : 'Welcome back') + '</h2><form onsubmit="return doAuth(event,\'' + mode + '\')">' +
    (reg ? '<label>Full name<input name="name" required autocomplete="name"></label><label>Phone / WhatsApp (optional)<input name="phone" type="tel" autocomplete="tel"></label>' : '') +
    '<label>Email<input name="email" type="email" required autocomplete="email"></label>' +
    '<label>Password<input name="password" type="password" minlength="6" required autocomplete="' + (reg ? 'new-password' : 'current-password') + '"></label>' +
    '<p class="err" id="err" role="alert"></p><button class="btn main">' + (reg ? 'Register' : 'Login') + '</button></form>' +
    '<p class="sw">' + (reg ? 'Already registered? <a href="#" onclick="authBox(\'login\');return false">Login</a>' : 'New here? <a href="#" onclick="authBox(\'register\');return false">Create an account</a>') + '</p>');
}
function doAuth(e, mode) {
  e.preventDefault();
  var d = {}; new FormData(e.target).forEach(function (v, k) { d[k] = v; });
  api('/' + mode, 'POST', d).then(function (r) {
    T = r.token; localStorage.setItem('cm_t', T); U = r.user; closeModal(); renderAuth(); load();
  }).catch(function (x) { $('#err').textContent = x.message; });
  return false;
}
function logout() { T = null; U = null; MINE = false; localStorage.removeItem('cm_t'); renderAuth(); load(); }
function showMine(on) { if (!U) return authBox('login'); MINE = on; render(); }

/* ---------- listings ---------- */
function load() { api('/listings').then(function (r) { ALL = r; buildCats(); render(); }).catch(function () { $('#grid').innerHTML = '<p class="empty">Could not load listings. Please refresh.</p>'; }); }
function buildCats() {
  var set = CATS.slice();
  ALL.forEach(function (l) { if (l.category && set.indexOf(l.category) < 0) set.push(l.category); });
  var cur = $('#cat').value;
  $('#cat').innerHTML = '<option value="">All categories</option>' + set.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('');
  $('#cat').value = cur;
  $('#cats').innerHTML = set.slice(0, 8).map(function (c) { return '<button class="cat" data-c="' + esc(c) + '"><span class="em">' + (ICON[c] || '🎁') + '</span><b>' + esc(c) + '</b></button>'; }).join('');
}
function render() {
  var q = $('#q').value.trim().toLowerCase(), c = $('#cat').value, s = $('#sort').value, mx = parseFloat($('#max').value), hide = $('#hide').checked;
  var L = ALL.filter(function (l) {
    return (!MINE || l.mine) && (!c || l.category === c) && (!hide || !l.sold) && (isNaN(mx) || Number(l.price) <= mx) &&
      (!q || (l.title + ' ' + l.description + ' ' + l.category).toLowerCase().indexOf(q) > -1);
  });
  L.sort(function (a, b) { return s === 'lo' ? a.price - b.price : s === 'hi' ? b.price - a.price : String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
  $('#banner').innerHTML = MINE ? '<div class="bn">Showing your listings. <a href="#market" onclick="showMine(false);return false">Show all</a></div>' : '';
  $('#count').textContent = L.length + (L.length === 1 ? ' listing' : ' listings');
  $('#grid').innerHTML = L.length ? L.map(card).join('') : '<p class="empty">No items found. Try another search or category.</p>';
}
function card(l) {
  var img = l.image ? '<img src="' + esc(l.image) + '" alt="' + esc(l.title) + '" loading="lazy">' : '<span aria-hidden="true">' + (ICON[l.category] || '🎁') + '</span>';
  var id = ' data-id="' + esc(l.id) + '"', a;
  if (l.mine) {
    a = '<button class="btn sm" data-a="sold"' + id + '>' + (l.sold ? 'Mark available' : 'Mark sold') + '</button><button class="btn sm danger" data-a="del"' + id + '>Delete</button>';
  } else if (l.sold) { a = ''; }
  else { a = '<button class="btn sm main" data-a="buy"' + id + '>Buy</button><button class="btn sm" data-a="contact"' + id + '>Contact seller</button>'; }
  var reqs = l.mine && l.requests && l.requests.length ? '<div class="req"><b>Buy requests:</b><br>' + l.requests.map(function (r) { return esc(r.name) + ' · ' + esc(r.contact); }).join('<br>') + '</div>' : '';
  return '<article class="card' + (l.sold ? ' sold' : '') + '"><div class="pic">' + img + (l.sold ? '<b class="ribbon">SOLD</b>' : '') + '</div><div class="bd"><h3>' + esc(l.title) +
    '</h3><div class="price">₹' + Number(l.price).toLocaleString('en-IN') + '</div><div class="tags"><span>' + esc(l.category) + '</span>' + (l.condition ? '<span>' + esc(l.condition) + '</span>' : '') +
    '</div><p class="desc">' + esc(l.description) + '</p><div class="by">Sold by ' + esc(l.seller) + '</div>' + reqs + '<div class="acts">' + a + '</div></div></article>';
}
function find(id) { return ALL.filter(function (l) { return String(l.id) === id; })[0]; }

$('#grid').addEventListener('click', function (e) {
  var b = e.target.closest('[data-a]'); if (!b) return;
  var id = b.dataset.id, l = find(id), act = b.dataset.a;
  if (act === 'sold') api('/listings/' + id + '/sold', 'POST').then(load).catch(function (x) { alert(x.message); });
  else if (act === 'del') { if (confirm('Delete this listing?')) api('/listings/' + id, 'DELETE').then(load).catch(function (x) { alert(x.message); }); }
  else if (!U) authBox('login');
  else if (act === 'contact') contactBox(l);
  else if (act === 'buy') modal('<h2>Buy “' + esc(l.title) + '”</h2><p>₹' + Number(l.price).toLocaleString('en-IN') + ' · Sold by ' + esc(l.seller) + '</p><p class="sw">We will send your name and contact to the seller. Meet on campus and pay when you receive the item.</p><div class="clinks"><button class="btn main" onclick="doBuy(\'' + esc(id) + '\')">Send buy request</button></div>');
});
function contactLinks(l) {
  var c = l.contact || '', msg = encodeURIComponent('Hi, I am interested in your "' + l.title + '" on CampusMart.');
  if (!c) return '<p>The seller has not shared contact details.</p>';
  var d = c.replace(/\D/g, '');
  return '<div class="clinks">' + (c.indexOf('@') > -1 ? '<a class="btn main" href="mailto:' + esc(c) + '?subject=' + encodeURIComponent(l.title) + '&body=' + msg + '">Email seller</a>'
    : '<a class="btn main" href="tel:' + esc(d) + '">Call ' + esc(c) + '</a><a class="btn" href="https://wa.me/' + (d.length === 10 ? '91' + d : d) + '?text=' + msg + '" target="_blank" rel="noopener">WhatsApp</a>') + '</div>';
}
function contactBox(l) { modal('<h2>Contact seller</h2><p><b>' + esc(l.seller) + '</b> · ' + esc(l.title) + '</p><p class="sw">Meet in a public place on campus and check the item before paying.</p>' + contactLinks(l)); }
function doBuy(id) {
  api('/listings/' + id + '/buy', 'POST').then(function () {
    var l = find(id); modal('<h2>Request sent!</h2><p>' + esc(l.seller) + ' can now see your details. You can also contact them directly:</p>' + contactLinks(l));
  }).catch(function (x) { alert(x.message); });
}

/* ---------- sell ---------- */
function sellBox() {
  if (!U) return authBox('register');
  IMG = '';
  modal('<h2>Sell an item</h2><form onsubmit="return doSell(event)"><label>Title<input name="title" required maxlength="100"></label>' +
    '<label>Category<select name="category">' + CATS.map(function (c) { return '<option>' + c + '</option>'; }).join('') + '</select></label>' +
    '<label>Condition<select name="condition"><option>New</option><option>Like new</option><option selected>Good</option><option>Fair</option></select></label>' +
    '<label>Price (₹)<input name="price" type="number" min="0" required inputmode="numeric"></label>' +
    '<label>Description<textarea name="description" rows="3" maxlength="500"></textarea></label>' +
    '<label>Contact (phone or email)<input name="contact" value="' + esc(U.phone || U.email) + '"></label>' +
    '<label>Photo<input type="file" accept="image/*" onchange="pickImg(this)"><img id="prev" class="prev" alt="" hidden></label>' +
    '<p class="err" id="err" role="alert"></p><button class="btn main">Publish listing</button></form>');
}
function pickImg(inp) {
  var f = inp.files[0]; if (!f) return;
  var r = new FileReader();
  r.onload = function () {
    var i = new Image();
    i.onload = function () {
      var s = Math.min(1, 800 / Math.max(i.width, i.height)), c = document.createElement('canvas');
      c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      IMG = c.toDataURL('image/jpeg', 0.7); $('#prev').src = IMG; $('#prev').hidden = false;
    };
    i.src = r.result;
  };
  r.readAsDataURL(f);
}
function doSell(e) {
  e.preventDefault();
  var d = {}; new FormData(e.target).forEach(function (v, k) { d[k] = v; }); d.image = IMG;
  api('/listings', 'POST', d).then(function () { closeModal(); MINE = true; load(); location.hash = 'market'; })
    .catch(function (x) { $('#err').textContent = x.message; });
  return false;
}

/* ---------- wiring ---------- */
['q', 'cat', 'sort', 'max', 'hide'].forEach(function (id) { $('#' + id).addEventListener('input', render); });
$('#cats').addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) { $('#cat').value = b.dataset.c; MINE = false; render(); location.hash = 'market'; } });
$('#hs').addEventListener('submit', function (e) { e.preventDefault(); $('#q').value = $('#hq').value; MINE = false; render(); location.hash = 'market'; });
$('#sellBtn').onclick = sellBox; $('#sellTop').onclick = sellBox;

(T ? api('/me').then(function (r) { U = r.user; }).catch(function () { T = null; localStorage.removeItem('cm_t'); }) : Promise.resolve())
  .then(function () { renderAuth(); load(); });

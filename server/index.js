// My India Trips server: JSON API, admin API, app updates and the web build. One dependency: sharp, for resizing photos.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const store = require('./store');
const updates = require('./updates');
const agents = require('./agents');

const WEB = process.env.WEB_DIR || path.join(__dirname, '..', 'dist');
// The old WordPress site on the same Hostinger account. Hostinger sets HOME to the website's own folder, so use the account's home.
const WP_SITE = path.join(store.HOME, 'domains', 'myindiatrips.com', 'public_html');
// A full copy of its files, made once before myindiatrips.com moved to this app (its database stays untouched in MySQL).
const WP_BACKUP = path.join(store.HOME, 'wordpress-backup', 'public_html');
// Where old-site photos are looked up, in order.
const WP_UPLOADS = [process.env.WP_UPLOADS_DIR, path.join(WP_BACKUP, 'wp-content', 'uploads'), path.join(WP_SITE, 'wp-content', 'uploads'),
  path.join(store.DATA_DIR, 'wp-cache')].filter(Boolean);
const RELEASES = process.env.APP_RELEASE_DIR || path.join(__dirname, '..', 'app-release');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.avif': 'image/avif', '.gif': 'image/gif', '.ico': 'image/x-icon', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.txt': 'text/plain', '.xml': 'application/xml', '.map': 'application/json' };
// Utility pages (a form and a status lookup) with no content of their own: kept out of search results and the sitemap.
const NOINDEX = ['/enquire', '/track'];
const STATUSES = ['new', 'contacted', 'confirmed', 'closed'];
// Policy pages: URL -> [settings.policies key, page title]. The text is edited in the admin.
const POLICIES = { '/privacy-policy': ['privacy', 'Privacy Policy'], '/terms-and-conditions': ['terms', 'Terms & Conditions'],
  '/cancellation-refund-policy': ['refund', 'Cancellation & Refund Policy'] };
// Old WordPress addresses that search engines and old links still use.
const OLD_PAGES = { '/terms-of-service': '/terms-and-conditions', '/cancellation': '/cancellation-refund-policy', '/refund-policy': '/cancellation-refund-policy',
  '/return-policy': '/cancellation-refund-policy', '/about': '/contact', '/faq': '/contact', '/hotels': '/tours', '/chaardham-yatra': '/tours?category=pilgrimage',
  '/top-search-layout-tour': '/tours', '/himachal-pradesh-manali': '/tours?category=himachal' };
// Sections of the old WordPress site (Traveler theme) that have no page on this site: answered with 410 Gone so Google drops them.
const GONE = /^\/(st_location|st_activity|st_rental|st_hotel|st_cars|author|category|tag|page|feed|comments|activity-search-[a-z]+|tour-search-[a-z]+|hotel-search-[a-z]+|memberpackage|footer-page-new|become-local-expert(-\d+)?|wp-admin|wp-login\.php)(\/|$)/;
// Security headers on every response (what an .htaccess would add on Apache).
const SECURITY = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()' };

// ---------- helpers ----------
// Text (pages, scripts, JSON, fonts) goes out Brotli- or gzip-compressed; static files are compressed once and kept in memory.
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|xml)|image\/svg|font\/ttf)/;
const packed = new Map(); // ponytail: unbounded, but only holds the files of one web build (a few MB)
function send(res, status, body, headers = {}, req = res.req) {
  if (!Buffer.isBuffer(body) && typeof body !== 'string') { body = JSON.stringify(body); headers = { 'Content-Type': 'application/json', ...headers }; }
  const type = headers['Content-Type'] || '';
  const accept = String(req?.headers['accept-encoding'] || '');
  const enc = body.length > 1024 && COMPRESSIBLE.test(type) ? (/\bbr\b/.test(accept) ? 'br' : /\bgzip\b/.test(accept) ? 'gzip' : null) : null;
  if (enc) {
    const key = headers.cacheKey && enc + headers.cacheKey;
    let out = key && packed.get(key);
    if (!out) {
      out = enc === 'br' ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: key && body.length < 2e6 ? 11 : 5 } }) : zlib.gzipSync(body);
      if (key) packed.set(key, out);
    }
    body = out; headers = { ...headers, 'Content-Encoding': enc, Vary: 'Accept-Encoding' };
  }
  const { cacheKey, ...h } = headers;
  res.writeHead(status, { ...SECURITY, ...h });
  res.end(body);
}
const fail = (res, status, error) => send(res, status, { error });

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks)) : {}); } catch { reject(Object.assign(new Error('bad json'), { status: 400 })); } });
    req.on('error', reject);
  });
}

// ponytail: in-memory rate limit, resets on restart; fine for one small server.
const hits = new Map();
function limited(key, max, windowMs) {
  // Memory cap for a flood of addresses: drop the per-visitor entries, keep the overall login cap.
  if (hits.size > 20000) for (const k of hits.keys()) if (k !== 'login:all') hits.delete(k);
  const now = Date.now(); const h = (hits.get(key) || []).filter((t) => now - t < windowMs);
  h.push(now); hits.set(key, h);
  return h.length > max;
}
// The visitor's address. Anyone can send their own X-Forwarded-For, so its first entry let one person dodge every rate limit
// by inventing a new address per request. Cloudflare (in front of the site) sets CF-Connecting-IP itself, overwriting any sent value.
const ip = (req) => String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress || '').trim();
// Every request, per visitor: at most 1000 a minute (a page load with its photos is under 100; mobile networks put many people
// behind one address). Counts restart each minute. ponytail: one process only; share counts (e.g. Redis) if it ever runs on several servers.
const FLOOD_MAX = Number(process.env.RATE_LIMIT_PER_MINUTE) || 1000;
let perMinute = new Map();
setInterval(() => { perMinute = new Map(); }, 60e3).unref();
function flooding(req) {
  const k = ip(req); const n = (perMinute.get(k) || 0) + 1;
  if (perMinute.size < 100000 || perMinute.has(k)) perMinute.set(k, n);
  return n > FLOOD_MAX;
}

// Admin tokens: "<expiry>.<hmac>", keyed on ADMIN_PASSWORD so changing it signs everyone out.
const sign = (exp) => crypto.createHmac('sha256', 'mit-admin:' + process.env.ADMIN_PASSWORD).update(String(exp)).digest('hex');
function isAdmin(req) {
  if (!process.env.ADMIN_PASSWORD) return false;
  const [exp, mac] = String(req.headers.authorization || '').replace(/^Bearer /, '').split('.');
  if (!exp || !mac || Number(exp) < Date.now()) return false;
  const want = Buffer.from(sign(exp)); const got = Buffer.from(mac);
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

const str = (v, max = 5000) => String(v ?? '').slice(0, max).trim();
const strList = (v, max = 60) => (Array.isArray(v) ? v : []).slice(0, max).map((x) => str(x, 2000)).filter(Boolean);
const slugify = (s) => str(s, 120).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function cleanTour(t, slug) {
  return {
    slug, title: str(t.title, 200) || slug, category: slugify(t.category) || 'other', duration: str(t.duration, 80),
    location: str(t.location, 120), price: Math.max(0, Math.round(Number(t.price) || 0)),
    regularPrice: Math.max(0, Math.round(Number(t.regularPrice) || 0)), image: str(t.image, 500), gallery: strList(t.gallery, 20),
    summary: str(t.summary, 600), description: str(t.description, 20000), highlights: strList(t.highlights), included: strList(t.included),
    excluded: strList(t.excluded),
    itinerary: (Array.isArray(t.itinerary) ? t.itinerary : []).slice(0, 40).map((d) => ({ title: str(d?.title, 200), details: str(d?.details, 4000) })).filter((d) => d.title),
    published: t.published !== false, featured: !!t.featured,
  };
}
const card = ({ slug, title, category, duration, location, price, regularPrice, image, summary, featured }) =>
  ({ slug, title, category, duration, location, price, regularPrice, image, summary, featured });

function newEnquiryId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id; do { id = 'MIT-' + Array.from(crypto.randomBytes(6), (b) => abc[b % abc.length]).join(''); }
  while (store.db.enquiries.some((e) => e.id === id));
  return id;
}

// Used by the enquiry form and the MCP submit_enquiry tool. Returns { status, id } or { status, error }.
function createEnquiry(b, req) {
  if (limited('enq:' + ip(req), 8, 3600e3)) return { status: 429, error: 'Too many enquiries, please WhatsApp us instead.' };
  if (b.website) return { status: 200, id: 'MIT-THANKYOU' }; // honeypot: bots fill the hidden field
  const name = str(b.name, 100); const phone = str(b.phone, 30);
  if (!name || !/^[+\d][\d\s-]{6,}$/.test(phone)) return { status: 400, error: 'Please enter your name and a valid phone number.' };
  const e = { id: newEnquiryId(), name, phone, email: str(b.email, 120), tour: str(b.tour, 200), travelDate: str(b.travelDate, 40),
    people: str(b.people, 40), message: str(b.message, 2000), status: 'new', note: '', createdAt: new Date().toISOString() };
  store.db.enquiries.unshift(e); store.save();
  return { status: 201, id: e.id };
}

// ---------- API ----------
async function api(req, res, url) {
  const p = url.pathname; const m = req.method; const db = store.db;

  if (m === 'GET' && p === '/api/site') {
    return send(res, 200, { settings: db.settings, categories: db.categories, tours: db.tours.filter((t) => t.published).map(card) },
      { 'Cache-Control': 'no-cache' });
  }
  let r;
  if (m === 'GET' && (r = p.match(/^\/api\/tours\/([a-z0-9-]+)$/))) {
    const t = db.tours.find((x) => x.slug === r[1] && x.published);
    return t ? send(res, 200, t) : fail(res, 404, 'Tour not found');
  }
  if (m === 'POST' && p === '/api/enquiries') {
    const r = createEnquiry(await readBody(req, 20e3), req);
    return r.error ? fail(res, r.status, r.error) : send(res, r.status, { id: r.id });
  }
  if (m === 'GET' && (r = p.match(/^\/api\/enquiries\/(MIT-[A-Z0-9]{6})$/))) {
    if (limited('track:' + ip(req), 30, 600e3)) return fail(res, 429, 'Too many lookups');
    const e = db.enquiries.find((x) => x.id === r[1]);
    return e ? send(res, 200, { id: e.id, status: e.status, tour: e.tour, travelDate: e.travelDate, createdAt: e.createdAt, note: e.note })
      : fail(res, 404, 'No enquiry with that ID');
  }
  if (m === 'GET' && p === '/api/app/android') {
    try { return send(res, 200, JSON.parse(fs.readFileSync(path.join(RELEASES, 'android', 'latest.json'), 'utf8'))); }
    catch { return fail(res, 404, 'No Android release yet'); }
  }

  // ----- admin -----
  if (m === 'POST' && p === '/api/admin/login') {
    // Per visitor, plus a cap for everyone together: a request sent straight to the server (not through Cloudflare) can fake any header.
    if (limited('login:' + ip(req), 10, 900e3) || limited('login:all', 60, 900e3)) return fail(res, 429, 'Too many attempts, try again in 15 minutes.');
    const b = await readBody(req, 2e3); const pass = process.env.ADMIN_PASSWORD;
    if (!pass) return fail(res, 503, 'Admin password is not set on the server yet.');
    const a = crypto.createHash('sha256').update(String(b.password || '')).digest();
    const z = crypto.createHash('sha256').update(pass).digest();
    if (!crypto.timingSafeEqual(a, z)) return fail(res, 401, 'Wrong password');
    const exp = Date.now() + 7 * 864e5;
    return send(res, 200, { token: `${exp}.${sign(exp)}` });
  }
  if (!p.startsWith('/api/admin/')) return fail(res, 404, 'Not found');
  if (!isAdmin(req)) return fail(res, 401, 'Please sign in');

  if (m === 'GET' && p === '/api/admin/data') return send(res, 200, db, { 'Cache-Control': 'no-store' });
  if (m === 'PUT' && (r = p.match(/^\/api\/admin\/tours\/([a-z0-9-]+)$/))) {
    const b = await readBody(req, 300e3);
    const slug = slugify(b.slug) || r[1];
    if (slug !== r[1] && db.tours.some((t) => t.slug === slug)) return fail(res, 409, 'Another tour already uses that web address');
    const tour = cleanTour(b, slug); const i = db.tours.findIndex((t) => t.slug === r[1]);
    if (i >= 0) db.tours[i] = tour; else db.tours.unshift(tour);
    store.save(); return send(res, 200, tour);
  }
  if (m === 'DELETE' && (r = p.match(/^\/api\/admin\/tours\/([a-z0-9-]+)$/))) {
    db.tours = db.tours.filter((t) => t.slug !== r[1]); store.save(); return send(res, 200, { ok: true });
  }
  if (m === 'PUT' && p === '/api/admin/settings') {
    const b = await readBody(req, 200e3);
    // Settings are free-form content edited only by the admin; keep known keys, cap sizes.
    const s = { ...db.settings };
    for (const k of ['phone', 'whatsapp', 'email', 'address', 'tagline', 'heroTitle', 'heroAccent', 'heroText']) if (k in b) s[k] = str(b[k], 600);
    if (Array.isArray(b.heroSlides)) s.heroSlides = b.heroSlides.slice(0, 10).map((x) => ({ image: str(x?.image, 500), caption: str(x?.caption, 120) })).filter((x) => x.image);
    if (Array.isArray(b.destinations)) s.destinations = b.destinations.slice(0, 12).map((x) => ({ name: str(x?.name, 60), image: str(x?.image, 500), category: slugify(x?.category) })).filter((x) => x.name);
    if (Array.isArray(b.reviews)) s.reviews = b.reviews.slice(0, 30).map((x) => ({ name: str(x?.name, 80), city: str(x?.city, 60), text: str(x?.text, 800), rating: Math.min(5, Math.max(1, Number(x?.rating) || 5)) })).filter((x) => x.name && x.text);
    if ('gallery' in b) s.gallery = strList(b.gallery, 24);
    if ('whyUs' in b) s.whyUs = strList(b.whyUs, 8);
    if (b.policies && typeof b.policies === 'object') s.policies = Object.fromEntries(Object.values(POLICIES).map(([k]) => [k, str(b.policies[k], 40000)]));
    db.settings = s; store.save(); return send(res, 200, s);
  }
  if (m === 'PUT' && (r = p.match(/^\/api\/admin\/enquiries\/(MIT-[A-Z0-9]{6})$/))) {
    const b = await readBody(req, 10e3); const e = db.enquiries.find((x) => x.id === r[1]);
    if (!e) return fail(res, 404, 'Not found');
    if (STATUSES.includes(b.status)) e.status = b.status;
    if ('note' in b) e.note = str(b.note, 1000);
    store.save(); return send(res, 200, e);
  }
  if (m === 'POST' && p === '/api/admin/upload') {
    const b = await readBody(req, 12e6);
    const buf = Buffer.from(String(b.data || '').replace(/^data:[^,]+,/, ''), 'base64');
    const ext = buf[0] === 0xff && buf[1] === 0xd8 ? 'jpg' : buf.subarray(0, 4).toString('hex') === '89504e47' ? 'png'
      : buf.subarray(8, 12).toString() === 'WEBP' ? 'webp' : null;
    if (!ext || buf.length > 8e6) return fail(res, 400, 'Upload a JPG, PNG or WebP photo under 8 MB.');
    const name = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 20) + '.' + ext;
    fs.writeFileSync(path.join(store.UPLOADS, name), buf);
    return send(res, 201, { url: '/uploads/' + name });
  }
  return fail(res, 404, 'Not found');
}

// ---------- static ----------
function serveFile(res, file, cache, headers = {}) {
  fs.readFile(file, (err, data) => {
    if (err) return fail(res, 404, 'Not found');
    // Web build files never change in place (a new build restarts the server), so their compressed copy can be reused.
    send(res, 200, data, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': cache,
      ...(file.startsWith(WEB) ? { cacheKey: file } : {}), ...headers });
  });
}
const inside = (root, rel) => { const f = path.resolve(root, '.' + rel); return f.startsWith(path.resolve(root) + path.sep) ? f : null; };
// A WordPress photo; when the original was removed, the largest resized copy WordPress made of it.
function wpPhoto(root, rel) {
  const f = /\.(jpe?g|png|webp|avif|gif)$/i.test(rel) && inside(root, rel);
  if (!f) return null;
  if (fs.existsSync(f)) return f;
  const ext = path.extname(f), base = path.basename(f, ext) + '-';
  try {
    const best = fs.readdirSync(path.dirname(f)).filter((n) => n.startsWith(base) && /^\d+x\d+$|^scaled$/.test(n.slice(base.length, -path.extname(n).length)))
      .map((n) => path.join(path.dirname(f), n)).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
    return best || null;
  } catch { return null; }
}
const findWpPhoto = (rel) => WP_UPLOADS.reduce((hit, root) => hit || wpPhoto(root, rel), null);

// Resized photos: /img?u=<photo address>&w=<width in px>. Full-size originals are several MB; phones get a small WebP instead.
// sharp ships inside release/node_modules (see scripts/build-release.mjs). Without it, the original is sent as before.
let sharp = null;
try { sharp = require('sharp'); } catch { console.log('sharp not installed: photos are sent full size'); }
const WIDTHS = [160, 320, 480, 640, 960, 1280, 1440, 1920]; // keep in step with lib/api.ts // a few fixed sizes, so the disk cache stays small
const REMOTE = /^https:\/\/raw\.githubusercontent\.com\/UmeshSharmaDk\//; // the only other host our photos come from
const IMG_CACHE = path.join(store.DATA_DIR, 'img-cache');
async function original(u) {
  if (u.startsWith('/uploads/')) { const f = inside(store.UPLOADS, u.slice(8)); return f && fs.promises.readFile(f).catch(() => null); }
  if (u.startsWith('/wp-content/uploads/')) { const f = findWpPhoto(u.slice(19)); return f && fs.promises.readFile(f).catch(() => null); }
  if (!REMOTE.test(u)) return null;
  const r = await fetch(u, { signal: AbortSignal.timeout(15000) }).catch(() => null);
  return r?.ok ? Buffer.from(await r.arrayBuffer()) : null;
}
// ponytail: cached copies never expire; an edited photo gets a new address (uploads are named by content), so that's fine.
async function resized(res, u, w) {
  if (!/^\/(uploads|wp-content\/uploads)\//.test(u) && !REMOTE.test(u)) return fail(res, 404, 'Not found');
  if (!sharp) return send(res, 302, '', { Location: u });
  const width = WIDTHS.find((x) => x >= w) || WIDTHS[WIDTHS.length - 1];
  const file = path.join(IMG_CACHE, crypto.createHash('sha1').update(u).digest('hex') + '-' + width + '-q60.webp');
  const headers = { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' };
  const hit = await fs.promises.readFile(file).catch(() => null);
  if (hit) return send(res, 200, hit, headers);
  const buf = await original(u);
  if (!buf) return fail(res, 404, 'Not found');
  try {
    const out = await sharp(buf).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 60 }).toBuffer();
    fs.promises.mkdir(IMG_CACHE, { recursive: true }).then(() => fs.promises.writeFile(file, out)).catch(() => {});
    return send(res, 200, out, headers);
  } catch { return send(res, 302, '', { Location: u }); } // not an image sharp can read: send the original
}
const IOS_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>My India Trips iPhone app | Coming soon</title><style>body{margin:0;font-family:Poppins,system-ui,sans-serif;background:#0d3b7a;color:#fff;
min-height:100vh;display:flex;align-items:center;justify-content:center;text-align:center}main{padding:32px;max-width:420px}h1{font-size:28px;margin:0 0 12px}
p{opacity:.9;line-height:1.5}a{display:block;margin:14px 0;padding:14px;border-radius:12px;background:#f07c0c;color:#fff;font-weight:700;text-decoration:none}
a.alt{background:#25d366}</style></head><body><main><h1>iPhone app coming soon</h1><p>Our iPhone app is on its way to the App Store.
Until then, browse every tour and book on our website or WhatsApp.</p><a href="/">Open the website</a>
<a class="alt" href="https://wa.me/918054119059">Chat on WhatsApp</a></main></body></html>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Title and meta description of each fixed page: every page needs its own, or search results show the same snippet for all of them.
const PAGES = {
  '/': ['My India Trips | Himachal, Kashmir & Ladakh Tour Packages',
    'Manali, Shimla, Kashmir, Ladakh and pilgrimage tours with pickup from Delhi and Chandigarh. Book on WhatsApp.'],
  '/tours': ['All Tour Packages: Himachal, Kashmir & More | My India Trips',
    'Browse every My India Trips package: Himachal, Kashmir, Ladakh, Kerala, Rajasthan, Char Dham and more. Filter by destination and duration.'],
  '/enquire': ['Enquire About a Tour & Get a Quote | My India Trips',
    'Send us your travel dates, group size and the tour you like, and we reply with a quote on WhatsApp or by phone within a few hours.'],
  '/contact': ['Contact My India Trips: Phone, WhatsApp & Office Address',
    'Call or WhatsApp My India Trips, email us or find our office address for help with Himachal tour bookings and travel questions.'],
  '/track': ['Track Your Tour Enquiry by Enquiry ID | My India Trips',
    'Check the status of a tour enquiry you sent to My India Trips: enter the enquiry ID you got after sending it to see where it stands.'],
};
// Search results cut titles after about 60 characters: drop taglines in brackets, add the length (4N/5D) when the name
// lacks it so tours with the same name differ, and keep the brand only when it fits.
function tourTitle(t) {
  let name = String(t.title || '').replace(/\(.*?\)/g, ' ').replace(/\s+/g, ' ').replace(/[\s–-]+$/, '').trim();
  const n = String(t.duration).match(/(\d+)\s*n/i), d = String(t.duration).match(/(\d+)\s*d/i);
  if (n && d && !/\d/.test(name)) name += ` ${n[1]}N/${d[1]}D`;
  if (name.length + 17 <= 60) return name + ' | My India Trips';
  return name.length <= 60 ? name : name.slice(0, 60).replace(/[\s,.;:–-]+\S*$/, '');
}
// Built from the tour's own name, length and sights, so no two tours share one (many imported summaries are the same or just "Overview").
function tourDescription(t) {
  const clean = (x) => String(x || '').replace(/\s+/g, ' ').trim().replace(/[.;,\s]+$/, '');
  const parts = [[clean(t.title), clean(t.duration)].filter(Boolean).join(', ')];
  const sights = (t.highlights || []).map(clean).filter((h) => h && h.length < 60).slice(0, 3);
  if (sights.length) parts.push(sights.join(', '));
  if (clean(t.summary).length >= 50 && !/^about /i.test(t.summary)) parts.push(clean(t.summary));
  let d = parts.join('. ') + '.';
  // Search engines cut snippets after about 160 characters and treat very short ones as thin: keep it between 70 and 155.
  if (d.length < 70) d += ' A tour package from My India Trips: ask on WhatsApp for dates and a quote.';
  if (d.length > 155) d = d.slice(0, 152).replace(/[\s,.;:–-]+\S*$/, '') + '...';
  return d;
}

// The web build is a single-page app; give search engines and link previews a real title per tour.
function serveApp(req, res, pathname, base) {
  fs.readFile(path.join(WEB, 'index.html'), 'utf8', (err, html) => {
    if (err) return send(res, 503, 'The website is being built. Please try again in a minute.', { 'Content-Type': 'text/plain' });
    const t = pathname.match(/^\/tours\/([a-z0-9-]+)\/?$/) && store.db.tours.find((x) => x.slug === pathname.split('/')[2] && x.published);
    const policy = POLICIES[pathname.replace(/\/$/, '')];
    const page = PAGES[pathname.replace(/(.)\/$/, '$1')] || PAGES['/'];
    const title = t ? tourTitle(t) : policy ? `${policy[1]} | My India Trips` : page[0];
    const desc = t ? tourDescription(t) : policy ? `${policy[1]} of My India Trips, Himachal tour packages with pickup from Delhi and Chandigarh.` : page[1];
    const hero = store.db.settings?.heroSlides?.[0]?.image || '';
    let img = t?.image || hero;
    if (img.startsWith('/')) img = base + img;
    // Start the photo and font downloads with the page, before the app's script runs: the home page's first hero photo is its
    // largest element (srcset/sizes must match HeroSlider's <img> exactly, or the browser downloads it twice).
    const preload = (pathname === '/' && hero ? `<link rel="preload" as="image" fetchpriority="high" imagesrcset="${esc(srcset(hero))}" imagesizes="100vw">` : '')
      + FONTS.map((f) => `<link rel="preload" as="font" type="font/ttf" href="${f}" crossorigin>`).join('')
      // Every page waits for tours and settings: fetch them alongside the script instead of after it has run.
      + '<link rel="preload" as="fetch" href="/api/site" crossorigin>'
      // The prerendered text is for agents and visitors without JavaScript. With JavaScript it stays in the page but out of
      // sight, so people never see it flash before the app replaces it (that flash cost Speed Index and layout shift).
      + '<script>document.documentElement.className+=" js"</script><style>.js #prerender{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}</style>';
    const meta = `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}">`
      + `<meta property="og:description" content="${esc(desc)}">${img ? `<meta property="og:image" content="${esc(img)}">` : ''}`
      + preload;
    // Only real pages answer 200. Anything else (mostly old WordPress addresses) used to get the home page with a 200,
    // which Google reports as "Soft 404": now 410 for removed WordPress sections, 404 for the rest; the app shows its not-found screen.
    const clean = pathname.replace(/(.)\/$/, '$1');
    const known = t || policy || PAGES[clean] || /^\/admin(\/|$)/.test(clean);
    const status = known ? 200 : GONE.test(clean) ? 410 : 404;
    const noindex = !known || NOINDEX.includes(clean) || clean.startsWith('/admin');
    const canonical = known && !noindex ? `<link rel="canonical" href="${esc(base + (clean === '/' ? '/' : clean))}">` : '';
    // For agents: the page as Markdown when asked for (Accept: text/markdown), else structured data, the page's text and
    // contact links in the first HTML (the app replaces it when it starts), and WebMCP tools.
    const info = { title, desc, tour: t, policy };
    const content = known && !clean.startsWith('/admin');
    const link = `<${base}/llms.txt>; rel="describedby"; type="text/markdown"` + (content ? `, <${base}${clean}>; rel="alternate"; type="text/markdown"` : '');
    const headers = { 'Cache-Control': 'no-cache', Vary: 'Accept', Link: link, ...(noindex ? { 'X-Robots-Tag': 'noindex, follow' } : {}) };
    if (content && /\btext\/markdown\b/i.test(String(req.headers.accept || ''))) {
      return send(res, status, agents.markdown(clean, base, info), { ...headers, 'Content-Type': 'text/markdown; charset=utf-8' });
    }
    const head = meta + canonical + (noindex ? '<meta name="robots" content="noindex, follow">' : '')
      + (content ? `<link rel="alternate" type="text/markdown" href="${esc(base + clean)}">${agents.jsonLd({ base, path: clean, ...info })}` : '') + agents.WEBMCP;
    let out = html.replace(/<title>.*?<\/title>/s, () => head);
    if (content) out = out.replace('<div id="root"></div>', () => `<div id="root">${agents.prerender(clean, base, info)}</div>`);
    send(res, status, out, { ...headers, 'Content-Type': MIME['.html'] });
  });
}

const srcset = (u) => WIDTHS.map((w) => `/img?w=${w}&u=${encodeURIComponent(u)} ${w}w`).join(', ');
// The two Poppins weights the first screen's text uses (the rest load as the app asks for them).
const FONT_DIR = path.join(WEB, 'assets', 'node_modules', '@expo-google-fonts', 'poppins');
const FONTS = ['400Regular', '800ExtraBold'].flatMap((w) => {
  try { return fs.readdirSync(path.join(FONT_DIR, w)).filter((n) => n.endsWith('.ttf')).map((n) => `/assets/node_modules/@expo-google-fonts/poppins/${w}/${n}`); }
  catch { return []; }
});

// For AI assistants and agents: a plain Markdown guide to the site (https://llmstxt.org).
function llms(base) {
  const s = store.db.settings || {};
  const tours = store.db.tours.filter((t) => t.published);
  return `# My India Trips\n\n> Tour packages for Himachal (Manali, Shimla), Kashmir, Ladakh, pilgrimages and more, with pickup from Delhi and Chandigarh.`
    + ` Book by phone or WhatsApp ${s.phone || ''} or with the enquiry form.\n\n## Pages\n\n`
    + `- [Home](${base}/): featured tours and destinations\n- [All tours](${base}/tours): every package with filters\n`
    + `- [Enquire](${base}/enquire): ask for a quote\n- [Track an enquiry](${base}/track)\n- [Contact](${base}/contact)\n`
    + Object.entries(POLICIES).map(([u, [, name]]) => `- [${name}](${base}${u})\n`).join('')
    + `\n## Tours\n\n` + tours.map((t) => `- [${t.title}](${base}/tours/${t.slug}): ${[t.duration, t.location, agents.price(t)].filter(Boolean).join(', ')}\n`).join('')
    + `\n${agents.PRICE_NOTE}\n\n## For agents\n\n- Every page is available as Markdown: send \`Accept: text/markdown\`.\n`
    + `- MCP server: ${base}/mcp (tools: search_tours, get_tour, submit_enquiry); card: ${base}/.well-known/mcp/server-card.json\n`;
}
function sitemap(base) {
  const day = new Date().toISOString().slice(0, 10);
  const urls = ['/', '/tours', '/contact', ...Object.keys(POLICIES),
    ...store.db.tours.filter((t) => t.published).map((t) => '/tours/' + t.slug)];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map((u) => `<url><loc>${esc(base + u)}</loc><lastmod>${day}</lastmod></url>`).join('\n') + '\n</urlset>\n';
}
// Content-Signal (contentsignals.org): search and answers in AI assistants are fine, training AI models is not.
const robots = (base) => `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nDisallow: /admin\nDisallow: /api/\nDisallow: /updates/\nDisallow: /download/\n\nSitemap: ${base}/sitemap.xml\n`;

// MCP over Streamable HTTP: POST one JSON-RPC message, get one JSON answer. Stateless, no sessions, no streaming.
async function mcp(req, res, base) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST with a JSON-RPC message' }, { Allow: 'POST' });
  // Browsers on other sites can't drive it (DNS rebinding guard from the MCP spec); agents without an Origin header can.
  const origin = req.headers.origin;
  if (origin && origin !== base && !/^http:\/\/(localhost|127\.)/.test(origin)) return fail(res, 403, 'Origin not allowed');
  let msg;
  try { msg = await readBody(req, 50e3); } catch (e) { return send(res, e.status || 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const out = Array.isArray(msg) ? { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batches are not supported' } }
    : await agents.rpc(msg, base, createEnquiry, req);
  return out ? send(res, 200, out, { 'Cache-Control': 'no-store' }) : send(res, 202, '');
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);
    const host = String(req.headers.host || '');
    // www -> bare domain, and http -> https. Cloudflare's cf-visitor carries the visitor's real scheme;
    // x-forwarded-proto is not trusted here because the Hostinger proxy in between can rewrite it (redirect loop).
    const httpVisitor = /"scheme":"http"/.test(String(req.headers['cf-visitor'] || ''));
    // SITE_HOST (myindiatrips.com on the live site): other names pointed at this app (www., the old new. subdomain) move to it.
    // The API and app updates answer on every name, so installed apps that still call an old name keep working.
    const want = process.env.SITE_HOST || host.replace(/^www\./, '');
    if ((host !== want && !/^\/(api|updates)\//.test(p)) || httpVisitor) return send(res, 301, '', { Location: `https://${want}${req.url}` });
    if (flooding(req)) return send(res, 429, 'Too many requests, please wait a minute.', { 'Content-Type': 'text/plain', 'Retry-After': '60' });
    if (p.startsWith('/api/')) return await api(req, res, url);
    const base = `https://${host}`;
    let r;
    if ((r = p.match(/^\/st_tour\/([a-z0-9-]+)\/?$/))) return send(res, 301, '', { Location: store.db.tours.some((t) => t.slug === r[1]) ? '/tours/' + r[1] : '/tours' });
    if (OLD_PAGES[p.replace(/(.)\/$/, '$1')]) return send(res, 301, '', { Location: OLD_PAGES[p.replace(/(.)\/$/, '$1')] });
    if (p === '/sitemap.xml') return send(res, 200, sitemap(base), { 'Content-Type': MIME['.xml'], 'Cache-Control': 'public, max-age=3600' });
    if (p === '/llms.txt') return send(res, 200, llms(base), { 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    if (p === '/.well-known/mcp/server-card.json' || p === '/mcp/server-card' || p === '/.well-known/ai-catalog.json') {
      const ai = p.endsWith('ai-catalog.json');
      return send(res, 200, JSON.stringify(ai ? agents.aiCatalog(base) : agents.serverCard(base), null, 2), { 'Content-Type': ai ? 'application/ai-catalog+json' : 'application/json',
        'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' });
    }
    if (p === '/mcp') return await mcp(req, res, base);
    if (p === '/robots.txt') return send(res, 200, robots(base), { 'Content-Type': MIME['.txt'], 'Cache-Control': 'public, max-age=86400' });
    if (p === '/updates/manifest') { const r = await updates.handleManifest(req, url, /^(localhost|127\.)/.test(req.headers.host || '') ? `http://${req.headers.host}` : base); return send(res, r.status, r.body, r.headers); }
    if (p === '/updates/assets') { const r = await updates.handleAsset(url); return send(res, r.status, r.body, r.headers); }
    if (p.startsWith('/uploads/')) { const f = inside(store.UPLOADS, p.slice(8)); return f ? serveFile(res, f, 'public, max-age=31536000, immutable') : fail(res, 404, 'Not found'); }
    if (p === '/img') return await resized(res, url.searchParams.get('u') || '', Number(url.searchParams.get('w')) || 640);
    if (p.startsWith('/wp-content/uploads/')) { const f = findWpPhoto(p.slice(19)); return f ? serveFile(res, f, 'public, max-age=2592000') : fail(res, 404, 'Not found'); }
    if (p === '/download/android') {
      try {
        const info = JSON.parse(fs.readFileSync(path.join(RELEASES, 'android', 'latest.json'), 'utf8'));
        const apk = path.basename(info.apkFile);
        // The APK type + file name make Android's browser offer to install it right after the download.
        return serveFile(res, path.join(RELEASES, 'android', apk), 'no-cache', { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Disposition': `attachment; filename="${apk}"` });
      } catch { return fail(res, 404, 'No Android release yet'); }
    }
    // Target of the iOS QR code. Without an Apple Developer account there is no installable iPhone app yet;
    // once it is on the App Store / TestFlight, redirect this to that link (the printed QR codes keep working).
    if (p === '/download/ios') return send(res, 200, IOS_PAGE, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache' });
    const f = p !== '/' && inside(WEB, p);
    // Files under /_expo/ and /assets/ have a content hash in their name, so browsers may keep them for a year.
    if (f && fs.existsSync(f) && fs.statSync(f).isFile()) {
      return serveFile(res, f, /^\/(_expo|assets)\//.test(p) ? 'public, max-age=31536000, immutable' : 'public, max-age=604800',
        f.endsWith('.js') && fs.existsSync(f + '.map') ? { SourceMap: p + '.map' } : {});
    }
    // A missing file (a path with an extension, or a /.well-known/ lookup) is a real 404, not the app's HTML.
    if (/^\/\.well-known\/|\.[a-z0-9]+$/i.test(p)) return fail(res, 404, 'Not found');
    return serveApp(req, res, p, base);
  } catch (e) {
    if (!res.headersSent) fail(res, e.status || 500, e.status ? e.message : 'Server error');
    if (!e.status) console.error(e);
  }
});

store.load();
// One-time backup of the old WordPress files, taken while they are still on the server.
if (!fs.existsSync(WP_BACKUP) && fs.existsSync(path.join(WP_SITE, 'wp-config.php'))) {
  fs.promises.cp(WP_SITE, WP_BACKUP + '.tmp', { recursive: true, preserveTimestamps: true, verbatimSymlinks: true })
    .then(() => fs.promises.rename(WP_BACKUP + '.tmp', WP_BACKUP))
    .then(() => console.log('Backed up the old WordPress site to ' + WP_BACKUP))
    .catch((e) => console.error('WordPress backup failed', e));
}
console.log('Old-site photos: ' + WP_UPLOADS.map((d) => d + (fs.existsSync(d) ? ' (found)' : ' (missing)')).join(', '));
if (require.main === module) {
  const port = process.env.PORT || 3000;
  server.listen(port, () => console.log('My India Trips on port ' + port));
}
module.exports = server;

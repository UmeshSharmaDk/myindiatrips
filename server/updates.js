// Over-the-air updates for the Android and iOS apps (Expo Updates protocol v0/v1,
// https://docs.expo.dev/technical-specs/expo-updates-1/).
// Each release puts `expo export` output for both platforms in UPDATES_DIR/<runtimeVersion>/
// with an update.json, so the newest deploy is the newest update. A phone only takes an
// update whose runtimeVersion matches the one built into its app binary.
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

const RUNTIME_RE = /^[A-Za-z0-9._-]{1,32}$/;
const ROOT = process.env.UPDATES_DIR || path.join(__dirname, '..', 'updates');
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp',
  ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', json: 'application/json',
  js: 'application/javascript', hbc: 'application/javascript' };

const typeFor = (f) => TYPES[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream';
const b64url = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const uuid = (h) => `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;

function assetPath(runtime, rel) {
  if (!RUNTIME_RE.test(runtime) || !rel || rel.includes('\0')) return null;
  const dir = path.join(ROOT, runtime);
  const file = path.resolve(dir, rel);
  return file.startsWith(dir + path.sep) ? file : null;
}

async function manifest(runtime, platform, urlFor) {
  if (!RUNTIME_RE.test(runtime)) return null;
  const dir = path.join(ROOT, runtime);
  let raw, info;
  try {
    raw = await fs.readFile(path.join(dir, 'metadata.json'));
    info = JSON.parse(await fs.readFile(path.join(dir, 'update.json'), 'utf8'));
  } catch { return null; }
  const files = JSON.parse(raw).fileMetadata?.[platform];
  if (!files) return null;
  const describe = async (rel, ext, launch) => {
    const bytes = await fs.readFile(path.join(dir, rel));
    return { hash: b64url(crypto.createHash('sha256').update(bytes).digest()),
      key: crypto.createHash('md5').update(bytes).digest('hex'),
      fileExtension: launch ? '.bundle' : `.${ext}`,
      contentType: launch ? 'application/javascript' : typeFor(`x.${ext}`), url: urlFor(rel) };
  };
  return {
    id: uuid(crypto.createHash('sha256').update(raw).update(platform).digest('hex')),
    createdAt: info.createdAt, runtimeVersion: runtime,
    launchAsset: await describe(files.bundle, null, true),
    assets: await Promise.all(files.assets.map((a) => describe(a.path, a.ext, false))),
    metadata: {}, extra: { expoClient: info.expoConfig },
  };
}

function multipart(parts) {
  const boundary = `expo-${crypto.randomBytes(12).toString('hex')}`;
  const body = parts.map((p) => [`--${boundary}`, 'Content-Type: application/json; charset=utf-8',
    `Content-Disposition: form-data; name="${p.name}"`, '', JSON.stringify(p.json)].join('\r\n')).join('\r\n')
    + `\r\n--${boundary}--\r\n`;
  return { type: `multipart/mixed; boundary=${boundary}`, body: Buffer.from(body) };
}

// Returns { status, headers, body } for GET /updates/manifest.
async function handleManifest(req, url, base) {
  const h = (n) => req.headers[n];
  const proto = Number(h('expo-protocol-version') || 0);
  const platform = h('expo-platform') || url.searchParams.get('platform') || '';
  const runtime = h('expo-runtime-version') || url.searchParams.get('runtime-version') || '';
  if (!['android', 'ios'].includes(platform) || !RUNTIME_RE.test(runtime)) {
    return { status: 400, headers: { 'Content-Type': 'application/json' }, body: '{"error":"bad platform or runtime"}' };
  }
  const m = await manifest(runtime, platform, (rel) =>
    `${base}/updates/assets?runtimeVersion=${encodeURIComponent(runtime)}&asset=${encodeURIComponent(rel)}`);
  const headers = { 'expo-protocol-version': String(proto >= 1 ? 1 : 0), 'expo-sfv-version': '0', 'Cache-Control': 'private, max-age=0' };
  if (!m || h('expo-current-update-id') === m.id) {
    if (proto < 1) return { status: 404, headers: { ...headers, 'Content-Type': 'application/json' }, body: '{"error":"no update"}' };
    const mp = multipart([{ name: 'directive', json: { type: 'noUpdateAvailable' } }]);
    return { status: 200, headers: { ...headers, 'Content-Type': mp.type }, body: mp.body };
  }
  const mp = multipart([{ name: 'manifest', json: m }, { name: 'extensions', json: { assetRequestHeaders: {} } }]);
  return { status: 200, headers: { ...headers, 'Content-Type': mp.type }, body: mp.body };
}

async function handleAsset(url) {
  const rel = url.searchParams.get('asset') || '';
  const file = assetPath(url.searchParams.get('runtimeVersion') || '', rel);
  if (!file) return { status: 400, headers: {}, body: 'bad asset' };
  try {
    const body = await fs.readFile(file);
    const js = /\.(hbc|js)$/.test(file) && rel.includes('_expo/static/js/');
    return { status: 200, body, headers: { 'Content-Type': js ? 'application/javascript' : typeFor(file),
      'Cache-Control': 'public, max-age=31536000, immutable' } };
  } catch { return { status: 404, headers: {}, body: 'not found' }; }
}

module.exports = { handleManifest, handleAsset };

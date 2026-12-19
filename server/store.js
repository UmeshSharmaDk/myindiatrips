// JSON-file data store. One process, one file, written atomically.
// ponytail: whole-file rewrite on each change; move to MySQL if admins ever edit concurrently at scale.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Outside the deploy folder: Hostinger replaces the app's files on every deploy. Hostinger sets HOME to the
// website's own folder, so use the account's home: the data then stays put when the site moves to another domain.
const HOME = (() => { try { return os.userInfo().homedir; } catch { return os.homedir(); } })();
const DATA_DIR = process.env.DATA_DIR || path.join(HOME, 'myindiatrips-data');
// Where earlier releases kept it (under the website's folder).
const OLD_DATA_DIR = path.join(os.homedir(), 'myindiatrips-data');
const FILE = path.join(DATA_DIR, 'db.json');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const SEED = path.join(__dirname, '..', 'data', 'seed.json');
// Tours added after launch. Each one is added to the live data once (by slug), so admin edits and deletes stick.
const MORE = path.join(__dirname, '..', 'data', 'more-tours.json');
// Missing details for existing tours, applied once per tour and only to fields that are still empty (prices under Rs1000 count as typos).
const FIXES = path.join(__dirname, '..', 'data', 'tour-fixes.json');
// The old WordPress site blocks image requests from other sites (hotlink rule in its .htaccess),
// so its photos are served by this server from the same Hostinger account instead: see /wp-content/uploads/ in index.js.
const WP_URL = 'https://myindiatrips.com/wp-content/uploads/';
const WP = '/wp-content/uploads/';
// Photos for tours that were imported without any (from each tour's page and uploads on the old site): cover first, then gallery.
const PHOTOS = {
  'do-dham-yatra': ['2025/06/Badrinath-Temple-e1709057888390.jpg', '2025/09/Hemkund-Sahib-22.jpg', '2025/09/Gangotri-Wallpaper.jpg'],
  'hemkund-sahib-yatra-journey-to-himalayas': ['2025/09/2017_10largeimg22_Sunday_2017_225818126.jpg', '2025/09/Hemkund-Sahib-22.jpg', '2025/09/laxman-temple-hemkund-sahib-6935608.jpg'],
  'sapt-badri-yatra': ['2023/12/vishnu-temple-2779856_1920.jpg', '2025/06/Badrinath-Temple-e1709057888390.jpg'],
  'yamunotri-gangotri-yatra': ['2025/09/847934040.jpg', '2025/09/UTDB_media_1736760607Yamunotri_under_banner_image.jpg', '2025/09/Gangotri-Wallpaper.jpg'],
};

let db;

function load() {
  if (!fs.existsSync(FILE) && OLD_DATA_DIR !== DATA_DIR && fs.existsSync(path.join(OLD_DATA_DIR, 'db.json'))) {
    fs.cpSync(OLD_DATA_DIR, DATA_DIR, { recursive: true, preserveTimestamps: true });
    console.log('Moved the data from ' + OLD_DATA_DIR + ' to ' + DATA_DIR);
  }
  fs.mkdirSync(UPLOADS, { recursive: true });
  if (fs.existsSync(FILE)) {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8').replaceAll(WP_URL, WP));
  } else {
    db = { ...JSON.parse(fs.readFileSync(SEED, 'utf8')), enquiries: [] };
  }
  db.enquiries ||= [];
  // Sites set up before seededSlugs existed already hold everything from seed.json.
  db.seededSlugs ||= db.tours.map((t) => t.slug);
  const more = JSON.parse(fs.readFileSync(MORE, 'utf8'));
  for (const c of more.categories) if (!db.categories.some((x) => x.id === c.id)) db.categories.push(c);
  for (const t of more.tours) {
    if (db.seededSlugs.includes(t.slug)) continue;
    db.seededSlugs.push(t.slug);
    if (!db.tours.some((x) => x.slug === t.slug)) db.tours.push(t);
  }
  db.fixedSlugs ||= [];
  // A fix with "rev" is applied again under a new id (slug@rev), for tours whose earlier fix already ran.
  // Text that the fix only extends (it starts with the current text) is replaced too, so admin rewrites stay.
  for (const [slug, { rev, ...fix }] of Object.entries(JSON.parse(fs.readFileSync(FIXES, 'utf8')))) {
    const t = db.tours.find((x) => x.slug === slug); const id = rev ? `${slug}@${rev}` : slug;
    if (!t || db.fixedSlugs.includes(id)) continue;
    db.fixedSlugs.push(id);
    for (const [k, v] of Object.entries(fix)) {
      const cur = t[k];
      if (!cur || (Array.isArray(cur) && !cur.length) || (k === 'price' && cur < 1000)
        || (typeof cur === 'string' && typeof v === 'string' && v.length > cur.length && v.startsWith(cur))) t[k] = v;
    }
  }
  // Settings added in later releases (e.g. policy texts) get their default from the seed.
  const seed = JSON.parse(fs.readFileSync(SEED, 'utf8')).settings;
  db.settings = { ...seed, ...db.settings, policies: { ...seed.policies, ...db.settings.policies } };
  // Social links left empty in the live data take the seed's (Facebook Page added 19 Dec 2026).
  for (const [k, v] of Object.entries(seed.social || {})) if (v && !db.settings.social?.[k]) db.settings.social = { ...db.settings.social, [k]: v };
  // The old contact number (+91 73575 75724) was retired on 11 Dec 2026: swap it wherever the live data still has it.
  const swap = (o) => JSON.parse(JSON.stringify(o).replace(/(91)?73575 ?75724/g, (m, cc) => (cc ? '91' : '') + (m.includes(' ') ? '80541 19059' : '8054119059')));
  db.settings = swap(db.settings); db.tours = swap(db.tours);
  for (const t of db.tours) {
    const [cover, ...gallery] = (PHOTOS[t.slug] || []).map((f) => WP + f);
    if (!t.image && cover) { t.image = cover; if (!t.gallery?.length) t.gallery = gallery; }
  }
  save();
  return db;
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}

module.exports = { load, save, get db() { return db; }, HOME, DATA_DIR, UPLOADS };

// JSON-file data store. One process, one file, written atomically.
// ponytail: whole-file rewrite on each change; move to MySQL if admins ever edit concurrently at scale.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Outside the deploy folder: Hostinger replaces the app's files on every deploy.
const DATA_DIR = process.env.DATA_DIR || path.join(os.homedir(), 'myindiatrips-data');
const FILE = path.join(DATA_DIR, 'db.json');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const SEED = path.join(__dirname, '..', 'data', 'seed.json');

let db;

function load() {
  fs.mkdirSync(UPLOADS, { recursive: true });
  if (fs.existsSync(FILE)) {
    db = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } else {
    db = { ...JSON.parse(fs.readFileSync(SEED, 'utf8')), enquiries: [] };
    save();
  }
  db.enquiries ||= [];
  return db;
}

function save() {
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, FILE);
}

module.exports = { load, save, get db() { return db; }, DATA_DIR, UPLOADS };

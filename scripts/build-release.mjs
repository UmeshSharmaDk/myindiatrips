// Builds release/: the server, the web app, the over-the-air update for both apps,
// and (if ANDROID_APK points at one) the APK for /download/android.
// Hostinger runs release/ as a Node app: entry server/index.js; its one dependency (sharp) is bundled.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const run = (cmd) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1' } });
const out = 'release';
const app = JSON.parse(fs.readFileSync('app.json', 'utf8')).expo;

fs.rmSync(out, { recursive: true, force: true });
run('npx expo export --platform web --output-dir dist --source-maps'); // source maps: readable errors in browser dev tools
run('npx expo export --platform android --platform ios --output-dir dist-native');

fs.cpSync('server', `${out}/server`, { recursive: true, filter: (f) => !f.endsWith('test.js') });
fs.mkdirSync(`${out}/data`, { recursive: true });
fs.copyFileSync('data/seed.json', `${out}/data/seed.json`);
fs.copyFileSync('data/more-tours.json', `${out}/data/more-tours.json`);
fs.copyFileSync('data/tour-fixes.json', `${out}/data/tour-fixes.json`);
fs.cpSync('dist', `${out}/dist`, { recursive: true });

const upd = `${out}/updates/${app.runtimeVersion}`;
fs.cpSync('dist-native', upd, { recursive: true });
const expoConfig = JSON.parse(execSync('npx expo config --type public --json', { env: { ...process.env, CI: '1' } }).toString());
fs.writeFileSync(`${upd}/update.json`, JSON.stringify({ createdAt: new Date().toISOString(), expoConfig }));

const apk = process.env.ANDROID_APK;
if (apk && fs.existsSync(apk)) {
  const dir = `${out}/app-release/android`;
  fs.mkdirSync(dir, { recursive: true });
  const apkFile = path.basename(apk);
  fs.copyFileSync(apk, `${dir}/${apkFile}`);
  fs.writeFileSync(`${dir}/latest.json`, JSON.stringify({ version: app.version, apkFile, url: '/download/android', builtAt: new Date().toISOString() }));
}

// sharp (photo resizing) is the server's only dependency. Installed here with its Linux build and lockfile,
// so the app works whether or not Hostinger runs npm install.
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
fs.writeFileSync(`${out}/package.json`, JSON.stringify({ name: 'myindiatrips-server', private: true, main: 'server/index.js',
  scripts: { start: 'node server/index.js' }, dependencies: { sharp: pkg.devDependencies.sharp }, engines: { node: '>=20' } }, null, 2));
run(`npm install --prefix ${out} --omit=dev --no-audit --no-fund --os=linux --cpu=x64 --libc=glibc`);
console.log('release/ ready');

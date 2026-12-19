// Smoke test for the API: node server/test.js
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mit-'));
process.env.ADMIN_PASSWORD = 'test-password';
process.env.RATE_LIMIT_PER_MINUTE = '200';
// A stand-in for the web build, so page titles and descriptions can be checked without building it.
process.env.WEB_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mit-web-'));
fs.writeFileSync(path.join(process.env.WEB_DIR, 'index.html'), '<html><head><title>x</title></head><body><div id="root"></div></body></html>');
// A stand-in for the old WordPress uploads folder: one resized copy, original removed.
process.env.WP_UPLOADS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'mit-wp-'));
fs.mkdirSync(path.join(process.env.WP_UPLOADS_DIR, '2025', '07'), { recursive: true });
fs.writeFileSync(path.join(process.env.WP_UPLOADS_DIR, '2025', '07', 'MANALI-1536x1536.jpg'), 'jpg');
fs.writeFileSync(path.join(process.env.WP_UPLOADS_DIR, '2025', '07', 'big.png'), Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
// Live data saved before the number change: the old contact number must be swapped on load.
const oldDb = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'seed.json'), 'utf8'));
Object.assign(oldDb.settings, { social: { instagram: 'https://www.instagram.com/myindiatrips1', facebook: '' }, phone: '+91 73575 75724', whatsapp: '917357575724', policies: { terms: 'WhatsApp +91 73575 75724 or 7357575724' } });
fs.writeFileSync(path.join(process.env.DATA_DIR, 'db.json'), JSON.stringify({ ...oldDb, enquiries: [], fixedSlugs: ['haridwar-rishikesh-pilgrimage-tour-2n-3d'] }));
const server = require('./index');

server.listen(0, async () => {
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, body, token) => {
    const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, json: await r.json().catch(() => null) };
  };
  try {
    // Real pages answer 200 with a canonical; old WordPress sections 410 and unknown paths 404, both noindex (no more "Soft 404").
    for (const [u, code] of [['/', 200], ['/tours/manali-4n-5d', 200], ['/privacy-policy', 200], ['/st_activity/paragliding/', 410],
      ['/st_location/goa/', 410], ['/author/x/feed/', 410], ['/tours/no-such-tour', 404], ['/nothing-here', 404]]) {
      const r = await fetch(base + u, { redirect: 'manual' }); const html = await r.text();
      assert.equal(r.status, code, u);
      assert.equal(/rel="canonical"/.test(html), code === 200, 'canonical ' + u);
      assert.equal(/noindex/.test(html), code !== 200, 'noindex ' + u);
    }
    // Each page gets its own title and meta description, even tours whose stored summaries are the same.
    const heads = await Promise.all(['/', '/tours', '/contact', '/tours/manali-4n-5d', '/tours/manali-5n-6d', '/tours/shimla-manali-5n-6d']
      .map(async (u) => (await (await fetch(base + u)).text()).match(/<title>.*?<meta name="description" content="[^"]*"/s)?.[0]));
    assert.equal(new Set(heads).size, heads.length, 'titles and descriptions are unique');
    for (const h of heads) {
      const [, title, desc] = h.match(/<title>(.*?)<\/title>.*content="(.*)"/s).map((x) => x.replace(/&amp;/g, '&'));
      assert.ok(title.length <= 60 && desc.length >= 70 && desc.length <= 160, 'title and description lengths: ' + h);
    }
    const site = await call('GET', '/api/site');
    assert.equal(site.status, 200);
    assert.equal(site.json.settings.phone, '+91 80541 19059');
    assert.equal(site.json.settings.whatsapp, '918054119059');
    assert.ok(!JSON.stringify(site.json).includes('73575'), 'old contact number is gone');
    assert.ok(site.json.tours.length >= 50, 'all imported tours are listed');
    assert.ok(!('itinerary' in site.json.tours[0]), 'list sends cards only');

    assert.ok(site.json.tours.every((t) => t.image), 'every tour has a cover photo');
    assert.ok(!JSON.stringify(site.json).includes('https://myindiatrips.com/wp-content'), 'old-site photos are served from here');
    const photo = await fetch(base + '/wp-content/uploads/2025/07/MANALI.jpg');
    assert.equal(photo.status, 200, 'falls back to the resized copy');
    assert.equal(photo.headers.get('content-type'), 'image/jpeg');
    assert.equal((await fetch(base + '/wp-content/uploads/2025/07/x.php')).status, 404);

    const llms = await (await fetch(base + '/llms.txt')).text();
    assert.ok(llms.startsWith('# My India Trips') && llms.includes('](http'), 'llms.txt has a heading and links');
    assert.equal((await fetch(base + '/.well-known/ard.json')).status, 404, 'missing files are 404, not the app');
    const big = await fetch(base + '/api/site', { headers: { 'Accept-Encoding': 'br' } });
    assert.equal(big.headers.get('content-encoding'), 'br', 'responses are compressed');
    assert.ok((await big.json()).tours.length, 'compressed JSON still parses');

    const small = await fetch(base + '/img?u=/wp-content/uploads/2025/07/big.png&w=300');
    assert.equal(small.status, 200, 'photos are resized');
    assert.equal(small.headers.get('content-type'), 'image/webp');
    assert.equal((await fetch(base + '/img?u=/wp-content/uploads/2025/07/MANALI.jpg&w=300', { redirect: 'manual' })).status, 302, 'unreadable photo: original');
    assert.equal((await fetch(base + '/img?u=//evil.com/x.jpg', { redirect: 'manual' })).status, 404, 'no open redirect');
    assert.equal((await fetch(base + '/img?u=https://example.com/x.jpg', { redirect: 'manual' })).status, 404, 'no open proxy');

    assert.equal((await fetch(base + '/download/android')).status, 404, 'no APK in tests');
    assert.match(await (await fetch(base + '/download/ios')).text(), /coming soon/);

    const sm = await fetch(base + '/sitemap.xml');
    const smText = await sm.text();
    assert.equal(sm.headers.get('content-type'), 'application/xml');
    assert.ok(smText.includes('/tours/kullu-manali-tour</loc>') && smText.includes('/privacy-policy</loc>'), 'sitemap lists tours and policies');
    assert.ok(!smText.includes('/track</loc>') && !smText.includes('/enquire</loc>'), 'utility pages stay out of the sitemap');
    assert.match(await (await fetch(base + '/robots.txt')).text(), /Disallow: \/admin[\s\S]*Sitemap: https:\/\/.*\/sitemap\.xml/);
    assert.ok(site.json.settings.policies.refund.includes('Cancellation charges'), 'policy texts come from the seed');
    const old = await fetch(base + '/st_tour/kullu-manali-tour/', { redirect: 'manual' });
    assert.equal(old.status, 301); assert.equal(old.headers.get('location'), '/tours/kullu-manali-tour');
    assert.equal((await fetch(base + '/cancellation/', { redirect: 'manual' })).headers.get('location'), '/cancellation-refund-policy');
    const www = await fetch(base + '/tours', { redirect: 'manual', headers: { 'cf-visitor': '{"scheme":"http"}' } });
    assert.equal(www.status, 301, 'http visitors go to https');
    assert.equal(www.headers.get('x-frame-options'), 'SAMEORIGIN');
    process.env.SITE_HOST = 'myindiatrips.com';
    const moved = await fetch(base + '/tours/manali-4n-5d?x=1', { redirect: 'manual' });
    assert.equal(moved.status, 301, 'other names (new., www.) move to the main domain');
    assert.equal(moved.headers.get('location'), 'https://myindiatrips.com/tours/manali-4n-5d?x=1');
    assert.equal((await fetch(base + '/api/site')).status, 200, 'API still answers on old names for installed apps');
    delete process.env.SITE_HOST;

    const tour = await call('GET', '/api/tours/kullu-manali-tour');
    assert.equal(tour.json.price, 13500);
    const added = await call('GET', '/api/tours/darjeeling-gangtok-4n-5d');
    assert.equal(added.status, 200, 'tours from more-tours.json are added');
    assert.ok(added.json.itinerary.length >= 5);
    assert.ok(site.json.categories.some((c) => c.id === 'north-east'));
    const fixed = await call('GET', '/api/tours/manali-4n-5d');
    assert.equal(fixed.json.itinerary.length, 5, 'missing itineraries are filled');
    assert.equal(fixed.json.price, 4600, 'existing values are kept');
    const hr = (await call('GET', '/api/tours/haridwar-rishikesh-pilgrimage-tour-2n-3d')).json;
    assert.ok(hr.description.split(/\s+/).length > 250 && hr.itinerary.length === 3, 'a fix with a new rev runs again and extends the text');
    assert.equal((await call('GET', '/api/tours/alleppey-honeymoon-tour-3n-4d')).json.price, 0, 'typo price cleared');

    assert.equal((await call('POST', '/api/enquiries', { name: 'A', phone: 'x' })).status, 400);
    const enq = await call('POST', '/api/enquiries', { name: 'Asha', phone: '+91 98765 43210', tour: 'Manali Tour' });
    assert.equal(enq.status, 201);
    const track = await call('GET', '/api/enquiries/' + enq.json.id);
    assert.equal(track.json.status, 'new');
    assert.ok(!('phone' in track.json), 'tracking never shows the phone number');
    assert.equal((await call('POST', '/api/enquiries', { name: 'Bot', phone: '+91 1111111111', website: 'spam' })).json.id, 'MIT-THANKYOU');

    assert.equal((await call('GET', '/api/admin/data')).status, 401);
    assert.equal((await call('POST', '/api/admin/login', { password: 'nope' })).status, 401);
    const { token } = (await call('POST', '/api/admin/login', { password: 'test-password' })).json;
    assert.equal((await call('GET', '/api/admin/data', null, token + 'x')).status, 401, 'tampered token refused');

    const saved = await call('PUT', '/api/admin/tours/new-tour', { title: 'Spiti Escape', price: '12000', category: 'Himachal', published: true }, token);
    assert.equal(saved.json.slug, 'new-tour');
    assert.equal(saved.json.price, 12000);
    assert.equal((await call('GET', '/api/tours/new-tour')).json.title, 'Spiti Escape');
    await call('PUT', '/api/admin/tours/new-tour', { ...saved.json, published: false }, token);
    assert.equal((await call('GET', '/api/tours/new-tour')).status, 404, 'drafts are hidden');

    const st = await call('PUT', '/api/admin/enquiries/' + enq.json.id, { status: 'confirmed', note: 'Paid advance' }, token);
    assert.equal(st.json.status, 'confirmed');

    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64');
    const up = await call('POST', '/api/admin/upload', { data: png }, token);
    assert.equal(up.status, 201);
    assert.equal((await fetch(base + up.json.url)).status, 200);
    assert.equal((await call('POST', '/api/admin/upload', { data: Buffer.from('<svg>').toString('base64') }, token)).status, 400);

    const raw = await new Promise((ok) => require('node:http').get({ host: '127.0.0.1', port: server.address().port, path: '/uploads/%2e%2e/db.json' }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => ok(b)); }));
    assert.ok(!raw.includes('"enquiries"'), 'no path traversal');
    const db = JSON.parse(fs.readFileSync(path.join(process.env.DATA_DIR, 'db.json'), 'utf8'));
    assert.equal(db.enquiries.length, 1, 'data persisted to disk');
    // Agent-readiness: JSON-LD, page text and contact links in the first HTML, Markdown on request, Link header, MCP.
    const home = await fetch(base + '/'); const homeHtml = await home.text();
    const ld = JSON.parse(homeHtml.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
    const org = ld['@graph'].find((n) => n['@type'] === 'TravelAgency');
    assert.ok(org.sameAs.includes('https://www.facebook.com/myindiatrips1'), 'Facebook Page in sameAs');
    assert.ok(org.telephone === '+918054119059' && org.email && org.sameAs.length && org.address, 'organization node is complete');
    assert.ok(['WebSite', 'WebPage', 'ItemList'].every((t) => ld['@graph'].some((n) => n['@type'] === t)), 'several schema types');
    assert.equal(homeHtml.match(/<h1>/g)?.length, 1, 'one h1 in the first HTML');
    assert.ok(/href="tel:\+918054119059"/.test(homeHtml) && /href="mailto:/.test(homeHtml), 'tel: and mailto: links');
    assert.ok(['/contact', '/terms-and-conditions', '/privacy-policy'].every((u) => homeHtml.includes(`href="${u}"`)), 'about, contact and legal links');
    assert.ok(homeHtml.replace(/<script.*?<\/script>|<[^>]+>/gs, ' ').split(/\s+/).length > 300, 'home page text is in the HTML');
    assert.ok(homeHtml.includes('registerTool'), 'WebMCP tools registered');
    assert.match(home.headers.get('link'), /<[^>]+\/llms\.txt>; rel="describedby"/);
    const tourLd = (await (await fetch(base + '/tours/manali-4n-5d')).text()).match(/"@type":"TouristTrip".*?"offers":\{[^}]*"price":4600/);
    assert.ok(tourLd, 'tour pages describe the trip and its price');
    const md = await fetch(base + '/tours/manali-4n-5d', { headers: { Accept: 'text/markdown' } });
    assert.equal(md.headers.get('content-type'), 'text/markdown; charset=utf-8');
    const mdText = await md.text();
    assert.ok(mdText.startsWith('# ') && mdText.includes('starting at Rs 4,600*') && mdText.includes('subject to availability'), 'Markdown with price wording');
    assert.match(await (await fetch(base + '/robots.txt')).text(), /Content-Signal: .*ai-train=no/);
    const card = await (await fetch(base + '/.well-known/mcp/server-card.json')).json();
    assert.ok(card.name && card.version && card.remotes[0].url.endsWith('/mcp') && card.capabilities.tools, 'server card');
    const rpc = async (body) => (await fetch(base + '/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify(body) }));
    const init = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } })).json();
    assert.equal(init.result.protocolVersion, '2025-06-18');
    assert.equal((await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).status, 202);
    assert.equal((await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json()).result.tools.length, 3);
    const found = (await (await rpc({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'search_tours', arguments: { query: 'manali', max_nights: 4 } } })).json()).result;
    assert.ok(found.content[0].text.includes('manali-4n-5d') && !found.isError, 'search_tours');
    const bad = (await (await rpc({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'submit_enquiry', arguments: { name: 'X', phone: 'no' } } })).json()).result;
    assert.ok(bad.isError, 'enquiry validation applies to agents too');
    assert.equal((await fetch(base + '/mcp', { method: 'POST', headers: { Origin: 'https://evil.example' }, body: '{}' })).status, 403, 'other sites blocked');
    // A made-up X-Forwarded-For per request must not reset the rate limit.
    const spoofed = await Promise.all(Array.from({ length: 8 }, (_, i) => fetch(base + '/api/enquiries', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.0.0.${i}` }, body: JSON.stringify({ name: 'Ravi', phone: '+91 98765 00000' }) })));
    assert.ok(spoofed.some((r) => r.status === 429), 'spoofed addresses still hit the enquiry limit');
    // Site-wide limit per visitor (RATE_LIMIT_PER_MINUTE=200 in this test).
    const burst = await Promise.all(Array.from({ length: 220 }, () => fetch(base + '/robots.txt').then((r) => r.status)));
    assert.ok(burst.includes(429) && burst.includes(200), 'site-wide limit kicks in');
    console.log('ok');
  } catch (e) { console.error(e); process.exitCode = 1; }
  server.close();
});

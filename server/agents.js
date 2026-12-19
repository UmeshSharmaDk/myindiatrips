// For AI agents and crawlers that don't run JavaScript: structured data (JSON-LD), page text in the first HTML,
// Markdown versions of pages, an MCP server (/mcp) with its server card, and WebMCP tools for in-browser agents.
const store = require('./store');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const NAME = 'My India Trips';
// Owner's rule: every customer-facing price says "starting at" with a * and this footnote.
const PRICE_NOTE = '*Prices are subject to availability and may vary by peak and off season.';
const price = (t) => (t.price ? `starting at Rs ${t.price.toLocaleString('en-IN')}* per person` : '');
const tours = () => store.db.tours.filter((t) => t.published);
const settings = () => store.db.settings || {};
const digits = (p) => '+' + String(p || '').replace(/\D/g, '');
const sameAs = () => Object.values(settings().social || {}).filter((u) => /^https:\/\//.test(u || ''));
// Pages every agent looks for to decide whether this is a real business: about, contact and legal.
const LINKS = [['/', 'Home'], ['/tours', 'All tours'], ['/contact', 'About us & contact'], ['/enquire', 'Enquire'],
  ['/terms-and-conditions', 'Terms & Conditions'], ['/privacy-policy', 'Privacy Policy'], ['/cancellation-refund-policy', 'Cancellation & Refund Policy']];

// ---------- JSON-LD ----------
function address(a) {
  const parts = String(a || '').split(',').map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return undefined;
  return { '@type': 'PostalAddress', ...(parts.length > 2 ? { streetAddress: parts.slice(0, -2).join(', ') } : {}),
    addressLocality: parts.at(parts.length > 1 ? -2 : -1), ...(parts.length > 1 ? { addressRegion: parts.at(-1) } : {}), addressCountry: 'IN' };
}
function tourNode(t, base, org) {
  const url = `${base}/tours/${t.slug}`;
  return {
    '@type': 'TouristTrip', '@id': url + '#trip', name: t.title, url, description: t.summary || t.title,
    ...(t.image ? { image: t.image.startsWith('/') ? base + t.image : t.image } : {}),
    ...(t.duration ? { duration: t.duration } : {}), provider: { '@id': org },
    ...(t.itinerary?.length ? { itinerary: { '@type': 'ItemList', itemListElement: t.itinerary.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: d.title })) } } : {}),
    ...(t.price ? { offers: { '@type': 'Offer', price: t.price, priceCurrency: 'INR', availability: 'https://schema.org/InStock', url,
      description: 'Starting price per person. ' + PRICE_NOTE.slice(1) } } : {}),
  };
}
function jsonLd({ base, path, title, desc, tour }) {
  const s = settings(); const org = base + '/#organization'; const site = base + '/#website'; const url = base + path;
  const hero = s.heroSlides?.[0]?.image;
  const graph = [
    { '@type': 'TravelAgency', '@id': org, name: NAME, url: base + '/', logo: base + '/logo.png',
      ...(hero ? { image: hero.startsWith('/') ? base + hero : hero } : {}),
      description: 'Tour packages for Himachal (Manali, Shimla), Kashmir, Ladakh, pilgrimages and more, with pickup from Delhi and Chandigarh.',
      ...(s.phone ? { telephone: digits(s.phone) } : {}), ...(s.email ? { email: s.email } : {}), address: address(s.address),
      areaServed: 'IN', priceRange: '₹₹', sameAs: sameAs(),
      contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: digits(s.phone), email: s.email, availableLanguage: ['English', 'Hindi'] } },
    { '@type': 'WebSite', '@id': site, url: base + '/', name: NAME, publisher: { '@id': org }, inLanguage: 'en-IN',
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: base + '/tours?q={search_term_string}' }, 'query-input': 'required name=search_term_string' } },
    { '@type': path === '/contact' ? 'ContactPage' : 'WebPage', '@id': url + '#webpage', url, name: title, description: desc,
      isPartOf: { '@id': site }, about: { '@id': org } },
  ];
  if (tour) {
    graph.push(tourNode(tour, base, org), { '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ['Tours', '/tours'], [tour.title, path]]
      .map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: base + u })) });
  } else if (path === '/' || path === '/tours') {
    const list = path === '/' ? featured() : tours();
    graph.push({ '@type': 'ItemList', name: path === '/' ? 'Featured tours' : 'All tour packages',
      itemListElement: list.map((t, i) => ({ '@type': 'ListItem', position: i + 1, url: `${base}/tours/${t.slug}`, name: t.title })) });
  }
  // "</" can't end the script early: JSON allows "<\/".
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
}
const featured = () => { const all = tours(); return [...all.filter((t) => t.featured), ...all.filter((t) => !t.featured && t.price)].slice(0, 12); };

// ---------- page content as Markdown (served for Accept: text/markdown, and turned into the first HTML) ----------
function contactLines() {
  const s = settings();
  return [s.phone && `Phone / WhatsApp: ${s.phone} (https://wa.me/${s.whatsapp || digits(s.phone).slice(1)})`, s.email && `Email: ${s.email}`,
    s.address && `Office: ${s.address}`, 'Pickup: Delhi and Chandigarh (airport, railway station or bus stand)'].filter(Boolean);
}
function tourLine(t, base) { return `- [${t.title}](${base}/tours/${t.slug}): ${[t.duration, t.location, price(t)].filter(Boolean).join(', ')}`; }
// Returns { title, blocks } where blocks are Markdown paragraphs/lists; null when the page has no text of its own (admin).
function pageText(path, base, { title, desc, tour, policy }) {
  const s = settings(); const out = [];
  if (tour) {
    out.push(`# ${tour.title}`, [tour.duration, tour.location, price(tour)].filter(Boolean).join(' · '), tour.summary);
    if (tour.description) out.push(tour.description.slice(0, 6000));
    if (tour.highlights?.length) out.push('## Highlights', tour.highlights.map((h) => `- ${h}`).join('\n'));
    if (tour.itinerary?.length) out.push('## Itinerary', ...tour.itinerary.map((d, i) => `### Day ${i + 1}: ${d.title.replace(/^day\s*\d+\s*[:.-]?\s*/i, '')}\n\n${d.details}`));
    if (tour.included?.length) out.push('## Included', tour.included.map((h) => `- ${h}`).join('\n'));
    if (tour.excluded?.length) out.push('## Not included', tour.excluded.map((h) => `- ${h}`).join('\n'));
    out.push(`[Enquire about this tour](${base}/enquire?tour=${encodeURIComponent(tour.title)})`);
  } else if (policy) {
    out.push(`# ${policy[1]}`, String(s.policies?.[policy[0]] || ''));
  } else if (path === '/') {
    out.push(`# ${NAME}: Himachal, Kashmir & Ladakh Tour Packages`, s.heroText || desc,
      `${NAME} is a travel agency in ${s.address || 'Himachal Pradesh'} running tours across India: Manali, Shimla, Kashmir, Ladakh, pilgrimages, honeymoons and weekend trips, with pickup from Delhi and Chandigarh. Core Himachal tours include free breakfast and dinner.`,
      '## Featured tours', featured().map((t) => tourLine(t, base)).join('\n'));
    if (s.whyUs?.length) out.push(`## Why choose ${NAME}`, s.whyUs.map((w) => `- ${w}`).join('\n'));
  } else if (path === '/tours') {
    out.push('# All Tour Packages', desc, tours().map((t) => tourLine(t, base)).join('\n'));
  } else if (path === '/contact') {
    out.push(`# About ${NAME} & Contact`, `${NAME} plans and runs tour packages across India from ${s.address || 'Himachal Pradesh'}, with pickup from Delhi and Chandigarh. Booking terms: see the Terms & Conditions and Cancellation & Refund Policy.`);
  } else {
    out.push(`# ${title.replace(/\s*\|.*$/, '')}`, desc);
  }
  if (tour?.price || path === '/' || path === '/tours') out.push(PRICE_NOTE);
  out.push('## Contact', contactLines().map((l) => `- ${l}`).join('\n'));
  out.push('## Pages', LINKS.map(([u, n]) => `- [${n}](${base}${u})`).join('\n'));
  return out.filter(Boolean);
}
const markdown = (path, base, info) => pageText(path, base, info).join('\n\n') + '\n';

// Minimal Markdown -> HTML for the blocks above (headings, lists, links, paragraphs). Text is escaped first.
function inline(s) {
  return esc(s).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${u}">${t}</a>`)
    .replace(/(^|[\s(])(https:\/\/wa\.me\/\d+)/g, '$1<a href="$2">$2</a>');
}
function toHtml(blocks) {
  return blocks.map((b) => {
    if (/^### /.test(b)) { const [h, ...rest] = b.split('\n\n'); return `<h3>${inline(h.slice(4))}</h3>${rest.map((p) => `<p>${inline(p)}</p>`).join('')}`; }
    if (/^#{1,2} /.test(b)) { const n = b.match(/^#+/)[0].length; return `<h${n}>${inline(b.slice(n + 1))}</h${n}>`; }
    if (/^- /.test(b)) return `<ul>${b.split('\n').map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    return b.split(/\n{2,}/).map((p) => `<p>${inline(p).replace(/\n/g, '<br>')}</p>`).join('');
  }).join('');
}
// Machine-readable contact links (tel:, mailto:) plus the page's text, inside #root: React replaces it once the app starts.
function prerender(path, base, info) {
  const s = settings(); const blocks = pageText(path, base, info);
  const contact = [s.phone && `<a href="tel:${digits(s.phone)}">${esc(s.phone)}</a>`, s.email && `<a href="mailto:${esc(s.email)}">${esc(s.email)}</a>`,
    s.whatsapp && `<a href="https://wa.me/${esc(s.whatsapp)}">WhatsApp</a>`].filter(Boolean).join(' · ');
  return `<div id="prerender" style="flex:1;overflow:auto;font:16px/1.6 Poppins,system-ui,sans-serif;color:#1d2433;padding:24px;max-width:960px;margin:0 auto">`
    + `<header><a href="/" style="font-weight:800;color:#0d3b7a;text-decoration:none">${NAME}</a> · ${contact}</header>`
    + `<nav aria-label="Main">${LINKS.map(([u, n]) => `<a href="${u}">${esc(n)}</a>`).join(' | ')}</nav>`
    + `<main>${toHtml(blocks.slice(0, blocks.lastIndexOf('## Contact')))}</main>`
    + `<footer><p>${contactLines().map(inline).join('<br>')}</p><p>${LINKS.map(([u, n]) => `<a href="${u}">${esc(n)}</a>`).join(' | ')}</p></footer></div>`;
}

// ---------- MCP server (Streamable HTTP, stateless JSON responses) ----------
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const VERSION = '1.0.0';
const TOOLS = [
  { name: 'search_tours', title: 'Search tour packages', annotations: { readOnlyHint: true },
    description: 'Search My India Trips tour packages by place, theme or text (e.g. "Manali", "honeymoon", "Kashmir"). Returns name, length, starting price and link.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Place, theme or words to look for; empty lists all tours' },
      max_nights: { type: 'integer', minimum: 1, description: 'Only tours of at most this many nights' } } } },
  { name: 'get_tour', title: 'Tour details', annotations: { readOnlyHint: true },
    description: 'Full details of one tour: day-by-day itinerary, highlights, what is included and the starting price. Use a slug from search_tours.',
    inputSchema: { type: 'object', properties: { slug: { type: 'string', description: 'Tour slug, e.g. manali-4n-5d' } }, required: ['slug'] } },
  { name: 'submit_enquiry', title: 'Send a booking enquiry', annotations: { readOnlyHint: false, destructiveHint: false },
    description: 'Send a tour enquiry to My India Trips on the traveller\'s behalf, only with their consent. The team replies by WhatsApp or phone. Returns an enquiry ID to track it at /track.',
    inputSchema: { type: 'object', required: ['name', 'phone'], properties: { name: { type: 'string' }, phone: { type: 'string', description: 'With country code, e.g. +91 98765 43210' },
      email: { type: 'string' }, tour: { type: 'string', description: 'Tour name or slug' }, travelDate: { type: 'string' }, people: { type: 'string' }, message: { type: 'string' } } } },
];
const nights = (d) => Number(String(d).match(/(\d+)\s*n/i)?.[1]) || 0;
function searchTours({ query = '', max_nights } = {}) {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  const cats = Object.fromEntries((store.db.categories || []).map((c) => [c.id, c.name]));
  return tours().filter((t) => {
    const hay = [t.title, t.location, t.summary, t.category, cats[t.category], ...(t.highlights || [])].join(' ').toLowerCase();
    return words.every((w) => hay.includes(w)) && (!max_nights || (nights(t.duration) && nights(t.duration) <= max_nights));
  });
}
async function callTool(name, args, base, createEnquiry, req) {
  if (name === 'search_tours') {
    const list = searchTours(args);
    return list.length ? `${list.length} tours:\n` + list.slice(0, 40).map((t) => tourLine(t, base) + ` (slug: ${t.slug})`).join('\n') + `\n\n${PRICE_NOTE}` : 'No tours match. Try a broader search, or call with no query to list all.';
  }
  if (name === 'get_tour') {
    const t = tours().find((x) => x.slug === String(args?.slug || ''));
    if (!t) throw Object.assign(new Error('No published tour with that slug. Use search_tours first.'), { tool: true });
    return markdown('/tours/' + t.slug, base, { tour: t, title: t.title, desc: t.summary });
  }
  if (name === 'submit_enquiry') {
    const r = createEnquiry(args || {}, req);
    if (r.error) throw Object.assign(new Error(r.error), { tool: true });
    return `Enquiry sent. ID: ${r.id}. Track it at ${base}/track. The My India Trips team will reply on WhatsApp or by phone.`;
  }
  throw Object.assign(new Error('Unknown tool: ' + name), { code: -32602 });
}
// One JSON-RPC message in, one response out (null for notifications).
async function rpc(msg, base, createEnquiry, req) {
  const { id, method, params } = msg || {};
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return err(-32600, 'Invalid request');
  if (id === undefined) return null; // notification (e.g. notifications/initialized)
  if (method === 'initialize') {
    const v = PROTOCOLS.includes(params?.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
    return ok({ protocolVersion: v, capabilities: { tools: {} }, serverInfo: { name: 'myindiatrips', title: NAME, version: VERSION },
      instructions: 'Find and compare My India Trips tour packages and send booking enquiries. Prices are starting prices per person and vary by season.' });
  }
  if (method === 'ping') return ok({});
  if (method === 'tools/list') return ok({ tools: TOOLS });
  if (method === 'tools/call') {
    try { return ok({ content: [{ type: 'text', text: await callTool(params?.name, params?.arguments, base, createEnquiry, req) }] }); }
    catch (e) { return e.tool ? ok({ content: [{ type: 'text', text: e.message }], isError: true }) : err(e.code || -32603, e.message); }
  }
  return err(-32601, 'Method not found: ' + method);
}
const serverCard = (base) => ({
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  name: 'com.myindiatrips/tours', version: VERSION, title: NAME,
  description: 'Search My India Trips tour packages, read itineraries and send booking enquiries.',
  websiteUrl: base + '/', icons: [{ src: base + '/logo.png', mimeType: 'image/png' }],
  remotes: [{ type: 'streamable-http', url: base + '/mcp', supportedProtocolVersions: PROTOCOLS }],
  // Not part of the v1 card schema (tools are listed live with tools/list); kept for scanners that look for it.
  capabilities: { tools: { listChanged: false } },
});
const aiCatalog = (base) => ({ specVersion: '1.0', entries: [{ identifier: 'urn:air:myindiatrips.com:mcp:tours', type: 'application/mcp-server-card+json', url: base + '/.well-known/mcp/server-card.json' }] });

// ---------- WebMCP: the same tools for agents running inside the visitor's browser ----------
const WEBMCP = `<script>(function(){var mc=document.modelContext||navigator.modelContext;if(!mc||!mc.registerTool)return;
function call(name,args){return fetch('/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream'},
body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name:name,arguments:args||{}}})}).then(function(r){return r.json()})
.then(function(j){return j.error?j.error.message:j.result.content[0].text})}
${JSON.stringify(TOOLS.map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations: { readOnlyHint: annotations.readOnlyHint, ...(annotations.readOnlyHint ? {} : { consequentialHint: true }) } })))}
.forEach(function(t){t.execute=function(a){return call(t.name,a)};try{var p=mc.registerTool(t);if(p&&p.catch)p.catch(function(){})}catch(e){}})})();</script>`;

module.exports = { jsonLd, markdown, prerender, rpc, serverCard, aiCatalog, WEBMCP, PRICE_NOTE, price };

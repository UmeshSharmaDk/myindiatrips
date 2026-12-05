"""Builds data/seed.json from the static copy of the old WordPress site.

Usage: python3 -I tools/import-wp-tours.py <path to old site/> data/seed.json
Run once; after that the admin panel owns the data.
"""
import json, re, sys, pathlib, html
from bs4 import BeautifulSoup

site, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
UP = 'https://myindiatrips.com/wp-content/uploads/'

def clean(t): return re.sub(r'\s+', ' ', html.unescape(t or '')).strip()
def money(t):
    d = re.sub(r'[^\d]', '', t or '')
    return int(d) if d else 0

CATS = [('pilgrimage', r'yatra|dham|pilgrim|vaishno|hemkund|badri|haridwar'),
        ('honeymoon', r'honeymoon|romantic|houseboat'),
        ('weekend', r'weekend'),
        ('kashmir-ladakh', r'kashmir|ladakh|leh'),
        ('himachal', r'manali|shimla|himachal|jibhi|tirthan|dalhousie|dharamshala|kasauli|spiti|kullu'),
        ('uttarakhand', r'nainital|mussoorie|kumaon|garhwal|rishikesh|corbett|lansdowne|ranikhet'),
        ('south', r'kerala|goa|south|udupi|uddupi|alleppey|karnataka'),
        ('rajasthan', r'rajasthan|jaipur|udaipur|golden triangle|agra')]

tours = []
for f in sorted((site / 'st_tour').glob('*/index.html')):
    slug = f.parent.name
    soup = BeautifulSoup(f.read_text(encoding='utf-8'), 'html.parser')
    h1 = soup.find('h1')
    title = clean(h1.get_text()) if h1 else slug
    # The booking box lists the regular price first, then the sale price.
    raw = f.read_text(encoding='utf-8')
    amounts = [money(a) for a in re.findall(r'(?:₹|&#8377;)\s*([\d,]+)', raw)[:2]] + [0, 0]
    regular, sale = amounts[0], amounts[1]
    if not sale: sale, regular = regular, 0
    if regular <= sale: regular = 0
    dur = ''
    for item in soup.select('.item'):
        name = item.select_one('.name')
        if name and clean(name.get_text()).lower() == 'duration':
            v = item.select_one('.value'); dur = clean(v.get_text()) if v else ''
    addr = soup.select_one('.st-address')
    desc = soup.select_one('#st-description')
    about = ''
    if desc:
        for h in desc.find_all('h2'): h.decompose()
        about = '\n\n'.join(clean(p.get_text()) for p in desc.find_all('p') if clean(p.get_text()))
    hl = [clean(li.get_text()) for li in soup.select('.st-highlight li')]
    inc = [clean(li.get_text()) for li in soup.select('.st-inexclude ul.include li')]
    exc = [clean(li.get_text()) for li in soup.select('.st-inexclude ul.exclude li')]
    days, seen = [], set()
    for it in soup.select('.st-program-list .accordion-item'):
        b = it.select_one('.accordion-button'); body = it.select_one('.accordion-body')
        t = clean(b.get_text()) if b else ''
        if not t or t in seen: continue
        seen.add(t)
        days.append({'title': t, 'details': clean(body.get_text(' ')) if body else ''})
    imgs = []
    for im in soup.find_all(['img', 'a']):
        for attr in ('src', 'data-src', 'href'):
            u = im.get(attr) or ''
            if u.startswith(UP) and re.search(r'\.(jpe?g|png|webp)$', u, re.I) and not re.search(r'-\d+x\d+\.|logo', u) and u not in imgs:
                imgs.append(u)
    hay = (slug + ' ' + title).lower()
    cat = next((c for c, rx in CATS if re.search(rx, hay)), 'other')
    tours.append({'slug': slug, 'title': title, 'category': cat, 'duration': dur,
                  'location': clean(addr.get_text()) if addr else '', 'price': sale, 'regularPrice': regular,
                  'image': imgs[0] if imgs else '', 'gallery': imgs[1:9], 'summary': about.split('\n\n')[0] if about else '',
                  'description': about, 'highlights': hl, 'included': inc, 'excluded': exc, 'itinerary': days,
                  'published': True, 'featured': False})

# Core tours the business sells most (owner's price list, Oct 2026).
core = [('manali-4n-5d', 'Manali Tour', '4 Nights / 5 Days', 4600), ('manali-5n-6d', 'Manali Tour', '5 Nights / 6 Days', 5600),
        ('shimla-manali-5n-6d', 'Shimla + Manali', '5 Nights / 6 Days', 9500)]
for i, (slug, title, dur, price) in enumerate(core):
    tours.insert(i, {'slug': slug, 'title': title, 'category': 'himachal', 'duration': dur, 'location': 'Himachal Pradesh',
                     'price': price, 'regularPrice': 0, 'image': '', 'gallery': [], 'summary': 'Free breakfast and dinner. Pickup from Delhi or Chandigarh.',
                     'description': 'Free breakfast and dinner. Pickup from Delhi or Chandigarh (airport, railway station or bus stand).',
                     'highlights': [], 'included': ['Breakfast', 'Dinner', 'Hotel stay', 'Pickup and drop'], 'excluded': [], 'itinerary': [],
                     'published': True, 'featured': True})

seed = {'tours': tours, 'categories': [{'id': c, 'name': n} for c, n in [
            ('himachal', 'Himachal'), ('kashmir-ladakh', 'Kashmir & Ladakh'), ('honeymoon', 'Honeymoon'), ('pilgrimage', 'Pilgrimage'),
            ('weekend', 'Weekend'), ('uttarakhand', 'Uttarakhand'), ('south', 'South India'), ('rajasthan', 'Rajasthan'), ('other', 'More tours')]]}
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(seed, ensure_ascii=False, indent=1))
print(len(tours), 'tours;', sum(1 for t in tours if not t['price']), 'without price;', sum(1 for t in tours if not t['image']), 'without image')

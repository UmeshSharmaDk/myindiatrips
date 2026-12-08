import { useState, type ReactNode } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAdmin } from '@/lib/admin';
import { Button, T, useNarrow } from '@/components/ui';
import { waLink } from '@/lib/api';
import { C } from '@/lib/theme';
import type { Enquiry, Tour } from '@/lib/types';

const DAY = 864e5;
const ORANGE = '#f07c0c';
const STATUS: Record<Enquiry['status'], { label: string; color: string }> = {
  new: { label: 'New', color: ORANGE },
  contacted: { label: 'Contacted', color: C.blue },
  confirmed: { label: 'Confirmed', color: '#1d8a4c' },
  closed: { label: 'Closed', color: '#8a96ab' },
};

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 6e4));
  return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
const phone91 = (p: string) => (p.startsWith('+') || p.replace(/\D/g, '').length > 10 ? p : '91' + p);

/** What a published package is missing that visitors would notice. */
const gaps = (t: Tour) => [
  !t.image && 'no photo', !t.price && 'no price', !t.itinerary.length && 'no itinerary', !t.summary && 'no summary',
].filter(Boolean) as string[];

const Card = ({ title, icon, right, children, style }: { title: string; icon: string; right?: ReactNode; children: ReactNode; style?: object }) => (
  <View style={[s.card, style]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={s.cardIcon}><Ionicons name={icon as never} size={16} color={C.navy} /></View>
      <T w="semi" style={{ fontSize: 16, flex: 1 }}>{title}</T>
      {right}
    </View>
    {children}
  </View>
);

const More = ({ href, label }: { href: Href; label: string }) => (
  <Link href={href}><T w="medium" style={{ color: C.orangeText, fontSize: 13 }}>{label} →</T></Link>
);

function Kpi({ icon, value, label, hint, accent }: { icon: string; value: string | number; label: string; hint: string; accent?: boolean }) {
  return (
    <View style={[s.kpi, accent && { backgroundColor: C.navy }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T w="medium" style={{ color: accent ? '#c9d8f0' : C.muted, fontSize: 13 }}>{label}</T>
        <Ionicons name={icon as never} size={20} color={accent ? ORANGE : C.blue} />
      </View>
      <T w="bold" style={{ fontSize: 32, lineHeight: 40, color: accent ? C.white : C.navy }}>{value}</T>
      <T style={{ fontSize: 12, lineHeight: 17, color: accent ? '#dbe5f5' : C.muted }}>{hint}</T>
    </View>
  );
}

/** Enquiries per day, last 14 days. Tap or hover a bar for its number. */
function DailyChart({ enquiries }: { enquiries: Enquiry[] }) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const start = +today - (13 - i) * DAY;
    return { start, n: enquiries.filter((e) => +new Date(e.createdAt) >= start && +new Date(e.createdAt) < start + DAY).length };
  });
  const max = Math.max(1, ...days.map((d) => d.n));
  const total = days.reduce((a, d) => a + d.n, 0);
  const [pick, setPick] = useState<number | null>(null);
  const label = (d: { start: number }) => new Date(d.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const shown = pick === null ? null : days[pick];
  return (
    <View style={{ gap: 8 }}>
      <T style={{ color: C.muted, fontSize: 13 }}>
        {shown ? `${label(shown)}: ${shown.n} ${shown.n === 1 ? 'enquiry' : 'enquiries'}` : `${total} in the last 14 days`}
      </T>
      <View style={{ height: 130, flexDirection: 'row', alignItems: 'flex-end', gap: 4, borderBottomWidth: 1, borderBottomColor: C.line }}
        accessibilityLabel={`Enquiries per day: ${days.map((d) => `${label(d)} ${d.n}`).join(', ')}`}>
        {days.map((d, i) => (
          <Pressable key={d.start} onPress={() => setPick(pick === i ? null : i)} onHoverIn={() => setPick(i)} onHoverOut={() => setPick(null)}
            style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }}>
            <View style={{ height: d.n ? Math.max(6, (d.n / max) * 120) : 2, backgroundColor: d.n ? (pick === i ? C.navy : ORANGE) : C.line, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T style={s.axis}>{label(days[0])}</T><T style={s.axis}>{label(days[7])}</T><T style={s.axis}>Today</T>
      </View>
    </View>
  );
}

export default function Dashboard() {
  const { data, reload } = useAdmin();
  const narrow = useNarrow();
  if (!data) return null;
  const { enquiries: enq, tours } = data;
  const now = Date.now();
  const within = (e: Enquiry, from: number, to = 0) => { const t = now - +new Date(e.createdAt); return t < from * DAY && t >= to * DAY; };

  const fresh = enq.filter((e) => e.status === 'new').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const week = enq.filter((e) => within(e, 7)).length;
  const lastWeek = enq.filter((e) => within(e, 14, 7)).length;
  const confirmed = enq.filter((e) => e.status === 'confirmed').length;
  const live = tours.filter((t) => t.published);
  const toFix = live.map((t) => ({ t, g: gaps(t) })).filter((x) => x.g.length);
  const asked = Object.entries(enq.filter((e) => e.tour && within(e, 90)).reduce<Record<string, number>>((a, e) => ({ ...a, [e.tour]: (a[e.tour] || 0) + 1 }), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 5);
  const byCat = data.categories.map((c) => ({ ...c, n: live.filter((t) => t.category === c.id).length })).filter((c) => c.n);
  const hour = new Date().getHours();
  const half = { flexBasis: 340, flexGrow: 1, minWidth: 0 };

  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <View>
          <T style={{ color: C.muted }}>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</T>
          <T w="bold" accessibilityRole="header" style={{ fontSize: narrow ? 23 : 28, lineHeight: narrow ? 30 : 36 }}>
            Good {hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}
          </T>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button kind="outline" label="Refresh" onPress={reload} style={s.smallBtn} textStyle={{ fontSize: 14 }} />
          <Button label="+ New package" href="/admin/tour/new" style={s.smallBtn} textStyle={{ fontSize: 14 }} />
        </View>
      </View>

      {/* What needs doing right now */}
      <View style={s.banner}>
        <Ionicons name={fresh.length ? 'notifications' : 'checkmark-circle'} size={28} color={ORANGE} />
        <View style={{ flex: 1, minWidth: 180 }}>
          <T w="semi" style={{ color: C.white, fontSize: 17 }}>
            {fresh.length ? `${fresh.length} ${fresh.length === 1 ? 'enquiry is' : 'enquiries are'} waiting for a reply` : 'All enquiries answered'}
          </T>
          <T style={{ color: '#c9d8f0', fontSize: 13 }}>
            {fresh.length ? `Oldest came in ${ago(fresh[0].createdAt)}. Quick replies win bookings.` : 'New website and app enquiries show up here.'}
          </T>
        </View>
        {fresh.length ? <Button label="Reply now" href="/admin/enquiries" style={s.smallBtn} textStyle={{ fontSize: 14 }} /> : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Kpi accent icon="mail-unread" value={fresh.length} label="Waiting for reply" hint={fresh.length ? `Oldest ${ago(fresh[0].createdAt)}` : 'Nothing pending'} />
        <Kpi icon="trending-up" value={week} label="Enquiries this week" hint={`${lastWeek} the week before`} />
        <Kpi icon="checkmark-done" value={confirmed} label="Confirmed bookings"
          hint={enq.length ? `${Math.round((confirmed / enq.length) * 100)}% of ${enq.length} enquiries` : 'No enquiries yet'} />
        <Kpi icon="map" value={live.length} label="Live packages" hint={`${tours.length - live.length} drafts · ${tours.filter((t) => t.featured).length} on home page`} />
      </View>

      <View style={s.grid}>
        <Card title="Enquiries per day" icon="bar-chart" style={{ flexBasis: 420, flexGrow: 2, minWidth: 0 }}>
          <DailyChart enquiries={enq} />
        </Card>
        <Card title="Enquiry status" icon="funnel" style={half} right={<More href="/admin/enquiries" label="All" />}>
          {(Object.keys(STATUS) as Enquiry['status'][]).map((k) => {
            const n = enq.filter((e) => e.status === k).length;
            return (
              <View key={k} style={{ gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T style={{ fontSize: 14 }}>{STATUS[k].label}</T><T w="semi" style={{ fontSize: 14 }}>{n}</T>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: C.soft, overflow: 'hidden' }}>
                  <View style={{ width: `${enq.length ? (n / enq.length) * 100 : 0}%`, height: '100%', borderRadius: 4, backgroundColor: STATUS[k].color }} />
                </View>
              </View>
            );
          })}
        </Card>
      </View>

      <View style={s.grid}>
        <Card title="Waiting for reply" icon="time" style={half} right={<More href="/admin/enquiries" label="Open" />}>
          {fresh.slice(0, 6).map((e) => (
            <View key={e.id} style={s.row}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T w="semi" numberOfLines={1}>{e.name}</T>
                <T numberOfLines={1} style={{ color: C.muted, fontSize: 13 }}>
                  {[e.tour || 'No tour picked', e.people && `${e.people} people`, ago(e.createdAt)].filter(Boolean).join(' · ')}
                </T>
              </View>
              <Pressable accessibilityRole="link" accessibilityLabel={`WhatsApp ${e.name}`} style={[s.round, { backgroundColor: '#1a8f4c' }]}
                onPress={() => Linking.openURL(waLink(phone91(e.phone), `Hi ${e.name}, thanks for your enquiry ${e.id} with My India Trips.`))}>
                <Ionicons name="logo-whatsapp" size={18} color={C.white} />
              </Pressable>
              <Pressable accessibilityRole="link" accessibilityLabel={`Call ${e.name}`} style={[s.round, { backgroundColor: C.navy }]}
                onPress={() => Linking.openURL('tel:' + e.phone.replace(/\s/g, ''))}>
                <Ionicons name="call" size={16} color={C.white} />
              </Pressable>
            </View>
          ))}
          {!fresh.length ? <T style={{ color: C.muted }}>No one is waiting. Nice.</T> : null}
        </Card>
        <Card title="Most asked-for tours" icon="flame" style={half}>
          <T style={{ color: C.muted, fontSize: 12, marginTop: -6 }}>From enquiries in the last 90 days</T>
          {asked.map(([tour, n], i) => (
            <View key={tour} style={s.row}>
              <T w="bold" style={{ color: ORANGE, width: 20 }}>{i + 1}</T>
              <T numberOfLines={1} style={{ flex: 1 }}>{tour}</T>
              <T w="semi">{n}</T>
            </View>
          ))}
          {!asked.length ? <T style={{ color: C.muted }}>Shows up once enquiries name a tour.</T> : null}
        </Card>
      </View>

      <View style={s.grid}>
        <Card title={`Packages to improve (${toFix.length})`} icon="construct" style={half} right={<More href="/admin/tours" label="All packages" />}>
          <T style={{ color: C.muted, fontSize: 12, marginTop: -6 }}>Live packages missing something visitors look for</T>
          {toFix.slice(0, 6).map(({ t, g }) => (
            <Link key={t.slug} href={`/admin/tour/${t.slug}`} asChild>
              <Pressable accessibilityRole="link" style={s.row}>
                <T numberOfLines={1} style={{ flex: 1 }}>{t.title}</T>
                <T style={{ color: C.orangeText, fontSize: 12 }}>{g.join(', ')}</T>
                <Ionicons name="chevron-forward" size={16} color={C.muted} />
              </Pressable>
            </Link>
          ))}
          {toFix.length > 6 ? <T style={{ color: C.muted, fontSize: 13 }}>and {toFix.length - 6} more</T> : null}
          {!toFix.length ? <T style={{ color: C.muted }}>Every live package has a photo, price, itinerary and summary.</T> : null}
        </Card>
        <Card title="Live packages by category" icon="albums" style={half}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {byCat.map((c) => (
              <View key={c.id} style={s.pill}>
                <T style={{ fontSize: 13 }}>{c.name}</T>
                <View style={s.pillN}><T w="bold" style={{ color: C.white, fontSize: 12, lineHeight: 16 }}>{c.n}</T></View>
              </View>
            ))}
          </View>
        </Card>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 16, padding: 18, gap: 12, borderWidth: 1, borderColor: C.line },
  cardIcon: { width: 30, height: 30, borderRadius: 8, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start' },
  kpi: { backgroundColor: C.white, borderRadius: 16, padding: 16, gap: 2, flexBasis: 200, flexGrow: 1, borderWidth: 1, borderColor: C.line },
  banner: { backgroundColor: C.navy, borderRadius: 16, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, flexWrap: 'wrap', borderLeftWidth: 5, borderLeftColor: ORANGE },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  smallBtn: { minHeight: 40, paddingHorizontal: 16 },
  axis: { fontSize: 11, lineHeight: 14, color: C.muted },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 12, paddingRight: 4, paddingVertical: 4, borderRadius: 999, backgroundColor: C.soft },
  pillN: { backgroundColor: C.navy, borderRadius: 999, minWidth: 24, paddingHorizontal: 6, alignItems: 'center' },
});

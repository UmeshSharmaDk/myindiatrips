import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Linking, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { C } from '@/lib/theme';
import { api, rupees, waLink } from '@/lib/api';
import { useSite } from '@/lib/site';
import type { Settings, TourCard as Card } from '@/lib/types';
import { Button, Field, Photo, Skeleton, T, useNarrow } from './ui';
import { Reveal, Tilt, useScrollY } from './motion';

export function TourCard({ t, catName, delay = 0, width }: { t: Card; catName?: string; delay?: number; width?: number }) {
  const router = useRouter();
  return (
    <Reveal kind="tilt" delay={delay} style={width ? { width } : { flexGrow: 1, flexBasis: 260, maxWidth: 400 }}>
      <Tilt onPress={() => router.push(`/tours/${t.slug}`)} accessibilityLabel={`${t.title}, ${t.duration}`} style={{ borderRadius: 14 }}>
        <View style={s.card}>
          <View>
            {t.image ? <Photo uri={t.image} width={width || 400} style={{ width: '100%', height: 170 }} />
              : <View style={{ height: 170, backgroundColor: C.soft }} />}
            {catName ? <View style={s.badge}><T w="semi" style={{ fontSize: 12, color: C.navy, lineHeight: 16 }}>{catName}</T></View> : null}
            {t.regularPrice > t.price && t.price ? (
              <View style={[s.badge, { left: 'auto', right: 12, backgroundColor: C.orange }]}>
                <T w="semi" style={{ fontSize: 12, color: C.white, lineHeight: 16 }}>{Math.round((1 - t.price / t.regularPrice) * 100)}% off</T>
              </View>
            ) : null}
          </View>
          <View style={{ padding: 16, gap: 4, flex: 1 }}>
            <T w="semi" numberOfLines={2} style={{ fontSize: 17, lineHeight: 24 }}>{t.title}</T>
            <T style={{ fontSize: 14, color: C.muted }}>{t.duration || ' '}</T>
            <View style={{ marginTop: 4 }}><Price t={t} size={22} /></View>
            <T w="semi" style={{ marginTop: 'auto', paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, textAlign: 'center', color: C.blue, fontSize: 14 }}>View Details  →</T>
          </View>
        </View>
      </Tilt>
    </Reveal>
  );
}

const Price = ({ t, size }: { t: Card; size: number }) => t.price ? (
  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5, flexWrap: 'wrap' }}>
    <T w="bold" style={{ fontSize: size, lineHeight: size + 6, color: C.orangeText }}>{rupees(t.price)}</T>
    {t.regularPrice > t.price ? <T style={{ fontSize: 12, color: C.muted, textDecorationLine: 'line-through' }}>{rupees(t.regularPrice)}</T> : null}
    <T style={{ fontSize: 12, color: C.muted }}>per person</T>
  </View>
) : <T w="semi" style={{ fontSize: 14, color: C.orangeText }}>Price on request</T>;

/** Phone list row: photo on the left, details on the right, so more tours fit on screen. */
function TourRow({ t, catName, delay }: { t: Card; catName?: string; delay: number }) {
  const router = useRouter();
  return (
    <Reveal delay={delay}>
      <Pressable onPress={() => router.push(`/tours/${t.slug}`)} accessibilityRole="link" accessibilityLabel={`${t.title}, ${t.duration}`}
        style={({ pressed }) => [s.row, pressed && { transform: [{ scale: 0.98 }] }]}>
        <View style={{ width: 118, backgroundColor: C.soft }}>
          {t.image ? <Photo uri={t.image} width={118} style={StyleSheet.absoluteFill} /> : null}
          {t.regularPrice > t.price && t.price ? (
            <View style={[s.badge, { top: 8, left: 8, backgroundColor: C.orange, paddingHorizontal: 7 }]}>
              <T w="semi" style={{ fontSize: 11, color: C.white, lineHeight: 15 }}>{Math.round((1 - t.price / t.regularPrice) * 100)}% off</T>
            </View>
          ) : null}
        </View>
        <View style={{ flex: 1, padding: 12, gap: 2 }}>
          {catName ? <T w="semi" style={{ fontSize: 11, lineHeight: 15, color: C.blue, textTransform: 'uppercase', letterSpacing: 0.5 }}>{catName}</T> : null}
          <T w="semi" numberOfLines={2} style={{ fontSize: 15, lineHeight: 21 }}>{t.title}</T>
          <T style={{ fontSize: 13, lineHeight: 18, color: C.muted }}>{t.duration || ' '}</T>
          <View style={{ marginTop: 'auto', paddingTop: 4 }}><Price t={t} size={18} /></View>
        </View>
      </Pressable>
    </Reveal>
  );
}

/** Stand-in for the tour list while it loads: the shape of the rows (phones) or cards. */
export function TourListSkeleton({ count = 4 }: { count?: number }) {
  const narrow = useNarrow();
  const items = Array.from({ length: count }, (_, i) => narrow ? (
    <View key={i} style={s.row}>
      <Skeleton style={{ width: 118, borderRadius: 0 }} />
      <View style={{ flex: 1, padding: 12, gap: 8 }}>
        <Skeleton style={{ height: 11, width: '35%' }} />
        <Skeleton style={{ height: 16, width: '90%' }} />
        <Skeleton style={{ height: 13, width: '45%' }} />
        <Skeleton style={{ height: 18, width: '55%', marginTop: 'auto' }} />
      </View>
    </View>
  ) : (
    <View key={i} style={[s.card, { flexGrow: 1, flexBasis: 260, maxWidth: 400, minHeight: 330, flex: undefined }]}>
      <Skeleton style={{ height: 170, borderRadius: 0 }} />
      <View style={{ padding: 16, gap: 10 }}>
        <Skeleton style={{ height: 18, width: '85%' }} />
        <Skeleton style={{ height: 14, width: '40%' }} />
        <Skeleton style={{ height: 22, width: '50%' }} />
      </View>
    </View>
  ));
  return <View accessibilityLabel="Loading tours" style={narrow ? { gap: 12 } : { flexDirection: 'row', flexWrap: 'wrap', gap: 20, justifyContent: 'center' }}>{items}</View>;
}

const PAGE = 10;

/** Wide screens: card grid. Phones: compact list. */
export function TourGrid({ tours, catName }: { tours: Card[]; catName?: (id: string) => string | undefined }) {
  // Phones get the list a screenful at a time: the next batch mounts when the end comes into view,
  // so a tab with 89 tours doesn't build 89 rows and decode 89 photos up front.
  const [n, setN] = useState(PAGE);
  useEffect(() => setN(PAGE), [tours]);
  if (useNarrow()) {
    return (
      <View style={{ gap: 12 }}>
        {tours.slice(0, n).map((t, i) => <TourRow key={t.slug} t={t} catName={catName?.(t.category)} delay={(i % 4) * 60} />)}
        {n < tours.length ? <Reveal key={n} onShow={() => setN(n + PAGE)} style={{ height: 1 }} /> : null}
      </View>
    );
  }
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, justifyContent: 'center' }}>
      {tours.map((t, i) => <TourCard key={t.slug} t={t} catName={catName?.(t.category)} delay={(i % 4) * 90} />)}
    </View>
  );
}

/** Home page: swipeable row of cards on phones, grid elsewhere. */
export function TourCarousel({ tours, catName }: { tours: Card[]; catName?: (id: string) => string | undefined }) {
  const { width } = useWindowDimensions();
  if (width >= 700) return <TourGrid tours={tours} catName={catName} />;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={Math.min(width * 0.78, 300) + 14} decelerationRate="fast"
      style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 14, paddingHorizontal: 20, paddingVertical: 10 }}>
      {tours.map((t) => <TourCard key={t.slug} t={t} catName={catName?.(t.category)} width={Math.min(width * 0.78, 300)} />)}
    </ScrollView>
  );
}

/** Hero: photos cross-fade every 5 s with a slow zoom, and drift slower than the page when scrolling.
 *  In the apps the photo just changes, with no fade, zoom or drift. */
export function HeroSlider({ s, children }: { s: Settings; children: React.ReactNode }) {
  const slides = s.heroSlides.length ? s.heroSlides : [{ image: '', caption: '' }];
  const [i, setI] = useState(0);
  // Only the first photo loads with the page; each next one loads while the one before it shows.
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = setTimeout(() => setShown((m) => Math.max(m, 1)), 3000); return () => clearTimeout(t); }, []);
  const fades = useRef(slides.map((_, k) => new Animated.Value(k === 0 ? 1 : 0))).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const scrollY = useScrollY();
  const { width } = useWindowDimensions();
  const native = Platform.OS !== 'web';

  useEffect(() => {
    const timer = setInterval(() => setI((k) => (k + 1) % slides.length), 5000);
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(zoom, { toValue: 1, duration: 12000, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(zoom, { toValue: 0, duration: 12000, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    if (!native) loop.start();
    return () => { clearInterval(timer); loop.stop(); };
  }, [slides.length]);
  useEffect(() => {
    setShown((m) => Math.max(m, i + 1));
    fades.forEach((f, k) => native ? f.setValue(k === i ? 1 : 0) : Animated.timing(f, { toValue: k === i ? 1 : 0, duration: 1100, useNativeDriver: native }).start());
  }, [i]);

  const parallax = scrollY && !native ? scrollY.interpolate({ inputRange: [0, 600], outputRange: [0, 160], extrapolate: 'clamp' }) : 0;
  const height = width < 700 ? 510 : 600;
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: C.navy }}>
      <Animated.View style={{ ...StyleSheet.absoluteFillObject, top: -80, transform: [{ translateY: parallax as never }] }}>
        {slides.map((sl, k) => k > shown ? null : (
          <Animated.View key={k} style={{ ...StyleSheet.absoluteFillObject, opacity: fades[k], transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1.18] }) }] }}>
            <Photo uri={sl.image} width={width} priority={k === 0} label={sl.caption} style={StyleSheet.absoluteFill} />
          </Animated.View>
        ))}
      </Animated.View>
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
        colors={width < 700 ? ['rgba(245,248,252,.95)', 'rgba(245,248,252,.8)', 'rgba(245,248,252,.35)'] : ['rgba(245,248,252,.96)', 'rgba(245,248,252,.72)', 'rgba(245,248,252,0)']}
        locations={[0, 0.4, width < 700 ? 1 : 0.68]} start={width < 700 ? { x: 0, y: 0 } : { x: 0, y: 0.5 }} end={width < 700 ? { x: 0, y: 1 } : { x: 1, y: 0.5 }} />
      {children}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: width < 700 ? 178 : 130, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 2, alignItems: 'center', width: '100%', maxWidth: 1240, paddingHorizontal: 20 }}>
        {slides.map((sl, k) => (
          <Pressable key={k} onPress={() => setI(k)} accessibilityRole="button" accessibilityLabel={`Show photo: ${sl.caption}`}
            style={{ minWidth: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: k === i ? 34 : 12, height: 12, borderRadius: 6, backgroundColor: k === i ? C.orange : 'rgba(13,59,122,.35)' }} />
          </Pressable>
        ))}
        <T w="medium" style={{ marginLeft: 8, fontSize: 13, color: C.navy }}>{slides[i]?.caption}</T>
      </View>
      </View>
    </View>
  );
}

/** Short enquiry (name, phone, dates) right where people are looking; the full form stays on /enquire. */
export function QuickEnquiry({ tour = '', title = 'Get a free quote' }: { tour?: string; title?: string }) {
  const { site } = useSite();
  const [f, setF] = useState({ name: '', phone: '', travelDate: '', people: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });
  const submit = async () => {
    setBusy(true); setError('');
    try { setDone((await api<{ id: string }>('/api/enquiries', { method: 'POST', body: { ...f, tour, message: 'Quick quote request' } })).id); }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  if (done) {
    return (
      <View style={{ gap: 8, alignItems: 'center' }} accessibilityLiveRegion="polite">
        <T w="bold" style={{ fontSize: 18, color: C.ink }}>Thank you! We'll call you soon.</T>
        <T style={{ color: C.muted }}>Your enquiry ID</T>
        <T w="black" selectable style={{ fontSize: 24, letterSpacing: 1, color: C.navy }}>{done}</T>
        {site ? <Button kind="outline" label="Send on WhatsApp too" onPress={() => Linking.openURL(waLink(site.settings.whatsapp, `Hi My India Trips, my enquiry ID is ${done}. ${tour ? 'Tour: ' + tour : ''}`))} /> : null}
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <T w="bold" style={{ fontSize: 18, color: C.ink }}>{title}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={s.qf}><Field label="Your name *" value={f.name} onChangeText={set('name')} autoComplete="name" /></View>
        <View style={s.qf}><Field label="Phone / WhatsApp *" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" /></View>
        <View style={s.qf}><Field label="Travel dates" value={f.travelDate} onChangeText={set('travelDate')} placeholder="e.g. 20–25 Dec" /></View>
        <View style={s.qf}><Field label="Travellers" value={f.people} onChangeText={set('people')} placeholder="e.g. 2 adults" /></View>
      </View>
      <TextInput value={f.website} onChangeText={set('website')} accessibilityLabel="Leave this field empty" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -9999 }} tabIndex={-1} />
      {error ? <T style={{ color: '#b3261e' }}>{error}</T> : null}
      <Button label={busy ? 'Sending…' : 'Request a call back'} onPress={submit} disabled={busy || !f.name || !f.phone} />
    </View>
  );
}

const THEME_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
  himachal: 'snow', 'kashmir-ladakh': 'flag', honeymoon: 'heart', pilgrimage: 'flower', weekend: 'car',
  uttarakhand: 'trail-sign', south: 'boat', rajasthan: 'sunny', other: 'compass',
};

/** Browse by theme: photo tiles with the number of tours in each. */
export function ThemeTiles({ themes }: { themes: { id: string; name: string; count: number; image?: string }[] }) {
  const router = useRouter();
  const narrow = useNarrow();
  const tiles = themes.map((c, i) => (
    <Reveal key={c.id} kind="tilt" delay={(i % 5) * 60} style={narrow ? { width: 132 } : { flexGrow: 1, flexBasis: 110, maxWidth: 200 }}>
      <Tilt depth={1.4} accessibilityLabel={`${c.name}, ${c.count} tours`} onPress={() => router.push({ pathname: '/tours', params: { category: c.id } })} style={{ borderRadius: 14 }}>
        <View style={{ height: narrow ? 150 : 160, borderRadius: 14, overflow: 'hidden', backgroundColor: C.navy }}>
          {c.image ? <Photo uri={c.image} width={200} style={StyleSheet.absoluteFill} /> : null}
          <LinearGradient colors={['rgba(8,38,79,.1)', 'rgba(8,38,79,.85)']} style={StyleSheet.absoluteFill} />
          <View style={s.themeIcon}><Ionicons name={THEME_ICON[c.id] || 'compass'} size={18} color={C.white} /></View>
          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10 }}>
            <T w="semi" numberOfLines={2} style={{ color: C.white, fontSize: 15, lineHeight: 19 }}>{c.name}</T>
            <T style={{ color: '#dbe5f5', fontSize: 12, lineHeight: 16 }}>{c.count} {c.count === 1 ? 'tour' : 'tours'}</T>
          </View>
        </View>
      </Tilt>
    </Reveal>
  ));
  return narrow
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20, paddingVertical: 8 }}>{tiles}</ScrollView>
    : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>{tiles}</View>;
}

const s = StyleSheet.create({
  qf: { flexBasis: 200, flexGrow: 1, flexShrink: 1 },
  themeIcon: { position: 'absolute', top: 10, left: 10, width: 32, height: 32, borderRadius: 16, backgroundColor: '#f07c0c', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', minHeight: 118, backgroundColor: C.white, borderRadius: 14, overflow: 'hidden', shadowColor: '#0d2a5c', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  card: { backgroundColor: C.white, borderRadius: 14, overflow: 'hidden', flex: 1 },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: C.white, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});

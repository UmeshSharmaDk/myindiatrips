import type { ReactNode } from 'react';
import { Animated, Image, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Link, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C } from '@/lib/theme';
import { useSite } from '@/lib/site';
import { waLink } from '@/lib/api';
import { Container, T, useNarrow } from './ui';
import { ScrollMotion, useScrollMotion } from './motion';

const NAV: { label: string; href: Href }[] = [
  { label: 'Home', href: '/' },
  { label: 'Tour Packages', href: '/tours' },
  { label: 'Honeymoon', href: '/tours?category=honeymoon' },
  { label: 'Pilgrimage', href: '/tours?category=pilgrimage' },
  { label: 'Track Enquiry', href: '/track' },
  { label: 'Contact', href: '/contact' },
];

export const POLICY_LINKS = [
  { key: 'privacy', label: 'Privacy Policy', href: '/privacy-policy' },
  { key: 'terms', label: 'Terms & Conditions', href: '/terms-and-conditions' },
  { key: 'refund', label: 'Cancellation & Refund Policy', href: '/cancellation-refund-policy' },
] as const;

// Owner's logo (transparent PNG, 1.92:1). `light` = white "My India" for navy backgrounds.
export function BrandLogo({ height, chip, light }: { height: number; chip?: boolean; light?: boolean }) {
  const img = <Image source={light ? require('@/assets/logo-light.png') : require('@/assets/logo.png')} accessibilityLabel="My India Trips" style={{ height, width: height * 1.92 }} resizeMode="contain" />;
  return chip ? <View style={{ backgroundColor: C.white, borderRadius: 12, padding: 8, alignSelf: 'flex-start' }}>{img}</View> : img;
}

export function Logo({ light }: { light?: boolean }) {
  const narrow = useNarrow();
  return (
    <Link href="/" accessibilityLabel="My India Trips home">
      <BrandLogo height={light ? 72 : narrow ? 44 : 58} light={light} />
    </Link>
  );
}

function Header() {
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const path = usePathname();
  const { site } = useSite();
  const s = site?.settings;
  return (
    <View style={{ backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.line, zIndex: 10 }}>
      {wide && s ? (
        <View style={{ backgroundColor: C.navy }}>
          <Container style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 }}>
            <T style={{ color: C.white, fontSize: 13 }} onPress={() => Linking.openURL('tel:' + s.phone.replace(/\s/g, ''))}>{s.phone}  |  Chat on WhatsApp</T>
            <T style={{ color: C.white, fontSize: 13 }}>{s.email}</T>
          </Container>
        </View>
      ) : null}
      <Container style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: wide ? 12 : 8, gap: 16 }}>
        <Logo />
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
            {NAV.map((n) => {
              const active = path === String(n.href).split('?')[0] && (n.href === '/' || n.href === '/tours' || path !== '/tours');
              return (
                <Link key={n.label} href={n.href} asChild>
                  <Pressable accessibilityRole="link" style={StyleSheet.flatten([styles.nav, active && { backgroundColor: '#f07c0c' }])}>
                    <T w="medium" style={{ fontSize: 14, color: active ? C.white : C.ink }}>{n.label}</T>
                  </Pressable>
                </Link>
              );
            })}
          </View>
        ) : s ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => Linking.openURL('tel:' + s.phone.replace(/\s/g, ''))} accessibilityRole="link" accessibilityLabel={`Call ${s.phone}`} style={[styles.round, { backgroundColor: C.soft }]}>
              <Ionicons name="call" size={20} color={C.navy} />
            </Pressable>
            <Pressable onPress={() => Linking.openURL(waLink(s.whatsapp, 'Hi My India Trips, I want to plan a trip.'))} accessibilityRole="link" accessibilityLabel="Chat on WhatsApp" style={[styles.round, { backgroundColor: '#1a8f4c' }]}>
              <Ionicons name="logo-whatsapp" size={22} color={C.white} />
            </Pressable>
          </View>
        ) : null}
        {wide ? <Link href="/enquire" asChild><Pressable accessibilityRole="link" style={styles.cta}><T w="semi" style={{ color: C.white, fontSize: 14 }}>Plan My Trip</T></Pressable></Link> : null}
      </Container>
    </View>
  );
}

function Footer() {
  const { site } = useSite();
  const s = site?.settings;
  return (
    <View style={{ backgroundColor: C.navyDark, paddingTop: 32 }}>
      <Container style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 28, justifyContent: 'space-between', paddingBottom: 24 }}>
        <View style={{ gap: 8, minWidth: 220 }}><Logo light /><T style={{ color: '#c9d8f0', fontSize: 13, fontStyle: 'italic' }}>{s?.tagline || 'Explore · Travel · Experience'}</T><T style={{ color: '#c9d8f0', fontSize: 14 }}>{s?.address}</T></View>
        {site ? (
          <View style={{ gap: 8 }}>
            <T w="semi" style={{ color: C.white, fontSize: 14 }}>Holidays by theme</T>
            {site.categories.filter((c) => site.tours.some((t) => t.category === c.id)).map((c) => (
              <Link key={c.id} href={{ pathname: '/tours', params: { category: c.id } }}><T style={{ color: '#dbe5f5', fontSize: 14 }}>{c.name}</T></Link>
            ))}
          </View>
        ) : null}
        <View style={{ gap: 8 }}>
          <T w="semi" style={{ color: C.white, fontSize: 14 }}>Quick links</T>
          {NAV.slice(1).map((n) => <Link key={n.label} href={n.href}><T style={{ color: '#dbe5f5', fontSize: 14 }}>{n.label}</T></Link>)}
        </View>
        {s ? (
          <View style={{ gap: 8 }}>
            <T style={{ color: '#dbe5f5', fontSize: 14 }} onPress={() => Linking.openURL('tel:' + s.phone.replace(/\s/g, ''))}>Call {s.phone}</T>
            <T style={{ color: '#dbe5f5', fontSize: 14 }} onPress={() => Linking.openURL(waLink(s.whatsapp, 'Hi My India Trips, I want to plan a trip.'))}>WhatsApp us</T>
            <T style={{ color: '#dbe5f5', fontSize: 14 }} onPress={() => Linking.openURL('mailto:' + s.email)}>{s.email}</T>
            {s.social.instagram ? <T style={{ color: '#dbe5f5', fontSize: 14 }} onPress={() => Linking.openURL(s.social.instagram!)}>Instagram</T> : null}
          </View>
        ) : null}
      </Container>
      <View style={{ borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.12)', paddingVertical: 14 }}>
        <Container style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18, rowGap: 6, marginBottom: 8 }}>
          {POLICY_LINKS.map((l) => <Link key={l.href} href={l.href}><T style={{ color: '#dbe5f5', fontSize: 13 }}>{l.label}</T></Link>)}
        </Container>
        <T style={{ color: '#b9c8e2', fontSize: 13, textAlign: 'center' }}>© {new Date().getFullYear()} My India Trips. All rights reserved.</T>
      </View>
    </View>
  );
}

const TABS = [
  { label: 'Home', href: '/', icon: 'home' },
  { label: 'Tours', href: '/tours', icon: 'map' },
  { label: 'Plan Trip', href: '/enquire', icon: 'paper-plane' },
  { label: 'Track', href: '/track', icon: 'search' },
  { label: 'Contact', href: '/contact', icon: 'call' },
] as const;

/** App-style bottom navigation on phones (website and apps). */
function TabBar() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 4) }]} accessibilityRole="tablist">
      {TABS.map((t) => {
        const active = t.href === '/' ? path === '/' : path.startsWith(t.href);
        const color = active ? C.orangeText : C.muted;
        return (
          <Link key={t.href} href={t.href} asChild>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} style={styles.tab}>
              <Ionicons name={active ? t.icon : `${t.icon}-outline`} size={23} color={color} />
              <T w={active ? 'semi' : 'medium'} style={{ fontSize: 11, lineHeight: 14, marginTop: 2, color }}>{t.label}</T>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

/** Every public screen: header, scrolling content with scroll animations, footer, WhatsApp button.
 *  On phones and tablets: bottom tab bar instead of the menu, and `bottom` (e.g. a price bar) sits above it. */
export function Page({ children, hideFooter, bottom }: { children: ReactNode; hideFooter?: boolean; bottom?: ReactNode }) {
  const motion = useScrollMotion();
  const insets = useSafeAreaInsets();
  const narrow = useNarrow();
  const tabs = useWindowDimensions().width < 980; // same breakpoint as the header menu
  const { site } = useSite();
  const native = Platform.OS !== 'web';
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: native ? insets.top : 0 }}>
      <ScrollMotion value={motion.value}>
        <Animated.ScrollView onScroll={motion.onScroll} scrollEventThrottle={32} stickyHeaderIndices={[0]} onLayout={motion.notify}>
          <Header />
          {children}
          {hideFooter || (native && narrow) ? <View style={{ height: 24 }} /> : <Footer />}
        </Animated.ScrollView>
      </ScrollMotion>
      {tabs ? <>{bottom}<TabBar /></> : site ? (
        <Pressable accessibilityRole="link" accessibilityLabel="Chat on WhatsApp"
          onPress={() => Linking.openURL(waLink(site.settings.whatsapp, 'Hi My India Trips, I want to plan a trip.'))}
          style={[styles.wa, { bottom: 20 + insets.bottom }]}>
          <Ionicons name="logo-whatsapp" size={30} color={C.white} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  cta: { backgroundColor: C.orange, paddingHorizontal: 18, minHeight: 44, borderRadius: 999, justifyContent: 'center' },
  round: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, shadowColor: '#0d2a5c', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -4 }, elevation: 10 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8, paddingBottom: 4, minHeight: 54 },
  wa: { position: 'absolute', right: 20, width: 58, height: 58, borderRadius: 29, backgroundColor: '#1a8f4c', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
});

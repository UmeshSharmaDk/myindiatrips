import { useState, type ReactNode } from 'react';
import { Animated, Linking, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Link, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C } from '@/lib/theme';
import { useSite } from '@/lib/site';
import { waLink } from '@/lib/api';
import { Container, T } from './ui';
import { ScrollMotion, useScrollMotion } from './motion';

const NAV: { label: string; href: Href }[] = [
  { label: 'Home', href: '/' },
  { label: 'Tour Packages', href: '/tours' },
  { label: 'Honeymoon', href: '/tours?category=honeymoon' },
  { label: 'Pilgrimage', href: '/tours?category=pilgrimage' },
  { label: 'Track Enquiry', href: '/track' },
  { label: 'Contact', href: '/contact' },
];

export function Logo({ light }: { light?: boolean }) {
  const { site } = useSite();
  return (
    <Link href="/" accessibilityLabel="My India Trips home">
      <View>
        <T w="black" style={{ fontSize: 22, lineHeight: 26, color: light ? C.white : C.navy }}>My India <T w="black" style={{ fontSize: 22, color: '#f07c0c' }}>Trips</T></T>
        <T style={{ fontSize: 11, lineHeight: 14, fontStyle: 'italic', color: light ? '#c9d8f0' : C.navy }}>{site?.settings.tagline || 'Explore · Travel · Experience'}</T>
      </View>
    </Link>
  );
}

function Header() {
  const { width } = useWindowDimensions();
  const wide = width >= 980;
  const [open, setOpen] = useState(false);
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
      <Container style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, gap: 16 }}>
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
        ) : (
          <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={open ? 'Close menu' : 'Open menu'} style={{ padding: 10 }}>
            <Ionicons name={open ? 'close' : 'menu'} size={28} color={C.navy} />
          </Pressable>
        )}
        {wide ? <Link href="/enquire" asChild><Pressable accessibilityRole="link" style={styles.cta}><T w="semi" style={{ color: C.white, fontSize: 14 }}>Plan My Trip</T></Pressable></Link> : null}
      </Container>
      {!wide && open ? (
        <Container style={{ paddingBottom: 12 }}>
          {[...NAV, { label: 'Plan My Trip', href: '/enquire' as Href }].map((n) => (
            <Link key={n.label} href={n.href} asChild onPress={() => setOpen(false)}>
              <Pressable accessibilityRole="link" style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}>
                <T w="medium" style={{ fontSize: 16 }}>{n.label}</T>
              </Pressable>
            </Link>
          ))}
        </Container>
      ) : null}
    </View>
  );
}

function Footer() {
  const { site } = useSite();
  const s = site?.settings;
  return (
    <View style={{ backgroundColor: C.navyDark, paddingTop: 32 }}>
      <Container style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 28, justifyContent: 'space-between', paddingBottom: 24 }}>
        <View style={{ gap: 8, minWidth: 220 }}><Logo light /><T style={{ color: '#c9d8f0', fontSize: 14 }}>{s?.address}</T></View>
        <View style={{ gap: 8 }}>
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
        <T style={{ color: '#b9c8e2', fontSize: 13, textAlign: 'center' }}>© {new Date().getFullYear()} My India Trips. All rights reserved.</T>
      </View>
    </View>
  );
}

/** Every public screen: header, scrolling content with scroll animations, footer, WhatsApp button. */
export function Page({ children, hideFooter }: { children: ReactNode; hideFooter?: boolean }) {
  const motion = useScrollMotion();
  const insets = useSafeAreaInsets();
  const { site } = useSite();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === 'web' ? 0 : insets.top }}>
      <ScrollMotion value={motion.value}>
        <Animated.ScrollView onScroll={motion.onScroll} scrollEventThrottle={32} stickyHeaderIndices={[0]} onLayout={motion.notify}>
          <Header />
          {children}
          {hideFooter ? null : <Footer />}
        </Animated.ScrollView>
      </ScrollMotion>
      {site ? (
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
  wa: { position: 'absolute', right: 20, width: 58, height: 58, borderRadius: 29, backgroundColor: '#1a8f4c', alignItems: 'center', justifyContent: 'center', elevation: 6, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
});

import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Link, Slot, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AdminProvider, useAdmin } from '@/lib/admin';
import { Button, Field, T } from '@/components/ui';
import { C } from '@/lib/theme';

const MENU = [
  { label: 'Dashboard', short: 'Dashboard', href: '/admin', icon: 'grid' },
  { label: 'Packages', short: 'Packages', href: '/admin/tours', icon: 'map' },
  { label: 'Enquiries', short: 'Enquiries', href: '/admin/enquiries', icon: 'chatbubbles' },
  { label: 'Home page & contact', short: 'Site', href: '/admin/site', icon: 'home' },
] as const;

const isActive = (path: string, href: string) =>
  href === '/admin' ? path === '/admin' : path.startsWith(href) || (href === '/admin/tours' && path.startsWith('/admin/tour/'));

function Login() {
  const { login } = useAdmin();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const go = () => login(pw).catch((e) => setErr(e.message));
  return (
    <View style={{ flex: 1, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <View style={{ backgroundColor: C.white, borderRadius: 18, padding: 28, gap: 14, width: '100%', maxWidth: 380 }}>
        <T w="black" style={{ fontSize: 22, color: C.navy }}>My India <T w="black" style={{ fontSize: 22, color: '#f07c0c' }}>Trips</T></T>
        <T w="semi" accessibilityRole="header" style={{ fontSize: 17 }}>Admin sign in</T>
        <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" onSubmitEditing={go} />
        {err ? <T style={{ color: '#b3261e' }}>{err}</T> : null}
        <Button label="Sign in" kind="navy" onPress={go} disabled={!pw} />
        <Link href="/"><T style={{ color: C.blue, textAlign: 'center' }}>Back to the website</T></Link>
      </View>
    </View>
  );
}

function Gate() {
  const { token, logout, data, error, reload } = useAdmin();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 900;
  if (!token) return <Login />;
  const newCount = data?.enquiries.filter((e) => e.status === 'new').length || 0;

  // The content area is the only thing that scrolls; the menu stays put.
  const content = (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: wide ? 28 : 16, paddingBottom: 48 }}>
      <View style={{ width: '100%', maxWidth: 1180, alignSelf: 'center' }}>
        {data ? <Slot /> : error
          ? <View style={{ gap: 12 }}><T style={{ color: '#b3261e' }}>{error}</T><Button kind="outline" label="Try again" onPress={reload} style={{ alignSelf: 'flex-start' }} /></View>
          : <T>Loading…</T>}
      </View>
    </ScrollView>
  );

  if (wide) {
    return (
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.bg }}>
        <View style={s.side}>
          <T w="black" style={{ color: C.white, fontSize: 19, lineHeight: 24 }}>My India <T w="black" style={{ color: '#f07c0c', fontSize: 19 }}>Trips</T></T>
          <T w="medium" style={{ color: '#9fb6da', fontSize: 12, marginBottom: 22, letterSpacing: 1 }}>ADMIN PANEL</T>
          {MENU.map((m) => {
            const active = isActive(path, m.href);
            return (
              <Link key={m.href} href={m.href as Href} asChild>
                <Pressable accessibilityRole="link" style={StyleSheet.flatten([s.item, active && s.itemOn])}>
                  <Ionicons name={active ? m.icon : `${m.icon}-outline`} size={19} color={active ? C.white : '#c9d8f0'} />
                  <T w={active ? 'semi' : 'medium'} style={{ color: C.white, fontSize: 14, flex: 1 }}>{m.label}</T>
                  {m.href === '/admin/enquiries' && newCount ? <View style={s.badge}><T w="bold" style={{ color: C.white, fontSize: 12, lineHeight: 16 }}>{newCount}</T></View> : null}
                </Pressable>
              </Link>
            );
          })}
          <View style={{ flex: 1 }} />
          <Link href="/" asChild><Pressable accessibilityRole="link" style={s.item}><Ionicons name="globe-outline" size={19} color="#c9d8f0" /><T style={{ color: '#c9d8f0', fontSize: 14 }}>View website</T></Pressable></Link>
          <Pressable onPress={logout} accessibilityRole="button" style={s.item}><Ionicons name="log-out-outline" size={19} color="#c9d8f0" /><T style={{ color: '#c9d8f0', fontSize: 14 }}>Sign out</T></Pressable>
        </View>
        {content}
      </View>
    );
  }

  // Phones and the apps: top bar, scrolling content, bottom tabs.
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={[s.top, { paddingTop: insets.top + 10 }]}>
        <T w="black" style={{ color: C.white, fontSize: 17, lineHeight: 22, flex: 1 }}>My India <T w="black" style={{ color: '#f07c0c', fontSize: 17 }}>Trips</T> <T w="medium" style={{ color: '#9fb6da', fontSize: 12 }}>ADMIN</T></T>
        <Link href="/" asChild><Pressable accessibilityRole="link" accessibilityLabel="View website" style={s.icon}><Ionicons name="globe-outline" size={22} color={C.white} /></Pressable></Link>
        <Pressable onPress={logout} accessibilityRole="button" accessibilityLabel="Sign out" style={s.icon}><Ionicons name="log-out-outline" size={22} color={C.white} /></Pressable>
      </View>
      {content}
      <View style={[s.tabs, { paddingBottom: Math.max(insets.bottom, 4) }]} accessibilityRole="tablist">
        {MENU.map((m) => {
          const active = isActive(path, m.href);
          const color = active ? C.orangeText : C.muted;
          return (
            <Link key={m.href} href={m.href as Href} asChild>
              <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} style={s.tab}>
                <View>
                  <Ionicons name={active ? m.icon : `${m.icon}-outline`} size={22} color={color} />
                  {m.href === '/admin/enquiries' && newCount ? <View style={[s.badge, { position: 'absolute', top: -6, right: -14 }]}><T w="bold" style={{ color: C.white, fontSize: 11, lineHeight: 14 }}>{newCount}</T></View> : null}
                </View>
                <T w={active ? 'semi' : 'medium'} style={{ fontSize: 11, lineHeight: 14, marginTop: 2, color }}>{m.short}</T>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </View>
  );
}

export default function AdminLayout() {
  return <AdminProvider><Gate /></AdminProvider>;
}

const s = StyleSheet.create({
  side: { width: 250, backgroundColor: C.navy, paddingHorizontal: 14, paddingVertical: 22, gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10 },
  itemOn: { backgroundColor: 'rgba(255,255,255,.14)', borderLeftWidth: 3, borderLeftColor: '#f07c0c' },
  badge: { backgroundColor: '#e06a00', borderRadius: 999, minWidth: 22, paddingHorizontal: 6, alignItems: 'center' },
  top: { backgroundColor: C.navy, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, gap: 4 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 8, paddingBottom: 4, minHeight: 54 },
});

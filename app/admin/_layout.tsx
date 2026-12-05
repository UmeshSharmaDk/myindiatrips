import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Link, Slot, usePathname, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdminProvider, useAdmin } from '@/lib/admin';
import { Button, Field, T } from '@/components/ui';
import { C } from '@/lib/theme';

const MENU: { label: string; href: Href }[] = [
  { label: 'Dashboard', href: '/admin' },
  { label: 'Packages', href: '/admin/tours' },
  { label: 'Enquiries', href: '/admin/enquiries' },
  { label: 'Home page & contact', href: '/admin/site' },
];

function Gate() {
  const { token, login, logout, data } = useAdmin();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const path = usePathname();
  const insets = useSafeAreaInsets();
  if (!token) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <View style={{ backgroundColor: C.white, borderRadius: 16, padding: 26, gap: 14, width: '100%', maxWidth: 380 }}>
          <T w="bold" accessibilityRole="header" style={{ fontSize: 22, color: C.navy }}>My India Trips admin</T>
          <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password"
            onSubmitEditing={() => login(pw).catch((e) => setErr(e.message))} />
          {err ? <T style={{ color: '#b3261e' }}>{err}</T> : null}
          <Button label="Sign in" kind="navy" onPress={() => login(pw).catch((e) => setErr(e.message))} disabled={!pw} />
          <Link href="/"><T style={{ color: C.blue, textAlign: 'center' }}>Back to the website</T></Link>
        </View>
      </View>
    );
  }
  const newCount = data?.enquiries.filter((e) => e.status === 'new').length || 0;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, flexDirection: 'row', flexWrap: 'wrap', paddingTop: insets.top }}>
      <View style={{ backgroundColor: C.navy, padding: 16, gap: 4, flexGrow: 1, flexBasis: 220, maxWidth: 260 }}>
        <T w="bold" style={{ color: C.white, fontSize: 17, marginBottom: 10 }}>My India Trips <T style={{ color: '#ffb36b' }}>Admin</T></T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {MENU.map((m) => {
            const active = path === m.href;
            return (
              <Link key={m.label} href={m.href} asChild>
                <Pressable accessibilityRole="link" style={{ paddingVertical: 10, paddingHorizontal: 12, borderRadius: 8, backgroundColor: active ? 'rgba(255,255,255,.16)' : 'transparent' }}>
                  <T w="medium" style={{ color: C.white, fontSize: 14 }}>{m.label}{m.label === 'Enquiries' && newCount ? `  (${newCount} new)` : ''}</T>
                </Pressable>
              </Link>
            );
          })}
          <Link href="/" asChild><Pressable accessibilityRole="link" style={{ paddingVertical: 10, paddingHorizontal: 12 }}><T style={{ color: '#c9d8f0', fontSize: 14 }}>View website</T></Pressable></Link>
          <Pressable onPress={logout} accessibilityRole="button" style={{ paddingVertical: 10, paddingHorizontal: 12 }}><T style={{ color: '#c9d8f0', fontSize: 14 }}>Sign out</T></Pressable>
        </View>
      </View>
      <ScrollView style={{ flexGrow: 999, flexBasis: 560, minWidth: 0 }} contentContainerStyle={{ padding: 20, paddingBottom: 60 }}>
        {data ? <Slot /> : <T>Loading…</T>}
      </ScrollView>
    </View>
  );
}

export default function AdminLayout() {
  return <AdminProvider><Gate /></AdminProvider>;
}

import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { lines, useAdmin } from '@/lib/admin';
import { Button, Field, T } from '@/components/ui';
import { img } from '@/lib/api';
import { C } from '@/lib/theme';
import type { Settings } from '@/lib/types';

// Defined outside the screen so inputs keep focus while typing.
const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 12 }}><T w="semi" style={{ fontSize: 17 }}>{title}</T>{children}</View>
  );
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>{children}</View>;
const Remove = ({ onPress }: { onPress: () => void }) => <Pressable onPress={onPress} accessibilityRole="button" style={{ padding: 10 }}><T style={{ color: '#b3261e' }}>Remove</T></Pressable>;


export default function SiteSettings() {
  const { data, call, reload, upload } = useAdmin();
  const [s, setS] = useState<Settings | null>(null);
  const [gallery, setGallery] = useState('');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  useEffect(() => { if (data) { setS(data.settings); setGallery(data.settings.gallery.join('\n')); setWhy(data.settings.whyUs.join('\n')); } }, [data]);
  if (!s || !data) return null;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const save = async () => {
    setMsg('');
    try { await call('/api/admin/settings', 'PUT', { ...s, gallery: lines(gallery), whyUs: lines(why) }); await reload(); setMsg('Saved. The website and apps show it now.'); }
    catch (e) { setMsg((e as Error).message); }
  };
  const pick = async (fn: (url: string) => void) => { try { const u = await upload(); if (u) fn(u); } catch (e) { setMsg((e as Error).message); } };
  return (
    <View style={{ gap: 16, maxWidth: 900 }}>
      <T w="bold" accessibilityRole="header" style={{ fontSize: 26 }}>Home page & contact</T>
      <Card title="Contact details">
        <Row>
          {(['phone', 'whatsapp', 'email', 'address'] as const).map((k) => (
            <View key={k} style={{ flexBasis: 240, flexGrow: 1 }}>
              <Field label={{ phone: 'Phone', whatsapp: 'WhatsApp number (with 91)', email: 'Email', address: 'Office address' }[k]} value={s[k]} onChangeText={(v) => set(k, v)} />
            </View>
          ))}
        </Row>
      </Card>
      <Card title="Hero text">
        <Row>
          <View style={{ flexBasis: 240, flexGrow: 1 }}><Field label="Headline" value={s.heroTitle} onChangeText={(v) => set('heroTitle', v)} /></View>
          <View style={{ flexBasis: 240, flexGrow: 1 }}><Field label="Orange line" value={s.heroAccent} onChangeText={(v) => set('heroAccent', v)} /></View>
        </Row>
        <Field label="Text under it" value={s.heroText} onChangeText={(v) => set('heroText', v)} multiline />
      </Card>
      <Card title="Hero photos (they change every 5 seconds)">
        {s.heroSlides.map((h, i) => (
          <Row key={i}>
            <Image source={{ uri: img(h.image) }} resizeMethod="resize" style={{ width: 120, height: 70, borderRadius: 6, backgroundColor: C.soft }} />
            <View style={{ flexBasis: 220, flexGrow: 2 }}><Field label="Photo link" value={h.image} autoCapitalize="none" onChangeText={(v) => set('heroSlides', s.heroSlides.map((x, j) => (j === i ? { ...x, image: v } : x)))} /></View>
            <View style={{ flexBasis: 180, flexGrow: 1 }}><Field label="Caption" value={h.caption} onChangeText={(v) => set('heroSlides', s.heroSlides.map((x, j) => (j === i ? { ...x, caption: v } : x)))} /></View>
            <Remove onPress={() => set('heroSlides', s.heroSlides.filter((_, j) => j !== i))} />
          </Row>
        ))}
        <Button kind="outline" label="+ Upload a hero photo" style={{ alignSelf: 'flex-start' }} onPress={() => pick((u) => set('heroSlides', [...s.heroSlides, { image: u, caption: '' }]))} />
      </Card>
      <Card title="Popular destinations">
        {s.destinations.map((d, i) => (
          <Row key={i}>
            <Image source={{ uri: img(d.image) }} resizeMethod="resize" style={{ width: 90, height: 64, borderRadius: 6, backgroundColor: C.soft }} />
            <View style={{ flexBasis: 140, flexGrow: 1 }}><Field label="Name" value={d.name} onChangeText={(v) => set('destinations', s.destinations.map((x, j) => (j === i ? { ...x, name: v } : x)))} /></View>
            <View style={{ flexBasis: 220, flexGrow: 2 }}><Field label="Photo link" value={d.image} autoCapitalize="none" onChangeText={(v) => set('destinations', s.destinations.map((x, j) => (j === i ? { ...x, image: v } : x)))} /></View>
            <View style={{ flexBasis: 140, flexGrow: 1 }}><Field label={`Category (${data.categories.map((c) => c.id).join(', ')})`} value={d.category} autoCapitalize="none" onChangeText={(v) => set('destinations', s.destinations.map((x, j) => (j === i ? { ...x, category: v } : x)))} /></View>
            <Remove onPress={() => set('destinations', s.destinations.filter((_, j) => j !== i))} />
          </Row>
        ))}
        <Button kind="outline" label="+ Add a destination (upload photo)" style={{ alignSelf: 'flex-start' }} onPress={() => pick((u) => set('destinations', [...s.destinations, { name: '', image: u, category: '' }]))} />
      </Card>
      <Card title="Travel gallery and reasons to book">
        <Field label="Gallery photos (one link per line)" value={gallery} onChangeText={setGallery} multiline autoCapitalize="none" />
        <Button kind="outline" label="Upload a gallery photo" style={{ alignSelf: 'flex-start' }} onPress={() => pick((u) => setGallery((g) => (g ? g + '\n' : '') + u))} />
        <Field label="Why choose us (one per line, up to 8)" value={why} onChangeText={setWhy} multiline />
      </Card>
      <Card title="Customer reviews (only real ones)">
        {s.reviews.map((r, i) => (
          <View key={i} style={{ gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingTop: i ? 10 : 0 }}>
            <Row>
              <View style={{ flexBasis: 180, flexGrow: 1 }}><Field label="Name" value={r.name} onChangeText={(v) => set('reviews', s.reviews.map((x, j) => (j === i ? { ...x, name: v } : x)))} /></View>
              <View style={{ flexBasis: 140, flexGrow: 1 }}><Field label="City" value={r.city} onChangeText={(v) => set('reviews', s.reviews.map((x, j) => (j === i ? { ...x, city: v } : x)))} /></View>
              <View style={{ flexBasis: 90 }}><Field label="Stars (1-5)" value={String(r.rating)} keyboardType="number-pad" onChangeText={(v) => set('reviews', s.reviews.map((x, j) => (j === i ? { ...x, rating: Number(v) || 5 } : x)))} /></View>
              <Remove onPress={() => set('reviews', s.reviews.filter((_, j) => j !== i))} />
            </Row>
            <Field label="Review" value={r.text} multiline onChangeText={(v) => set('reviews', s.reviews.map((x, j) => (j === i ? { ...x, text: v } : x)))} />
          </View>
        ))}
        <Button kind="outline" label="+ Add a review" style={{ alignSelf: 'flex-start' }} onPress={() => set('reviews', [...s.reviews, { name: '', city: '', text: '', rating: 5 }])} />
      </Card>
      <Card title="Policy pages (blank line between paragraphs, ## for a heading, - for a bullet)">
        {([['privacy', 'Privacy Policy'], ['terms', 'Terms & Conditions'], ['refund', 'Cancellation & Refund Policy']] as const).map(([k, label]) => (
          <Field key={k} label={label} value={s.policies?.[k] || ''} multiline style={{ minHeight: 220 }}
            onChangeText={(v) => set('policies', { ...s.policies, [k]: v })} />
        ))}
      </Card>
      {msg ? <T w="medium" style={{ color: msg.startsWith('Saved') ? '#1d6b3c' : '#b3261e' }}>{msg}</T> : null}
      <Button kind="navy" label="Save changes" onPress={save} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

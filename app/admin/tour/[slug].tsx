import { useEffect, useState } from 'react';
import { Image, Platform, Pressable, Switch, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { lines, useAdmin } from '@/lib/admin';
import { Button, Chip, Field, T } from '@/components/ui';
import { img } from '@/lib/api';
import { C } from '@/lib/theme';
import type { Tour } from '@/lib/types';

const EMPTY: Tour = { slug: '', title: '', category: 'himachal', duration: '', location: '', price: 0, regularPrice: 0, image: '', gallery: [],
  summary: '', description: '', highlights: [], included: [], excluded: [], itinerary: [], published: false, featured: false };

// Defined outside the screen so inputs keep focus while typing.
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{children}</View>;
const Box = ({ children }: { children: React.ReactNode }) => <View style={{ flexBasis: 240, flexGrow: 1 }}>{children}</View>;

export default function EditTour() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data, call, reload, upload } = useAdmin();
  const router = useRouter();
  const isNew = slug === 'new';
  const [t, setT] = useState<Tour>(EMPTY);
  const [text, setText] = useState({ gallery: '', highlights: '', included: '', excluded: '' });
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const found = data?.tours.find((x) => x.slug === slug);
    const tour = found || EMPTY;
    setT(tour);
    setText({ gallery: tour.gallery.join('\n'), highlights: tour.highlights.join('\n'), included: tour.included.join('\n'), excluded: tour.excluded.join('\n') });
  }, [slug, data]);
  if (!data) return null;
  const set = <K extends keyof Tour>(k: K, v: Tour[K]) => setT({ ...t, [k]: v });

  const save = async () => {
    setBusy(true); setMsg('');
    const newSlug = (t.slug || t.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!newSlug) { setMsg('Give the package a title first.'); setBusy(false); return; }
    try {
      const saved = await call<Tour>(`/api/admin/tours/${isNew ? newSlug : slug}`, 'PUT', {
        ...t, slug: newSlug, gallery: lines(text.gallery), highlights: lines(text.highlights), included: lines(text.included), excluded: lines(text.excluded),
      });
      await reload();
      setMsg('Saved. It is live on the website and in the apps.');
      if (saved.slug !== slug) router.replace(`/admin/tour/${saved.slug}`);
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  const remove = async () => {
    const ok = Platform.OS === 'web' ? window.confirm(`Delete "${t.title}"? This cannot be undone.`) : true;
    if (!ok) return;
    await call(`/api/admin/tours/${slug}`, 'DELETE'); await reload(); router.replace('/admin/tours');
  };
  const addPhoto = async (to: 'image' | 'gallery') => {
    try {
      const url = await upload(); if (!url) return;
      if (to === 'image') set('image', url); else setText({ ...text, gallery: (text.gallery ? text.gallery + '\n' : '') + url });
    } catch (e) { setMsg((e as Error).message); }
  };
  const day = (i: number, k: 'title' | 'details', v: string) => set('itinerary', t.itinerary.map((d, j) => (j === i ? { ...d, [k]: v } : d)));

  return (
    <View style={{ gap: 16, maxWidth: 900 }}>
      <Pressable onPress={() => router.push('/admin/tours')} accessibilityRole="link"><T style={{ color: C.blue }}>← All packages</T></Pressable>
      <T w="bold" accessibilityRole="header" style={{ fontSize: 24 }}>{isNew ? 'New package' : t.title}</T>
      <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 14 }}>
        <Field label="Title *" value={t.title} onChangeText={(v) => set('title', v)} />
        <Row>
          <Box><Field label="Web address (after /tours/)" value={t.slug} onChangeText={(v) => set('slug', v)} placeholder="made from the title" autoCapitalize="none" /></Box>
          <Box><Field label="Duration" value={t.duration} onChangeText={(v) => set('duration', v)} placeholder="4 Nights / 5 Days" /></Box>
          <Box><Field label="Location" value={t.location} onChangeText={(v) => set('location', v)} placeholder="Manali, Himachal Pradesh" /></Box>
        </Row>
        <Row>
          <Box><Field label="Price per person (₹, 0 = on request)" value={String(t.price || '')} onChangeText={(v) => set('price', Number(v.replace(/\D/g, '')) || 0)} keyboardType="number-pad" /></Box>
          <Box><Field label="Old price to show crossed out (₹)" value={String(t.regularPrice || '')} onChangeText={(v) => set('regularPrice', Number(v.replace(/\D/g, '')) || 0)} keyboardType="number-pad" /></Box>
        </Row>
        <T w="medium" style={{ fontSize: 13, color: C.muted }}>Category</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {data.categories.map((c) => <Chip key={c.id} label={c.name} active={t.category === c.id} onPress={() => set('category', c.id)} />)}
        </View>
        <Row>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Switch value={t.published} onValueChange={(v) => set('published', v)} accessibilityLabel="Published" /><T>Published (visible to visitors)</T></View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Switch value={t.featured} onValueChange={(v) => set('featured', v)} accessibilityLabel="Show on home page" /><T>Show first on the home page</T></View>
        </Row>
      </View>

      <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 14 }}>
        <T w="semi" style={{ fontSize: 17 }}>Photos</T>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          {t.image ? <Image source={{ uri: img(t.image) }} resizeMethod="resize" style={{ width: 160, height: 104, borderRadius: 8 }} /> : null}
          <View style={{ flex: 1, minWidth: 240 }}><Field label="Main photo (link)" value={t.image} onChangeText={(v) => set('image', v)} autoCapitalize="none" /></View>
          <Button kind="outline" label="Upload main photo" onPress={() => addPhoto('image')} />
        </View>
        <Field label="More photos (one link per line)" value={text.gallery} onChangeText={(v) => setText({ ...text, gallery: v })} multiline autoCapitalize="none" />
        <Button kind="outline" label="Upload a photo to the gallery" onPress={() => addPhoto('gallery')} style={{ alignSelf: 'flex-start' }} />
      </View>

      <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 14 }}>
        <Field label="Short summary (shown on cards and Google)" value={t.summary} onChangeText={(v) => set('summary', v)} multiline />
        <Field label="Full description (blank line between paragraphs)" value={t.description} onChangeText={(v) => set('description', v)} multiline style={{ minHeight: 180 }} />
        <Field label="Highlights (one per line)" value={text.highlights} onChangeText={(v) => setText({ ...text, highlights: v })} multiline />
        <Row>
          <Box><Field label="Included (one per line)" value={text.included} onChangeText={(v) => setText({ ...text, included: v })} multiline /></Box>
          <Box><Field label="Not included (one per line)" value={text.excluded} onChangeText={(v) => setText({ ...text, excluded: v })} multiline /></Box>
        </Row>
      </View>

      <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 14 }}>
        <T w="semi" style={{ fontSize: 17 }}>Itinerary</T>
        {t.itinerary.map((d, i) => (
          <View key={i} style={{ gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingTop: i ? 12 : 0 }}>
            <Field label={`Day ${i + 1} title`} value={d.title} onChangeText={(v) => day(i, 'title', v)} />
            <Field label="Details" value={d.details} onChangeText={(v) => day(i, 'details', v)} multiline />
            <Pressable onPress={() => set('itinerary', t.itinerary.filter((_, j) => j !== i))} accessibilityRole="button"><T style={{ color: '#b3261e' }}>Remove day {i + 1}</T></Pressable>
          </View>
        ))}
        <Button kind="outline" label="+ Add a day" onPress={() => set('itinerary', [...t.itinerary, { title: `Day ${t.itinerary.length + 1}: `, details: '' }])} style={{ alignSelf: 'flex-start' }} />
      </View>

      {msg ? <T w="medium" style={{ color: msg.startsWith('Saved') ? '#1d6b3c' : '#b3261e' }} accessibilityLiveRegion="polite">{msg}</T> : null}
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button kind="navy" label={busy ? 'Saving…' : 'Save package'} onPress={save} disabled={busy} />
        {!isNew ? <Button kind="outline" label="View on website" href={`/tours/${slug}`} /> : null}
        {!isNew ? <Button kind="outline" label="Delete" onPress={remove} textStyle={{ color: '#b3261e' }} style={{ borderColor: '#b3261e' }} /> : null}
      </View>
    </View>
  );
}

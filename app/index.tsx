import { useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '@/components/layout';
import { Button, Chip, ChipRow, Container, SectionTitle, T } from '@/components/ui';
import { Float, Reveal, Tilt } from '@/components/motion';
import { HeroSlider, TourCarousel } from '@/components/tours';
import { useSite } from '@/lib/site';
import { img, waLink } from '@/lib/api';
import { C, F } from '@/lib/theme';

export default function Home() {
  const { site, error, reload } = useSite();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState('all');

  const cats = site?.categories.filter((c) => site.tours.some((t) => t.category === c.id)) || [];
  const catName = (id: string) => site?.categories.find((c) => c.id === id)?.name;
  const shown = useMemo(() => {
    if (!site) return [];
    if (tab !== 'all') return site.tours.filter((t) => t.category === tab).slice(0, 12);
    return [...site.tours.filter((t) => t.featured), ...site.tours.filter((t) => !t.featured && t.price)].slice(0, 12);
  }, [site, tab]);

  if (!site) {
    return <Page hideFooter><View style={{ padding: 60, alignItems: 'center', gap: 14 }}>
      {error ? <><T>{error}</T><Button label="Try again" onPress={reload} /></> : <ActivityIndicator size="large" color={C.navy} />}
    </View></Page>;
  }
  const s = site.settings;
  const search = () => router.push({ pathname: '/tours', params: q.trim() ? { q: q.trim() } : {} });
  const narrow = width < 700;
  const destinations = s.destinations.map((d, i) => (
    <Reveal key={d.name} kind="tilt" delay={i * 80} style={narrow ? { width: 150 } : { flexGrow: 1, flexBasis: 190, maxWidth: 260 }}>
      <Tilt depth={1.6} accessibilityLabel={`${d.name} tours`} onPress={() => router.push({ pathname: '/tours', params: d.category ? { category: d.category } : { q: d.name } })} style={{ borderRadius: 14 }}>
        <View style={{ height: narrow ? 200 : 170, borderRadius: 14, overflow: 'hidden', backgroundColor: C.soft }}>
          <Image source={{ uri: img(d.image) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <View style={st.destLabel}>
            <Ionicons name="location" size={16} color={C.white} />
            <T w="semi" style={{ color: C.white, fontSize: 17 }}>{d.name}</T>
          </View>
        </View>
      </Tilt>
    </Reveal>
  ));

  return (
    <Page>
      <HeroSlider s={s}>
        <Container style={{ paddingTop: narrow ? 28 : 70 }}>
          <Reveal kind="up">
            <T w="black" accessibilityRole="header" style={{ fontSize: narrow ? 36 : 66, lineHeight: narrow ? 42 : 72, color: '#0d2a5c' }}>
              {s.heroTitle}{'\n'}<T w="black" style={{ color: '#f07c0c', fontSize: narrow ? 36 : 66, lineHeight: narrow ? 42 : 72 }}>{s.heroAccent}</T>
            </T>
          </Reveal>
          <Reveal kind="up" delay={150}>
            <T style={{ fontSize: narrow ? 16 : 18, lineHeight: narrow ? 24 : 27, maxWidth: 480, marginTop: narrow ? 10 : 16 }}>{s.heroText}</T>
          </Reveal>
        </Container>
        <View style={[st.search, narrow && { bottom: 24, flexDirection: 'column', alignItems: 'stretch' }]}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 }}>
            <Ionicons name="location-outline" size={22} color={C.navy} />
            <TextInput value={q} onChangeText={setQ} onSubmitEditing={search} placeholder="Where do you want to go? Manali, Kashmir, Kerala…"
              placeholderTextColor="#6b7891" accessibilityLabel="Where do you want to go?" returnKeyType="search"
              style={{ flex: 1, fontFamily: F.medium, fontSize: 15, color: C.ink, paddingVertical: 14 }} />
          </View>
          <Button label="Search Tours" onPress={search} style={{ borderRadius: 12, minWidth: 190 }} />
        </View>
      </HeroSlider>

      <Container style={{ paddingTop: narrow ? 36 : 56 }}>
        <Reveal><SectionTitle first="Popular" accent="Destinations" sub="Explore India's most loved travel destinations" /></Reveal>
        {narrow ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingVertical: 8 }}>{destinations}</ScrollView>
        ) : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'center' }}>{destinations}</View>}
      </Container>

      <Container style={{ paddingTop: narrow ? 36 : 64 }}>
        <Reveal><SectionTitle first="Our Tour" accent="Packages" sub="Curated journeys for every traveller" /></Reveal>
        <Reveal style={{ marginBottom: narrow ? 12 : 26 }}>
          <ChipRow>
            <Chip label="All" active={tab === 'all'} onPress={() => setTab('all')} />
            {cats.map((c) => <Chip key={c.id} label={c.name} active={tab === c.id} onPress={() => setTab(c.id)} />)}
          </ChipRow>
        </Reveal>
        <TourCarousel tours={shown} catName={catName} />
        <Reveal style={{ alignItems: 'center', marginTop: 30 }}>
          <Button kind="outline" label={`View all ${site.tours.length} tours`} href={tab === 'all' ? '/tours' : `/tours?category=${tab}`} />
        </Reveal>
      </Container>

      <View style={{ backgroundColor: C.soft, marginTop: narrow ? 36 : 64 }}>
        <Container style={{ paddingVertical: 40, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
          <Reveal kind="left" style={{ flexGrow: 3, flexBasis: 560, flexShrink: 1 }}>
            <T w="bold" accessibilityRole="header" style={{ fontSize: 24, color: C.navy, textAlign: 'center', marginBottom: 18 }}>Why Choose My India Trips?</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'center' }}>
              {s.whyUs.map((w, i) => (
                <View key={w} style={{ flexGrow: 1, flexBasis: 130, alignItems: 'center', gap: 8 }}>
                  <Ionicons name={(['shield-checkmark', 'restaurant', 'car', 'heart'] as const)[i % 4]} size={28} color={i % 4 === 0 ? '#1a8f4c' : C.blue} />
                  <T style={{ textAlign: 'center', fontSize: 14 }}>{w}</T>
                </View>
              ))}
            </View>
          </Reveal>
          <Reveal kind="zoom" style={{ flexGrow: 1, flexBasis: 220, alignItems: 'center', paddingVertical: 16 }}>
            <T w="bold" style={{ fontSize: 32, lineHeight: 40, color: C.navy, fontStyle: 'italic', transform: [{ rotate: '-6deg' }] }}>Your Travel{'\n'}Our Passion</T>
          </Reveal>
        </Container>
      </View>

      <Container style={{ paddingVertical: 48, flexDirection: 'row', flexWrap: 'wrap', gap: 32 }}>
        {s.reviews.length ? (
          <Reveal kind="left" style={{ flexGrow: 1, flexBasis: 320, flexShrink: 1, gap: 12 }}>
            <T w="bold" accessibilityRole="header" style={{ fontSize: 22 }}>What Our Travellers Say</T>
            {s.reviews.slice(0, 2).map((r) => (
              <View key={r.name + r.text.slice(0, 10)} style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 8 }}>
                <T style={{ fontStyle: 'italic' }}>“{r.text}”</T>
                <T w="semi">{r.name}{r.city ? `, ${r.city}` : ''}  <T style={{ color: '#c98a00' }}>{'★'.repeat(r.rating)}</T></T>
              </View>
            ))}
          </Reveal>
        ) : null}
        {s.gallery.length ? (
          <Reveal style={{ flexGrow: 2, flexBasis: 480, flexShrink: 1 }}>
            <T w="bold" accessibilityRole="header" style={{ fontSize: 22, marginBottom: 14 }}>Travel Gallery</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {s.gallery.slice(0, 8).map((g, i) => (
                <Tilt key={g} depth={1.8} style={{ flexGrow: 1, flexBasis: narrow ? 140 : 180, height: narrow ? 120 : 160, borderRadius: 10 }}>
                  <Image source={{ uri: img(g) }} style={{ flex: 1, borderRadius: 10 }} resizeMode="cover" accessibilityLabel={`Travel photo ${i + 1}`} />
                </Tilt>
              ))}
            </View>
          </Reveal>
        ) : null}
      </Container>

      <View style={{ backgroundColor: C.navy }}>
        <Container style={{ paddingVertical: 30, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
          <Float><Ionicons name="airplane" size={52} color={C.white} /></Float>
          <Reveal kind="left" style={{ flexGrow: 1, flexBasis: 300, flexShrink: 1 }}>
            <T w="bold" style={{ fontSize: 24, color: C.white }}>Plan Your Dream Trip Today!</T>
            <T style={{ color: '#c9d8f0' }}>Let us help you create unforgettable memories in Incredible India.</T>
          </Reveal>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <Button label="Enquire Now" href="/enquire" />
            <Button kind="light" label="WhatsApp" onPress={() => Linking.openURL(waLink(s.whatsapp, 'Hi My India Trips, I want to plan a trip.'))} />
          </View>
        </Container>
      </View>
    </Page>
  );
}

const st = StyleSheet.create({
  search: { position: 'absolute', left: 20, right: 20, bottom: 40, maxWidth: 1000, alignSelf: 'center', marginHorizontal: 'auto', backgroundColor: C.white, borderRadius: 16, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 8, shadowColor: '#0d2a5c', shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  destLabel: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 30, paddingBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(5,20,50,.55)' },
});

import { useMemo } from 'react';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Page } from '@/components/layout';
import { Chip, Container, SectionTitle, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { TourGrid } from '@/components/tours';
import { useSite } from '@/lib/site';
import { C, F } from '@/lib/theme';

export default function Tours() {
  const { site } = useSite();
  const router = useRouter();
  const { category = '', q = '' } = useLocalSearchParams<{ category?: string; q?: string }>();
  const set = (p: { category?: string; q?: string }) => router.setParams({ category, q, ...p });
  const cats = site?.categories.filter((c) => site.tours.some((t) => t.category === c.id)) || [];
  const list = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return (site?.tours || []).filter((t) => (!category || t.category === category)
      && words.every((w) => `${t.title} ${t.location} ${t.summary} ${t.category}`.toLowerCase().includes(w)));
  }, [site, category, q]);
  const catName = (id: string) => site?.categories.find((c) => c.id === id)?.name;

  return (
    <Page>
      <Container style={{ paddingVertical: 40 }}>
        <Reveal><SectionTitle first="All Tour" accent="Packages" sub={site ? `${list.length} of ${site.tours.length} tours` : ''} /></Reveal>
        <TextInput value={q} onChangeText={(v) => set({ q: v })} placeholder="Search tours: Manali, honeymoon, Kerala…" accessibilityLabel="Search tours"
          placeholderTextColor="#6b7891" style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14, fontFamily: F.regular, fontSize: 15, maxWidth: 620, width: '100%', alignSelf: 'center', marginBottom: 16, color: C.ink }} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 28 }}>
          <Chip label="All" active={!category} onPress={() => set({ category: '' })} />
          {cats.map((c) => <Chip key={c.id} label={c.name} active={category === c.id} onPress={() => set({ category: c.id })} />)}
        </View>
        {list.length ? <TourGrid tours={list} catName={catName} />
          : <T style={{ textAlign: 'center', color: C.muted }}>No tours match. Try another word or WhatsApp us for a custom trip.</T>}
      </Container>
    </Page>
  );
}

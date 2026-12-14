import { useMemo } from 'react';
import { TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Page } from '@/components/layout';
import { Chip, ChipRow, Container, SectionTitle, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { TourGrid, TourListSkeleton } from '@/components/tours';
import { nights, searchTours } from '@/lib/api';
import { useSite } from '@/lib/site';
import { C, F } from '@/lib/theme';
import type { TourCard } from '@/lib/types';

// Quick filters, kept in the link so a filtered list can be shared.
const DUR: Record<string, [string, (n: number) => boolean]> = {
  short: ['1–3 nights', (n) => n >= 1 && n <= 3],
  mid: ['4–6 nights', (n) => n >= 4 && n <= 6],
  long: ['7+ nights', (n) => n >= 7],
};
const BUDGET: Record<string, [string, (p: number) => boolean]> = {
  low: ['Under ₹10k', (p) => p > 0 && p < 10000],
  mid: ['₹10k–20k', (p) => p >= 10000 && p <= 20000],
  high: ['₹20k+', (p) => p > 20000],
};
const SORT: Record<string, [string, (a: TourCard, b: TourCard) => number]> = {
  '': ['Recommended', () => 0],
  low: ['Price: low to high', (a, b) => (a.price || 1e9) - (b.price || 1e9)],
  high: ['Price: high to low', (a, b) => b.price - a.price],
};

type P = { category?: string; q?: string; dur?: string; budget?: string; sort?: string };

export default function Tours() {
  const { site } = useSite();
  const router = useRouter();
  const { category = '', q = '', dur = '', budget = '', sort = '' } = useLocalSearchParams<P>();
  const set = (p: P) => router.setParams({ category, q, dur, budget, sort, ...p });
  const cats = site?.categories.filter((c) => site.tours.some((t) => t.category === c.id)) || [];
  const list = useMemo(() => searchTours(site?.tours || [], q)
    .filter((t) => (!category || t.category === category)
      && (!DUR[dur] || DUR[dur][1](nights(t.duration)))
      && (!BUDGET[budget] || BUDGET[budget][1](t.price)))
    .sort(SORT[sort]?.[1] || SORT[''][1]), [site, category, q, dur, budget, sort]);
  const catName = (id: string) => site?.categories.find((c) => c.id === id)?.name;
  const sorts = Object.keys(SORT);

  return (
    <Page>
      <Container style={{ paddingVertical: 28 }}>
        <Reveal><SectionTitle h1 first="All Tour" accent="Packages" sub={site ? `${list.length} of ${site.tours.length} tours` : ''} /></Reveal>
        <TextInput value={q} onChangeText={(v) => set({ q: v })} placeholder="Search tours: Manali, honeymoon, Kerala…" accessibilityLabel="Search tours"
          placeholderTextColor="#6b7891" style={{ backgroundColor: C.white, borderWidth: 1, borderColor: C.line, borderRadius: 12, padding: 14, fontFamily: F.regular, fontSize: 15, maxWidth: 620, width: '100%', alignSelf: 'center', marginBottom: 16, color: C.ink }} />
        <View style={{ marginBottom: 10 }}>
          <ChipRow>
            <Chip label="All" active={!category} onPress={() => set({ category: '' })} />
            {cats.map((c) => <Chip key={c.id} label={c.name} active={category === c.id} onPress={() => set({ category: c.id })} />)}
          </ChipRow>
        </View>
        <View style={{ marginBottom: 20 }}>
          <ChipRow>
            {Object.entries(DUR).map(([k, [label]]) => <Chip key={k} label={label} active={dur === k} onPress={() => set({ dur: dur === k ? '' : k })} />)}
            {Object.entries(BUDGET).map(([k, [label]]) => <Chip key={k} label={label} active={budget === k} onPress={() => set({ budget: budget === k ? '' : k })} />)}
            <Chip label={`Sort: ${(SORT[sort] || SORT[''])[0]}`} active={!!sort} onPress={() => set({ sort: sorts[(sorts.indexOf(sort) + 1) % sorts.length] })} />
          </ChipRow>
        </View>
        {!site ? <TourListSkeleton count={6} /> : list.length ? <TourGrid tours={list} catName={catName} />
          : <T style={{ textAlign: 'center', color: C.muted }}>No tours match. Try another filter or WhatsApp us for a custom trip.</T>}
      </Container>
    </Page>
  );
}

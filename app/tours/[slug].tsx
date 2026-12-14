import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page } from '@/components/layout';
import { Button, Container, Photo, Skeleton, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { QuickEnquiry, TourCarousel } from '@/components/tours';
import { api, rupees, waLink } from '@/lib/api';
import { useSite } from '@/lib/site';
import { C } from '@/lib/theme';
import type { Tour } from '@/lib/types';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <Reveal style={{ backgroundColor: C.white, borderRadius: 14, padding: 20, gap: 10 }}>
      <T w="bold" h={2} style={{ fontSize: 20 }}>{title}</T>{children}
    </Reveal>
  );
const List = ({ items, icon, color }: { items: string[]; icon: 'checkmark-circle' | 'close-circle'; color: string }) => (
    <View style={{ gap: 6 }}>{items.map((x) => <View key={x} style={{ flexDirection: 'row', gap: 8 }}><Ionicons name={icon} size={18} color={color} style={{ marginTop: 3 }} /><T style={{ flex: 1 }}>{x}</T></View>)}</View>
  );


export default function TourPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { site } = useSite();
  const [tour, setTour] = useState<Tour | null>(null);
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState(0);
  const [open, setOpen] = useState(0);
  const { width } = useWindowDimensions();
  useEffect(() => { setTour(null); api<Tour>(`/api/tours/${slug}`).then(setTour).catch((e) => setError(e.message)); }, [slug]);

  if (!tour) {
    // Keep exactly one H1 while the tour loads or fails, using the title already in the site data.
    const title = site?.tours.find((t) => t.slug === slug)?.title;
    return <Page>{error ? <View style={{ padding: 60, alignItems: 'center', gap: 8 }}><T w="bold" h={1} style={{ fontSize: 26, lineHeight: 34, textAlign: 'center' }}>{title || 'Tour not found'}</T><T>{error}</T></View> : (
      <Container style={{ paddingVertical: width >= 900 ? 28 : 18, gap: 12 }} >
        <Skeleton style={{ height: 14, width: '30%' }} />
        {title ? <T w="bold" h={1} style={{ fontSize: width >= 900 ? 34 : 26, lineHeight: width >= 900 ? 42 : 34 }}>{title}</T> : <Skeleton style={{ height: 28, width: '85%' }} />}
        <Skeleton style={{ height: width >= 900 ? 440 : 260, borderRadius: 14, marginTop: 6 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{[0, 1, 2].map((i) => <Skeleton key={i} style={{ width: 96, height: 64 }} />)}</View>
        {[90, 100, 95, 70].map((w, i) => <Skeleton key={i} style={{ height: 14, width: `${w}%` }} />)}
      </Container>
    )}</Page>;
  }
  const photos = [tour.image, ...tour.gallery].filter(Boolean);
  const wa = site ? waLink(site.settings.whatsapp, `Hi My India Trips, I'm interested in "${tour.title}" (${tour.duration}). Please share details.`) : '';
  const wide = width >= 900;
  const similar = (site?.tours || []).filter((t) => t.category === tour.category && t.slug !== tour.slug).slice(0, 4);

  // Phones: price and enquiry button stay on screen while reading the itinerary.
  const bar = wide ? null : (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line }}>
      <View style={{ flex: 1 }}>
        <T w="bold" style={{ fontSize: 20, lineHeight: 26, color: C.orangeText }}>{tour.price ? rupees(tour.price) : 'Price on request'}</T>
        <T numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: C.muted }}>{tour.price ? 'per person' : tour.duration}</T>
      </View>
      {wa ? (
        <Pressable onPress={() => Linking.openURL(wa)} accessibilityRole="link" accessibilityLabel="Ask on WhatsApp"
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#1a8f4c', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="logo-whatsapp" size={24} color={C.white} />
        </Pressable>
      ) : null}
      <Button label="Enquire" href={{ pathname: '/enquire', params: { tour: tour.title } }} style={{ paddingHorizontal: 26 }} />
    </View>
  );

  return (
    <Page bottom={bar}>
      <Container style={{ paddingVertical: wide ? 28 : 18, gap: wide ? 20 : 14 }}>
        <Reveal>
          <T style={{ color: C.muted, fontSize: 14 }}>{tour.location || site?.categories.find((c) => c.id === tour.category)?.name}</T>
          <T w="bold" h={1} style={{ fontSize: wide ? 34 : 26, lineHeight: wide ? 42 : 34 }}>{tour.title}</T>
          {!wide && tour.duration ? <T w="medium" style={{ color: C.blue, fontSize: 14, marginTop: 2 }}>{tour.duration}</T> : null}
        </Reveal>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ flex: 2, gap: 18, width: '100%' }}>
            <Reveal kind="zoom">
              {photos.length ? <Photo uri={photos[photo]} width={wide ? 860 : width} style={{ width: '100%', height: wide ? 440 : 260, borderRadius: 14 }} label={tour.title} /> : null}
              {photos.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
                  {photos.map((p, i) => (
                    <Pressable key={p} onPress={() => setPhoto(i)} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`}
                      style={{ borderRadius: 8, borderWidth: 3, borderColor: i === photo ? '#f07c0c' : 'transparent' }}>
                      <Photo uri={p} width={96} style={{ width: 96, height: 64, borderRadius: 5 }} />
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </Reveal>
            {tour.description ? <Section title="About this tour">{tour.description.split('\n\n').map((p, i) => <T key={i}>{p}</T>)}</Section> : null}
            {tour.highlights.length ? <Section title="Highlights"><List items={tour.highlights} icon="checkmark-circle" color="#1a8f4c" /></Section> : null}
            {tour.itinerary.length ? (
              <Section title="Itinerary">
                {tour.itinerary.map((d, i) => (
                  <View key={d.title} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                    <Pressable onPress={() => setOpen(open === i ? -1 : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }}
                      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, gap: 10 }}>
                      <T w="semi" style={{ flex: 1 }}>{d.title}</T>
                      <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={20} color={C.navy} />
                    </Pressable>
                    {open === i && d.details ? <T style={{ color: C.muted, paddingBottom: 12 }}>{d.details}</T> : null}
                  </View>
                ))}
              </Section>
            ) : null}
            {tour.included.length || tour.excluded.length ? (
              <Section title="Included / Excluded">
                <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16 }}>
                  <View style={{ flex: 1 }}><List items={tour.included} icon="checkmark-circle" color="#1a8f4c" /></View>
                  <View style={{ flex: 1 }}><List items={tour.excluded} icon="close-circle" color="#b3261e" /></View>
                </View>
              </Section>
            ) : null}
          </View>
          {wide ? (
          <Reveal kind="left" style={{ flex: 1, width: '100%', backgroundColor: C.white, borderRadius: 14, padding: 20, gap: 12 }}>
            <T style={{ color: C.muted }}>{tour.duration}</T>
            {tour.price ? (
              <View>
                {tour.regularPrice > tour.price ? <T style={{ color: C.muted, textDecorationLine: 'line-through' }}>{rupees(tour.regularPrice)}</T> : null}
                <T w="bold" style={{ fontSize: 32, lineHeight: 40, color: C.orangeText }}>{rupees(tour.price)} <T style={{ fontSize: 14, color: C.muted }}>per person</T></T>
              </View>
            ) : <T w="bold" style={{ fontSize: 22, color: C.orangeText }}>Price on request</T>}
            {wa ? <Button kind="outline" label="Ask on WhatsApp" onPress={() => Linking.openURL(wa)} /> : null}
            <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14 }}><QuickEnquiry tour={tour.title} title="Get the best price" /></View>
            {site ? <T style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Or call {site.settings.phone}</T> : null}
          </Reveal>
          ) : null}
        </View>
        {similar.length ? (
          <Reveal style={{ marginTop: 12 }}>
            <T w="bold" h={2} style={{ fontSize: 22, marginBottom: 12 }}>You may also like</T>
            <TourCarousel tours={similar} catName={(id) => site?.categories.find((c) => c.id === id)?.name} />
          </Reveal>
        ) : null}
      </Container>
    </Page>
  );
}

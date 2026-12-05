import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Page } from '@/components/layout';
import { Button, Container, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { api, img, rupees, waLink } from '@/lib/api';
import { useSite } from '@/lib/site';
import { C } from '@/lib/theme';
import type { Tour } from '@/lib/types';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <Reveal style={{ backgroundColor: C.white, borderRadius: 14, padding: 20, gap: 10 }}>
      <T w="bold" accessibilityRole="header" style={{ fontSize: 20 }}>{title}</T>{children}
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

  if (!tour) return <Page><View style={{ padding: 60, alignItems: 'center' }}>{error ? <T>{error}</T> : <ActivityIndicator size="large" color={C.navy} />}</View></Page>;
  const photos = [tour.image, ...tour.gallery].filter(Boolean);
  const wa = site ? waLink(site.settings.whatsapp, `Hi My India Trips, I'm interested in "${tour.title}" (${tour.duration}). Please share details.`) : '';
  const wide = width >= 900;

  return (
    <Page>
      <Container style={{ paddingVertical: 28, gap: 20 }}>
        <Reveal>
          <T style={{ color: C.muted, fontSize: 14 }}>{tour.location || site?.categories.find((c) => c.id === tour.category)?.name}</T>
          <T w="bold" accessibilityRole="header" style={{ fontSize: wide ? 34 : 26, lineHeight: wide ? 42 : 34 }}>{tour.title}</T>
        </Reveal>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ flex: 2, gap: 18, width: '100%' }}>
            <Reveal kind="zoom">
              {photos.length ? <Image source={{ uri: img(photos[photo]) }} style={{ width: '100%', height: wide ? 440 : 260, borderRadius: 14 }} resizeMode="cover" accessibilityLabel={tour.title} /> : null}
              {photos.length > 1 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
                  {photos.map((p, i) => (
                    <Pressable key={p} onPress={() => setPhoto(i)} accessibilityRole="button" accessibilityLabel={`Photo ${i + 1}`}
                      style={{ borderRadius: 8, borderWidth: 3, borderColor: i === photo ? '#f07c0c' : 'transparent' }}>
                      <Image source={{ uri: img(p) }} style={{ width: 96, height: 64, borderRadius: 5 }} />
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
          <Reveal kind="left" style={{ flex: 1, width: '100%', backgroundColor: C.white, borderRadius: 14, padding: 20, gap: 12 }}>
            <T style={{ color: C.muted }}>{tour.duration}</T>
            {tour.price ? (
              <View>
                {tour.regularPrice > tour.price ? <T style={{ color: C.muted, textDecorationLine: 'line-through' }}>{rupees(tour.regularPrice)}</T> : null}
                <T w="bold" style={{ fontSize: 32, lineHeight: 40, color: C.orangeText }}>{rupees(tour.price)} <T style={{ fontSize: 14, color: C.muted }}>per person</T></T>
              </View>
            ) : <T w="bold" style={{ fontSize: 22, color: C.orangeText }}>Price on request</T>}
            <Button label="Send enquiry" href={{ pathname: '/enquire', params: { tour: tour.title } }} />
            {wa ? <Button kind="outline" label="Ask on WhatsApp" onPress={() => Linking.openURL(wa)} /> : null}
            {site ? <T style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>Or call {site.settings.phone}</T> : null}
          </Reveal>
        </View>
      </Container>
    </Page>
  );
}

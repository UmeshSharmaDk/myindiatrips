import { Linking, View } from 'react-native';
import { Link } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page, POLICY_LINKS } from '@/components/layout';
import { Button, Container, SectionTitle, T } from '@/components/ui';
import { Reveal, Tilt } from '@/components/motion';
import { useSite } from '@/lib/site';
import { waLink } from '@/lib/api';
import { C } from '@/lib/theme';

// Booking facts here follow the official terms on the policy pages (30% advance, date change rule): keep them in step.
const STEPS = [
  'Send an enquiry or WhatsApp us with your dates, number of travellers and the tour you like.',
  'We reply within a few hours with a day-by-day itinerary, hotel options and a quote for your group.',
  'Pay a 30% advance by UPI, bank transfer or cash to confirm. The balance is paid on Day 1 of the trip.',
  'We meet you at your pickup point in Delhi or Chandigarh and the trip begins.',
];
const FAQ = [
  ['Where do your tours start?', 'Our Himachal tours start from Delhi or Chandigarh. We pick you up at the airport, railway station or bus stand in either city and drop you back at the end of the trip.'],
  ['Which places do you cover?', 'Manali, Shimla, Kullu, Solang Valley, Atal Tunnel and Sissu in Himachal, plus Kashmir, Leh Ladakh and pilgrimage tours such as Haridwar, Rishikesh and the Char Dham Yatra.'],
  ['Are meals included?', 'Most of our Himachal packages include breakfast and dinner at the hotel. Each tour page lists exactly what is included and what is not.'],
  ['Can I change my travel dates?', 'Yes. You get one free date change if you tell us at least 15 days before the trip, subject to hotel availability.'],
  ['What if I need to cancel?', 'Refunds depend on how early you cancel. The full slabs are on our Cancellation & Refund Policy page linked below.'],
  ['Can you plan a custom trip?', 'Yes. Tell us your budget, dates and the places you want to see, and we will build an itinerary around them for families, couples, friends or groups.'],
];

export default function Contact() {
  const { site } = useSite();
  const s = site?.settings;
  const items = s ? [
    { icon: 'call' as const, title: 'Call us', text: s.phone, go: () => Linking.openURL('tel:' + s.phone.replace(/\s/g, '')) },
    { icon: 'logo-whatsapp' as const, title: 'WhatsApp', text: 'Chat with our team', go: () => Linking.openURL(waLink(s.whatsapp, 'Hi My India Trips, I want to plan a trip.')) },
    { icon: 'mail' as const, title: 'Email', text: s.email, go: () => Linking.openURL('mailto:' + s.email) },
    { icon: 'location' as const, title: 'Office', text: s.address, go: () => Linking.openURL('https://maps.google.com/?q=' + encodeURIComponent('My India Trips ' + s.address)) },
  ] : [];
  return (
    <Page>
      <Container style={{ paddingVertical: 40 }}>
        <Reveal><SectionTitle h1 first="Contact" accent="Us" sub="Pickup from Delhi and Chandigarh: airport, railway station or bus stand." /></Reveal>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18, justifyContent: 'center' }}>
          {items.map((it, i) => (
            <Reveal key={it.title} kind="tilt" delay={i * 90} style={{ flexBasis: 150, flexGrow: 1, maxWidth: 300 }}>
              <Tilt onPress={it.go} accessibilityLabel={`${it.title}: ${it.text}`} style={{ borderRadius: 14 }}>
                <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 22, gap: 8, alignItems: 'center', flex: 1 }}>
                  <Ionicons name={it.icon} size={30} color={C.navy} />
                  <T w="semi" style={{ fontSize: 17 }}>{it.title}</T>
                  <T style={{ color: C.muted, textAlign: 'center' }}>{it.text}</T>
                </View>
              </Tilt>
            </Reveal>
          ))}
        </View>
        <Reveal style={{ alignItems: 'center', marginTop: 30 }}><Button label="Send an enquiry" href="/enquire" /></Reveal>
        <View style={{ gap: 18, marginTop: 36, maxWidth: 860, width: '100%', alignSelf: 'center' }}>
          <Reveal style={{ backgroundColor: C.white, borderRadius: 14, padding: 22, gap: 10 }}>
            <T w="bold" accessibilityRole="header" style={{ fontSize: 20 }}>How booking works</T>
            {STEPS.map((x, i) => <T key={i}><T w="bold" style={{ color: C.navy }}>{i + 1}. </T>{x}</T>)}
          </Reveal>
          <Reveal style={{ backgroundColor: C.white, borderRadius: 14, padding: 22, gap: 14 }}>
            <T w="bold" accessibilityRole="header" style={{ fontSize: 20 }}>Frequently asked questions</T>
            {FAQ.map(([q, a]) => <View key={q} style={{ gap: 4 }}><T w="semi">{q}</T><T style={{ color: C.muted }}>{a}</T></View>)}
          </Reveal>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, rowGap: 8, marginTop: 28 }}>
          {POLICY_LINKS.map((l) => <Link key={l.href} href={l.href}><T w="medium" style={{ color: C.navy, fontSize: 14, textDecorationLine: 'underline' }}>{l.label}</T></Link>)}
        </View>
      </Container>
    </Page>
  );
}

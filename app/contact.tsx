import { Linking, View } from 'react-native';
import { Link } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Page, POLICY_LINKS } from '@/components/layout';
import { Button, Container, SectionTitle, T } from '@/components/ui';
import { Reveal, Tilt } from '@/components/motion';
import { useSite } from '@/lib/site';
import { waLink } from '@/lib/api';
import { C } from '@/lib/theme';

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
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, rowGap: 8, marginTop: 28 }}>
          {POLICY_LINKS.map((l) => <Link key={l.href} href={l.href}><T w="medium" style={{ color: C.navy, fontSize: 14, textDecorationLine: 'underline' }}>{l.label}</T></Link>)}
        </View>
      </Container>
    </Page>
  );
}

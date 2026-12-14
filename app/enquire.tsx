import { useState } from 'react';
import { Linking, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Page } from '@/components/layout';
import { Button, Container, Field, SectionTitle, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { api, waLink } from '@/lib/api';
import { useSite } from '@/lib/site';
import { C } from '@/lib/theme';

export default function Enquire() {
  const params = useLocalSearchParams<{ tour?: string }>();
  const { site } = useSite();
  const [f, setF] = useState({ name: '', phone: '', email: '', tour: params.tour || '', travelDate: '', people: '', message: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = await api<{ id: string }>('/api/enquiries', { method: 'POST', body: f });
      setDone(r.id);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const waText = (id: string) => `Hi My India Trips, my enquiry ID is ${id}.\nName: ${f.name}\nTour: ${f.tour || 'Not decided'}\nDates: ${f.travelDate || '-'}\nTravellers: ${f.people || '-'}\n${f.message}`;

  return (
    <Page>
      <Container style={{ paddingVertical: 40, maxWidth: 760 }}>
        <Reveal><SectionTitle h1 first="Plan My" accent="Trip" sub="Tell us what you have in mind. We reply on WhatsApp or call within a few hours." /></Reveal>
        {done ? (
          <Reveal kind="zoom" style={{ backgroundColor: C.white, borderRadius: 16, padding: 24, gap: 12, alignItems: 'center' }}>
            <T w="bold" style={{ fontSize: 22 }}>Thank you, {f.name.split(' ')[0]}!</T>
            <T style={{ textAlign: 'center' }}>Your enquiry ID is</T>
            <T w="black" selectable style={{ fontSize: 30, color: C.navy, letterSpacing: 1 }}>{done}</T>
            <T style={{ textAlign: 'center', color: C.muted }}>Keep it to check the status any time under Track Enquiry.</T>
            {site ? <Button label="Send it on WhatsApp too" onPress={() => Linking.openURL(waLink(site.settings.whatsapp, waText(done)))} /> : null}
            <Button kind="outline" label="Track my enquiry" href={{ pathname: '/track', params: { id: done } }} />
          </Reveal>
        ) : (
          <Reveal style={{ backgroundColor: C.white, borderRadius: 16, padding: 22, gap: 14 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Your name *" value={f.name} onChangeText={set('name')} autoComplete="name" /></View>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Phone / WhatsApp *" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" /></View>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Email" value={f.email} onChangeText={set('email')} keyboardType="email-address" autoCapitalize="none" /></View>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Tour" value={f.tour} onChangeText={set('tour')} placeholder="e.g. Manali 4N/5D" /></View>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Travel dates" value={f.travelDate} onChangeText={set('travelDate')} placeholder="e.g. 20–25 Dec" /></View>
              <View style={{ flexBasis: 260, flexGrow: 1, flexShrink: 1 }}><Field label="Travellers" value={f.people} onChangeText={set('people')} placeholder="e.g. 2 adults, 1 child" /></View>
            </View>
            <Field label="Anything else?" value={f.message} onChangeText={set('message')} multiline />
            {/* Spam trap: hidden from people, bots fill it in. */}
            <TextInput value={f.website} onChangeText={set('website')} accessibilityLabel="Leave this field empty" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
              style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -9999 }} tabIndex={-1} />
            {error ? <T style={{ color: '#b3261e' }} accessibilityLiveRegion="polite">{error}</T> : null}
            <Button label={busy ? 'Sending…' : 'Send enquiry'} onPress={submit} disabled={busy || !f.name || !f.phone} />
          </Reveal>
        )}
      </Container>
    </Page>
  );
}

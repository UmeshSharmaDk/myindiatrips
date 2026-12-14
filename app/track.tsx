import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Page } from '@/components/layout';
import { Button, Container, Field, SectionTitle, T } from '@/components/ui';
import { Reveal } from '@/components/motion';
import { api } from '@/lib/api';
import { C } from '@/lib/theme';

type Status = { id: string; status: string; tour: string; travelDate: string; createdAt: string; note: string };
const LABEL: Record<string, string> = { new: 'Received: we will contact you shortly', contacted: 'We have contacted you', confirmed: 'Booking confirmed', closed: 'Closed' };

export default function Track() {
  const params = useLocalSearchParams<{ id?: string }>();
  const [id, setId] = useState(params.id || '');
  const [res, setRes] = useState<Status | null>(null);
  const [error, setError] = useState('');
  const look = async (value = id) => {
    setError(''); setRes(null);
    try { setRes(await api<Status>('/api/enquiries/' + value.trim().toUpperCase())); } catch (e) { setError((e as Error).message); }
  };
  useEffect(() => { if (params.id) look(params.id); }, []);
  return (
    <Page>
      <Container style={{ paddingVertical: 40, maxWidth: 620 }}>
        <Reveal><SectionTitle h1 first="Track" accent="Enquiry" sub="Enter the enquiry ID you got after sending your request." /></Reveal>
        <Reveal style={{ backgroundColor: C.white, borderRadius: 16, padding: 22, gap: 14 }}>
          <Field label="Enquiry ID" value={id} onChangeText={setId} placeholder="MIT-XXXXXX" autoCapitalize="characters" onSubmitEditing={() => look()} />
          <Button label="Check status" onPress={() => look()} disabled={!id.trim()} />
          {error ? <T style={{ color: '#b3261e' }}>{error}</T> : null}
          {res ? (
            <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14 }} accessibilityLiveRegion="polite">
              <T w="bold" style={{ fontSize: 18, color: C.navy }}>{LABEL[res.status] || res.status}</T>
              {res.tour ? <T>Tour: {res.tour}</T> : null}
              {res.travelDate ? <T>Dates: {res.travelDate}</T> : null}
              <T style={{ color: C.muted }}>Sent on {new Date(res.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</T>
              {res.note ? <T>Note from us: {res.note}</T> : null}
            </View>
          ) : null}
        </Reveal>
      </Container>
    </Page>
  );
}

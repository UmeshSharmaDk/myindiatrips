import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useAdmin } from '@/lib/admin';
import { Button, Chip, Field, T } from '@/components/ui';
import { waLink } from '@/lib/api';
import { C } from '@/lib/theme';
import type { Enquiry } from '@/lib/types';

const STATUSES: Enquiry['status'][] = ['new', 'contacted', 'confirmed', 'closed'];

function Item({ e }: { e: Enquiry }) {
  const { call, reload } = useAdmin();
  const [note, setNote] = useState(e.note);
  const update = async (body: Partial<Enquiry>) => { await call(`/api/admin/enquiries/${e.id}`, 'PUT', body); await reload(); };
  return (
    <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 16, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <T w="semi" style={{ fontSize: 17 }}>{e.name} · {e.phone}</T>
        <T selectable style={{ color: C.muted }}>{e.id} · {new Date(e.createdAt).toLocaleString('en-IN')}</T>
      </View>
      <T>{[e.tour && `Tour: ${e.tour}`, e.travelDate && `Dates: ${e.travelDate}`, e.people && `Travellers: ${e.people}`, e.email].filter(Boolean).join('  ·  ')}</T>
      {e.message ? <T style={{ color: C.muted }}>{e.message}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {STATUSES.map((s) => <Chip key={s} label={s[0].toUpperCase() + s.slice(1)} active={e.status === s} onPress={() => update({ status: s })} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 220 }}><Field label="Note the customer sees when tracking" value={note} onChangeText={setNote} /></View>
        <Button kind="outline" label="Save note" onPress={() => update({ note })} disabled={note === e.note} />
        <Button label="WhatsApp" onPress={() => Linking.openURL(waLink(e.phone.startsWith('+') || e.phone.replace(/\D/g, '').length > 10 ? e.phone : '91' + e.phone, `Hi ${e.name}, thanks for your enquiry ${e.id} with My India Trips.`))} />
        <Button kind="navy" label="Call" onPress={() => Linking.openURL('tel:' + e.phone.replace(/\s/g, ''))} />
      </View>
    </View>
  );
}

export default function Enquiries() {
  const { data } = useAdmin();
  const [filter, setFilter] = useState<string>('new');
  if (!data) return null;
  const list = data.enquiries.filter((e) => filter === 'all' || e.status === filter);
  return (
    <View style={{ gap: 14 }}>
      <T w="bold" accessibilityRole="header" style={{ fontSize: 26 }}>Enquiries</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['new', 'contacted', 'confirmed', 'closed', 'all'].map((s) => (
          <Chip key={s} label={`${s[0].toUpperCase() + s.slice(1)} (${s === 'all' ? data.enquiries.length : data.enquiries.filter((e) => e.status === s).length})`} active={filter === s} onPress={() => setFilter(s)} />
        ))}
      </View>
      {list.map((e) => <Item key={e.id + e.status + e.note} e={e} />)}
      {!list.length ? <T style={{ color: C.muted }}>Nothing here.</T> : null}
    </View>
  );
}

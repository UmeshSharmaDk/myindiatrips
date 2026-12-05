import { View } from 'react-native';
import { useAdmin } from '@/lib/admin';
import { Button, T } from '@/components/ui';
import { C } from '@/lib/theme';

export default function Dashboard() {
  const { data } = useAdmin();
  if (!data) return null;
  const stats = [
    ['Published packages', data.tours.filter((t) => t.published).length],
    ['Drafts', data.tours.filter((t) => !t.published).length],
    ['New enquiries', data.enquiries.filter((e) => e.status === 'new').length],
    ['Confirmed bookings', data.enquiries.filter((e) => e.status === 'confirmed').length],
  ] as const;
  return (
    <View style={{ gap: 20 }}>
      <T w="bold" accessibilityRole="header" style={{ fontSize: 26 }}>Dashboard</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {stats.map(([label, n]) => (
          <View key={label} style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, flexBasis: 180, flexGrow: 1 }}>
            <T w="bold" style={{ fontSize: 30, lineHeight: 38, color: C.navy }}>{n}</T><T style={{ color: C.muted }}>{label}</T>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
        <Button label="+ New package" href="/admin/tour/new" />
        <Button kind="outline" label="See enquiries" href="/admin/enquiries" />
      </View>
      <View style={{ backgroundColor: C.white, borderRadius: 14, padding: 18, gap: 10 }}>
        <T w="semi" style={{ fontSize: 17 }}>Latest enquiries</T>
        {data.enquiries.slice(0, 6).map((e) => (
          <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, flexWrap: 'wrap' }}>
            <T w="medium">{e.name} · {e.tour || 'No tour picked'}</T>
            <T style={{ color: C.muted }}>{e.status} · {new Date(e.createdAt).toLocaleDateString('en-IN')}</T>
          </View>
        ))}
        {!data.enquiries.length ? <T style={{ color: C.muted }}>No enquiries yet.</T> : null}
      </View>
    </View>
  );
}

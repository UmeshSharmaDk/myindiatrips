import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAdmin } from '@/lib/admin';
import { Button, Field, T, useNarrow } from '@/components/ui';
import { img, rupees } from '@/lib/api';
import { C } from '@/lib/theme';

export default function AdminTours() {
  const { data } = useAdmin();
  const router = useRouter();
  const [q, setQ] = useState('');
  const narrow = useNarrow();
  if (!data) return null;
  const price = (t: (typeof data.tours)[number]) => <T w="semi">{t.price ? rupees(t.price) : 'On request'}</T>;
  const badge = (t: (typeof data.tours)[number]) => (
    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: t.published ? '#e3f4ea' : '#eef1f6' }}>
      <T w="semi" style={{ fontSize: 12, lineHeight: 16, color: t.published ? '#1d6b3c' : '#4a5672' }}>{t.published ? 'Published' : 'Draft'}</T>
    </View>
  );
  const list = data.tours.filter((t) => (t.title + t.slug + t.category).toLowerCase().includes(q.toLowerCase()));
  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <T w="bold" accessibilityRole="header" style={{ fontSize: 26 }}>Packages ({data.tours.length})</T>
        <Button label="+ New package" href="/admin/tour/new" />
      </View>
      <Field label="Search" value={q} onChangeText={setQ} placeholder="Package name" />
      <View style={{ backgroundColor: C.white, borderRadius: 14, overflow: 'hidden' }}>
        {list.map((t) => (
          <Pressable key={t.slug} onPress={() => router.push(`/admin/tour/${t.slug}`)} accessibilityRole="link" accessibilityLabel={`Edit ${t.title}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            {t.image ? <Image source={{ uri: img(t.image) }} resizeMethod="resize" style={{ width: 64, height: 44, borderRadius: 6 }} /> : <View style={{ width: 64, height: 44, borderRadius: 6, backgroundColor: C.soft }} />}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T w="semi" numberOfLines={narrow ? 2 : 1}>{t.title}</T>
              <T style={{ fontSize: 13, color: C.muted }}>{t.duration} · {data.categories.find((c) => c.id === t.category)?.name || t.category}{t.featured ? ' · on home page' : ''}</T>
              {narrow ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>{price(t)}{badge(t)}</View> : null}
            </View>
            {narrow ? null : <>{price(t)}{badge(t)}</>}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

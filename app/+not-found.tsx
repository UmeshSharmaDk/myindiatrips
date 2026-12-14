import { View } from 'react-native';
import { Page } from '@/components/layout';
import { Button, T } from '@/components/ui';

export default function NotFound() {
  return (
    <Page>
      <View style={{ padding: 60, alignItems: 'center', gap: 16 }}>
        <T w="bold" h={1} style={{ fontSize: 26 }}>Page not found</T>
        <T>This page has moved. Our tours are all one tap away.</T>
        <Button label="See all tours" href="/tours" />
      </View>
    </Page>
  );
}

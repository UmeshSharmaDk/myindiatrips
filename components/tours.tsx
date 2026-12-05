import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { C } from '@/lib/theme';
import { img, rupees } from '@/lib/api';
import type { Settings, TourCard as Card } from '@/lib/types';
import { T } from './ui';
import { Reveal, Tilt, useScrollY } from './motion';

export function TourCard({ t, catName, delay = 0 }: { t: Card; catName?: string; delay?: number }) {
  const router = useRouter();
  return (
    <Reveal kind="tilt" delay={delay} style={{ flexGrow: 1, flexBasis: 260, maxWidth: 400 }}>
      <Tilt onPress={() => router.push(`/tours/${t.slug}`)} accessibilityLabel={`${t.title}, ${t.duration}`} style={{ borderRadius: 14 }}>
        <View style={s.card}>
          <View>
            {t.image ? <Image source={{ uri: img(t.image) }} style={{ width: '100%', height: 170 }} resizeMode="cover" accessibilityIgnoresInvertColors />
              : <View style={{ height: 170, backgroundColor: C.soft }} />}
            {catName ? <View style={s.badge}><T w="semi" style={{ fontSize: 12, color: C.navy, lineHeight: 16 }}>{catName}</T></View> : null}
            {t.regularPrice > t.price && t.price ? (
              <View style={[s.badge, { left: 'auto', right: 12, backgroundColor: C.orange }]}>
                <T w="semi" style={{ fontSize: 12, color: C.white, lineHeight: 16 }}>{Math.round((1 - t.price / t.regularPrice) * 100)}% off</T>
              </View>
            ) : null}
          </View>
          <View style={{ padding: 16, gap: 4, flex: 1 }}>
            <T w="semi" numberOfLines={2} style={{ fontSize: 17, lineHeight: 24 }}>{t.title}</T>
            <T style={{ fontSize: 14, color: C.muted }}>{t.duration || ' '}</T>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              {t.price ? <>
                <T w="bold" style={{ fontSize: 22, lineHeight: 30, color: C.orangeText }}>{rupees(t.price)}</T>
                {t.regularPrice > t.price ? <T style={{ fontSize: 13, color: C.muted, textDecorationLine: 'line-through' }}>{rupees(t.regularPrice)}</T> : null}
                <T style={{ fontSize: 13, color: C.muted }}>per person</T>
              </> : <T w="semi" style={{ fontSize: 16, color: C.orangeText }}>Price on request</T>}
            </View>
            <T w="semi" style={{ marginTop: 'auto', paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line, textAlign: 'center', color: C.blue, fontSize: 14 }}>View Details  →</T>
          </View>
        </View>
      </Tilt>
    </Reveal>
  );
}

export function TourGrid({ tours, catName }: { tours: Card[]; catName?: (id: string) => string | undefined }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, justifyContent: 'center' }}>
      {tours.map((t, i) => <TourCard key={t.slug} t={t} catName={catName?.(t.category)} delay={(i % 4) * 90} />)}
    </View>
  );
}

/** Hero: photos cross-fade every 5 s with a slow zoom, and drift slower than the page when scrolling. */
export function HeroSlider({ s, children }: { s: Settings; children: React.ReactNode }) {
  const slides = s.heroSlides.length ? s.heroSlides : [{ image: '', caption: '' }];
  const [i, setI] = useState(0);
  const fades = useRef(slides.map((_, k) => new Animated.Value(k === 0 ? 1 : 0))).current;
  const zoom = useRef(new Animated.Value(0)).current;
  const scrollY = useScrollY();
  const { width } = useWindowDimensions();
  const native = Platform.OS !== 'web';

  useEffect(() => {
    const timer = setInterval(() => setI((k) => (k + 1) % slides.length), 5000);
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(zoom, { toValue: 1, duration: 12000, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      Animated.timing(zoom, { toValue: 0, duration: 12000, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]));
    loop.start();
    return () => { clearInterval(timer); loop.stop(); };
  }, [slides.length]);
  useEffect(() => {
    fades.forEach((f, k) => Animated.timing(f, { toValue: k === i ? 1 : 0, duration: 1100, useNativeDriver: native }).start());
  }, [i]);

  const parallax = scrollY ? scrollY.interpolate({ inputRange: [0, 600], outputRange: [0, 160], extrapolate: 'clamp' }) : 0;
  const height = width < 700 ? 620 : 600;
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: C.navy }}>
      <Animated.View style={{ ...StyleSheet.absoluteFillObject, top: -80, transform: [{ translateY: parallax as never }] }}>
        {slides.map((sl, k) => (
          <Animated.Image key={k} source={{ uri: img(sl.image) }} accessibilityLabel={sl.caption}
            style={{ ...StyleSheet.absoluteFillObject, opacity: fades[k], transform: [{ scale: zoom.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1.18] }) }] }} resizeMode="cover" />
        ))}
      </Animated.View>
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
        colors={width < 700 ? ['rgba(245,248,252,.95)', 'rgba(245,248,252,.8)', 'rgba(245,248,252,.35)'] : ['rgba(245,248,252,.96)', 'rgba(245,248,252,.72)', 'rgba(245,248,252,0)']}
        locations={[0, 0.4, width < 700 ? 1 : 0.68]} start={width < 700 ? { x: 0, y: 0 } : { x: 0, y: 0.5 }} end={width < 700 ? { x: 0, y: 1 } : { x: 1, y: 0.5 }} />
      {children}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: width < 700 ? 178 : 130, alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', width: '100%', maxWidth: 1240, paddingHorizontal: 20 }}>
        {slides.map((sl, k) => (
          <Pressable key={k} onPress={() => setI(k)} accessibilityRole="button" accessibilityLabel={`Show photo: ${sl.caption}`} hitSlop={14}
            style={{ width: k === i ? 34 : 12, height: 12, borderRadius: 6, backgroundColor: k === i ? '#f07c0c' : 'rgba(13,59,122,.35)' }} />
        ))}
        <T w="medium" style={{ marginLeft: 8, fontSize: 13, color: C.navy }}>{slides[i]?.caption}</T>
      </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: 14, overflow: 'hidden', flex: 1 },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: C.white, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
});

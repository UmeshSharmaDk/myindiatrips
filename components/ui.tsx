import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle, type TextInputProps } from 'react-native';
import { img, imgSrcSet } from '@/lib/api';
import { Link, type Href } from 'expo-router';
import { C, F, MAX } from '@/lib/theme';
import { CSS } from '@/components/motion';

const web = Platform.OS === 'web';

/** `h` marks the text as a heading of that level (h1 only for the page's main heading; web renders <h1>/<h2>/<h3>). */
export function T({ style, w = 'regular', h, ...p }: TextProps & { w?: keyof typeof F; h?: 1 | 2 | 3 }) {
  const heading = h ? ({ accessibilityRole: 'header', 'aria-level': h } as TextProps) : null;
  return <Text {...p} {...heading} style={[{ fontFamily: F[w], color: C.ink, fontSize: 15, lineHeight: 23 }, style]} />;
}

/** Grey pulsing block that stands in for text or a photo while it loads. On the web the pulse is a CSS animation,
 *  so a page full of loading photos costs the main thread nothing. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const a = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (web) return;
    const go = (v: number) => Animated.timing(a, { toValue: v, duration: 700, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([go(1), go(0.55)]));
    loop.start(); return () => loop.stop();
  }, []);
  if (web) return <View style={[{ backgroundColor: '#dfe6f0', borderRadius: 8 }, CSS.pulse, style]} />;
  return <Animated.View style={[{ backgroundColor: '#dfe6f0', borderRadius: 8, opacity: a }, style]} />;
}

/** A photo resized by the server to `width` (how wide it shows), with a skeleton until it has loaded.
 *  If the small copy fails, it falls back to the original. `priority`: the page's main photo (loads first, not lazily). */
export function Photo({ uri, width, style, label, priority }: { uri?: string; width: number; style?: StyleProp<ViewStyle>; label?: string; priority?: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(() => { setLoaded(false); setFull(false); }, [uri]);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {loaded ? null : <Skeleton style={[StyleSheet.absoluteFill, { borderRadius: 0 }]} />}
      {uri && Platform.OS === 'web' ? (
        // A real <img> on the web (react-native-web's Image is a background-image): lazy loading, srcset sized to the
        // slot it fills, and object-fit so the photo keeps its shape.
        <img src={full ? img(uri) : img(uri, width)} srcSet={full ? undefined : imgSrcSet(uri)} sizes={priority ? '100vw' : `auto, ${Math.round(width)}px`}
          loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} decoding="async" alt={label || ''} draggable={false}
          onLoad={() => setLoaded(true)} onError={() => (full ? setLoaded(true) : setFull(true))}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      ) : uri ? <Image source={{ uri: img(uri, full ? undefined : width) }} resizeMode="cover" style={StyleSheet.absoluteFill} accessibilityLabel={label}
        accessibilityIgnoresInvertColors onLoad={() => setLoaded(true)} onError={() => (full ? setLoaded(true) : setFull(true))} /> : null}
    </View>
  );
}

/** Phone-width screen (website on a phone, and the Android/iOS apps). */
export const useNarrow = () => useWindowDimensions().width < 700;

/** Chips: one swipeable line on phones, wrapped and centred on wider screens. */
export function ChipRow({ children }: { children: ReactNode }) {
  if (useNarrow()) {
    return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{children}</ScrollView>;
  }
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>{children}</View>;
}

export const Container = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ width: '100%', maxWidth: MAX, alignSelf: 'center', paddingHorizontal: 20 }, style]}>{children}</View>
);

export function SectionTitle({ first, accent, sub, h1 }: { first: string; accent: string; sub?: string; h1?: boolean }) {
  const narrow = useNarrow();
  return (
    <View style={{ alignItems: 'center', marginBottom: narrow ? 16 : 24 }}>
      <T w="bold" h={h1 ? 1 : 2} style={{ fontSize: narrow ? 25 : 30, lineHeight: narrow ? 32 : 38, textAlign: 'center' }}>
        {first} <Text style={{ color: C.blue }}>{accent}</Text>
      </T>
      {sub ? <T style={{ color: C.muted, marginTop: 4, textAlign: 'center' }}>{sub}</T> : null}
    </View>
  );
}

type BtnProps = { label: string; onPress?: () => void; href?: Href; url?: string; kind?: 'orange' | 'navy' | 'outline' | 'light'; style?: StyleProp<ViewStyle>; disabled?: boolean; textStyle?: StyleProp<TextStyle> };
export function Button({ label, onPress, href, url, kind = 'orange', style, disabled, textStyle }: BtnProps) {
  const bg = { orange: C.orange, navy: C.navy, outline: 'transparent', light: C.white }[kind];
  const fg = { orange: C.white, navy: C.white, outline: C.navy, light: C.navy }[kind];
  const s = [styles.btn, { backgroundColor: bg, borderColor: kind === 'outline' ? C.navy : bg, opacity: disabled ? 0.6 : 1 }, style];
  const text = <T w="semi" style={[{ color: fg, fontSize: 16 }, textStyle]}>{label}</T>;
  if (href) return <Link href={href} asChild><Pressable style={StyleSheet.flatten(s)} accessibilityRole="link">{text}</Pressable></Link>;
  return (
    <Pressable style={s} disabled={disabled} accessibilityRole={url ? 'link' : 'button'}
      onPress={url ? () => Linking.openURL(url) : onPress}>{text}</Pressable>
  );
}

export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6, flexGrow: 1 }}>
      <T w="medium" style={{ fontSize: 13, color: C.muted }}>{label}</T>
      <TextInput placeholderTextColor="#7b879c" accessibilityLabel={label} {...p}
        style={[styles.input, p.multiline && { minHeight: 110, textAlignVertical: 'top' }, style]} />
    </View>
  );
}

export const Chip = ({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}
    style={[styles.chip, active && { backgroundColor: C.navy, borderColor: C.navy }]}>
    <T w="medium" style={{ fontSize: 14, color: active ? C.white : C.navy }}>{label}</T>
  </Pressable>
);

export const styles = StyleSheet.create({
  btn: { minHeight: 48, paddingHorizontal: 22, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  input: { borderWidth: 1, borderColor: '#cfd9e8', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, fontFamily: F.regular, color: C.ink, backgroundColor: C.white },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: '#cdd8ea', backgroundColor: C.white, justifyContent: 'center' },
  card: { backgroundColor: C.white, borderRadius: 14, overflow: 'hidden' },
});

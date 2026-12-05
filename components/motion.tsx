import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle, type StyleProp } from 'react-native';

// Scroll position shared by every animation on a page. Works the same on web, Android and iOS.
type Scroll = { y: Animated.Value; subscribe: (fn: () => void) => () => void };
const ScrollCtx = createContext<Scroll | null>(null);

export function useScrollMotion() {
  const y = useRef(new Animated.Value(0)).current;
  const subs = useRef(new Set<() => void>()).current;
  const value: Scroll = { y, subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } };
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
    useNativeDriver: false,
    listener: () => subs.forEach((fn) => fn()),
  });
  return { value, onScroll, notify: () => subs.forEach((fn) => fn()) };
}
export const ScrollMotion = ({ value, children }: { value: Scroll; children: ReactNode }) => <ScrollCtx.Provider value={value}>{children}</ScrollCtx.Provider>;
export const useScrollY = () => useContext(ScrollCtx)?.y;

type RevealKind = 'up' | 'tilt' | 'left' | 'zoom';
/** Plays once when the block scrolls into view: fade up, 3D tilt up, slide in or zoom. */
export function Reveal({ children, kind = 'up', delay = 0, style }: { children: ReactNode; kind?: RevealKind; delay?: number; style?: StyleProp<ViewStyle> }) {
  const ctx = useContext(ScrollCtx);
  const ref = useRef<View>(null);
  const t = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);
  const { height } = useWindowDimensions();

  useEffect(() => {
    if (shown) return;
    const check = () => ref.current?.measureInWindow((_x, y) => {
      if (y < height * 0.92) {
        setShown(true);
        Animated.timing(t, { toValue: 1, duration: 750, delay, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
      }
    });
    const timer = setTimeout(check, 60); // items already on screen
    const off = ctx?.subscribe(check);
    return () => { clearTimeout(timer); off?.(); };
  }, [shown, height]);

  const lerp = (from: number, to = 0) => t.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const transform = {
    up: [{ translateY: lerp(50) }],
    tilt: [{ perspective: 900 }, { rotateX: t.interpolate({ inputRange: [0, 1], outputRange: ['35deg', '0deg'] }) }, { translateY: lerp(70) }],
    left: [{ translateX: lerp(-70) }],
    zoom: [{ scale: lerp(0.85, 1) }],
  }[kind];
  return (
    <Animated.View ref={ref as never} collapsable={false} style={{ ...StyleSheet.flatten(style), opacity: t, transform: transform as never }}>
      {children}
    </Animated.View>
  );
}

/** Tilts in 3D when hovered (web) or pressed (phones). */
export function Tilt({ children, style, onPress, depth = 1, accessibilityLabel }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; depth?: number; accessibilityLabel?: string;
}) {
  const a = useRef(new Animated.Value(0)).current;
  const go = (v: number) => Animated.spring(a, { toValue: v, useNativeDriver: Platform.OS !== 'web', friction: 7, tension: 60 }).start();
  return (
    <Pressable onPress={onPress} onHoverIn={() => go(1)} onHoverOut={() => go(0)} onPressIn={() => go(1)} onPressOut={() => go(0)}
      accessibilityRole={onPress ? 'link' : undefined} accessibilityLabel={accessibilityLabel} style={style}>
      <Animated.View style={{
        flex: 1,
        transform: [
          { perspective: 900 },
          { rotateX: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${6 * depth}deg`] }) },
          { rotateY: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${-9 * depth}deg`] }) },
          { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
        ],
        shadowColor: '#0d2a5c', shadowOpacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.25] }) as never,
        shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 3,
      }}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Slow endless drift for decorative elements (the plane, badges). */
export function Float({ children, range = 12, duration = 2600 }: { children: ReactNode; range?: number; duration?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' }),
    ]));
    loop.start(); return () => loop.stop();
  }, []);
  return <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -range] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-4deg', '4deg'] }) }] }}>{children}</Animated.View>;
}

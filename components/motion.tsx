import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View, type ViewStyle, type StyleProp } from 'react-native';

// Scroll position shared by every animation on a page. The Android and iOS apps show pages without animations
// (owner's choice): there Reveal, Tilt and Float render their content as is; Reveal still reports `onShow`.
// On phones the scroll value is driven on the UI thread (parallax never waits for JS), and
// scroll-in checks compare plain numbers instead of asking the native side for positions.
const native = Platform.OS !== 'web';
type Scroll = { y: Animated.Value; offset: () => number; subscribe: (fn: (y: number) => void) => () => void };
const ScrollCtx = createContext<Scroll | null>(null);

export function useScrollMotion() {
  return useRef((() => {
    const y = new Animated.Value(0);
    const subs = new Set<(y: number) => void>();
    let last = 0;
    const notify = () => subs.forEach((fn) => fn(last));
    const value: Scroll = { y, offset: () => last, subscribe: (fn) => { subs.add(fn); return () => { subs.delete(fn); }; } };
    const onScroll = Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
      useNativeDriver: native,
      listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => { last = e.nativeEvent.contentOffset.y; notify(); },
    });
    return { value, onScroll, notify };
  })()).current;
}
export const ScrollMotion = ({ value, children }: { value: Scroll; children: ReactNode }) => <ScrollCtx.Provider value={value}>{children}</ScrollCtx.Provider>;
export const useScrollY = () => useContext(ScrollCtx)?.y;

type RevealKind = 'up' | 'tilt' | 'left' | 'zoom';
/** Plays once when the block scrolls into view: fade up, 3D tilt up, slide in or zoom.
 *  `onShow` fires at the same moment (used to load more of a long list). */
export function Reveal({ children, kind = 'up', delay = 0, style, onShow }: { children?: ReactNode; kind?: RevealKind; delay?: number; style?: StyleProp<ViewStyle>; onShow?: () => void }) {
  const ctx = useContext(ScrollCtx);
  const ref = useRef<View>(null);
  const t = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(false);
  const top = useRef<number | null>(null); // position inside the page, measured once per layout
  const { height } = useWindowDimensions();

  const done = useRef(false);
  const check = (scroll: number) => {
    if (done.current || top.current === null || top.current - scroll >= height * 0.92) return;
    done.current = true;
    setShown(true);
    onShow?.();
    Animated.timing(t, { toValue: 1, duration: 750, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  };
  const measure = () => ref.current?.measureInWindow((_x, y) => {
    const scroll = ctx?.offset() ?? 0;
    top.current = y + scroll;
    check(scroll);
  });

  useEffect(() => {
    if (shown || (native && !onShow)) return;
    return ctx?.subscribe(check);
  }, [shown, height]);

  const lerp = (from: number, to = 0) => t.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const transform = {
    up: [{ translateY: lerp(50) }],
    tilt: [{ perspective: 900 }, { rotateX: t.interpolate({ inputRange: [0, 1], outputRange: ['35deg', '0deg'] }) }, { translateY: lerp(70) }],
    left: [{ translateX: lerp(-70) }],
    zoom: [{ scale: lerp(0.85, 1) }],
  }[kind];
  if (native) return <View ref={ref} collapsable={false} onLayout={shown || !onShow ? undefined : measure} style={style}>{children}</View>;
  return (
    <Animated.View ref={ref as never} collapsable={false} onLayout={shown ? undefined : measure} style={{ ...StyleSheet.flatten(style), opacity: t, transform: transform as never }}>
      {children}
    </Animated.View>
  );
}

/** Tilts in 3D when hovered (web) or pressed (phones). */
export function Tilt({ children, style, onPress, depth = 1, accessibilityLabel }: {
  children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; depth?: number; accessibilityLabel?: string;
}) {
  const a = useRef(new Animated.Value(0)).current;
  if (native) {
    return (
      <Pressable onPress={onPress} accessibilityRole={onPress ? 'link' : undefined} accessibilityLabel={accessibilityLabel} style={style}>
        <View style={{ flex: 1, shadowColor: '#0d2a5c', shadowOpacity: 0.12, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 3 }}>{children}</View>
      </Pressable>
    );
  }
  const go = (v: number) => Animated.spring(a, { toValue: v, useNativeDriver: native, friction: 7, tension: 60 }).start();
  return (
    <Pressable onPress={onPress} onHoverIn={native ? undefined : () => go(1)} onHoverOut={native ? undefined : () => go(0)} onPressIn={() => go(1)} onPressOut={() => go(0)}
      accessibilityRole={onPress ? 'link' : undefined} accessibilityLabel={accessibilityLabel} style={style}>
      <Animated.View style={{
        flex: 1,
        transform: [
          { perspective: 900 },
          { rotateX: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${6 * depth}deg`] }) },
          { rotateY: a.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${-9 * depth}deg`] }) },
          { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
        ],
        shadowColor: '#0d2a5c', shadowOpacity: native ? 0.12 : a.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.25] }) as never,
        shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 3,
      }}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/** Endless web animations as CSS keyframes (react-native-web compiles `animationKeyframes` from StyleSheet.create):
 *  the browser runs them off the main thread, where Animated loops would update styles from JS on every frame. */
const kf = (k: Record<string, object>) => [k] as never;
export const CSS = StyleSheet.create({
  pulse: { animationKeyframes: kf({ '0%': { opacity: 0.55 }, '50%': { opacity: 1 }, '100%': { opacity: 0.55 } }), animationDuration: '1400ms', animationIterationCount: 'infinite' },
  float: { animationKeyframes: kf({ '0%': { transform: 'translateY(0px) rotate(-4deg)' }, '50%': { transform: 'translateY(-12px) rotate(4deg)' }, '100%': { transform: 'translateY(0px) rotate(-4deg)' } }),
    animationDuration: '5200ms', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  zoom: { animationKeyframes: kf({ '0%': { transform: 'scale(1.04)' }, '50%': { transform: 'scale(1.18)' }, '100%': { transform: 'scale(1.04)' } }),
    animationDuration: '24000ms', animationTimingFunction: 'ease-in-out', animationIterationCount: 'infinite' },
  fade: { transitionProperty: 'opacity', transitionDuration: '1100ms' },
} as never) as Record<'pulse' | 'float' | 'zoom' | 'fade', ViewStyle>;

/** Slow endless drift for decorative elements (the plane, badges). Web only; the apps show them still. */
export function Float({ children }: { children: ReactNode }) {
  if (native) return <>{children}</>;
  return <View style={CSS.float}>{children}</View>;
}

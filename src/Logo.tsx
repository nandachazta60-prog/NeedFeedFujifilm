import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Text, View } from 'react-native';
import { C, F } from './theme';

/** Tanda KenKa: satu batang dan dua kelopak yang membentuk huruf K. Bentuk yang sama ada di assets/logo.svg. */
export function Mark({ size, stem = '#fff', bloom = false }: { size: number; stem?: string; bloom?: boolean }) {
  const open = useRef([new Animated.Value(bloom ? 0 : 1), new Animated.Value(bloom ? 0 : 1)]).current;
  useEffect(() => {
    if (!bloom) return;
    AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((still) => {
      if (still) { open.forEach((v) => v.setValue(1)); return; }
      Animated.stagger(110, open.map((v) => Animated.timing(v, {
        toValue: 1, duration: 520, delay: 150, easing: Easing.out(Easing.back(1.6)), useNativeDriver: Platform.OS !== 'web',
      }))).start();
    });
  }, []);
  const petal = size * 0.49;
  const base = { position: 'absolute' as const, left: size * 0.3, width: petal, height: petal };
  return (
    <View style={{ width: size * 0.79, height: size }}>
      <View style={{ width: size * 0.26, height: size, borderRadius: size * 0.13, backgroundColor: stem }} />
      <Animated.View style={[base, {
        top: 0, backgroundColor: C.petal, borderTopLeftRadius: petal, borderBottomRightRadius: petal,
        transformOrigin: 'bottom left', transform: [{ scale: open[0] }],
      }]} />
      <Animated.View style={[base, {
        bottom: 0, backgroundColor: C.sun, borderBottomLeftRadius: petal, borderTopRightRadius: petal,
        transformOrigin: 'top left', transform: [{ scale: open[1] }],
      }]} />
    </View>
  );
}

/** Tanda dan nama, dipakai di Beranda. */
export const Logo = ({ size }: { size: number }) => (
  <View accessible accessibilityRole="header" accessibilityLabel="KenKa" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.2 }}>
    <Mark size={size} bloom />
    <Text style={{ fontFamily: F.title, fontSize: size * 0.98, lineHeight: size * 1.15, letterSpacing: -size * 0.025, color: '#fff' }}>KenKa</Text>
  </View>
);

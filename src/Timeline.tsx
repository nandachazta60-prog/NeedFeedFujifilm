import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { clamp, type Clip } from './edit';
import { C, F } from './theme';
import { frame } from './video';

const COUNT = 8;
let kept = { uri: '', shots: [] as string[] }; // strip video terakhir, dipakai lagi saat pindah tab
const GRIP = 16;
const MIN = 1; // detik
export const clock = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

type Handle = 'start' | 'end' | 'cover';
/** Posisi putar di luar state editor, supaya saat video berjalan hanya garisnya yang digambar ulang. */
export type Playhead = { t: number; show: (t: number) => void };

function Head({ playhead, at }: { playhead: Playhead; at: (t: number) => number }) {
  const [t, setT] = useState(playhead.t);
  useEffect(() => {
    playhead.show = setT;
    setT(playhead.t);
    return () => { playhead.show = () => {}; };
  }, [playhead]);
  return <View style={[s.head, { left: at(t) }]} />;
}

/** Strip gambar video. Mode potong menggeser awal dan akhir, mode cover memilih satu bingkai. */
export function Timeline({ uri, clip, mode, playhead, onChange }: {
  uri: string; clip: Clip; mode: 'potong' | 'cover'; playhead: Playhead;
  onChange: (patch: Partial<Clip>, at: number) => void;
}) {
  const [width, setWidth] = useState(0);
  const [shots, setShots] = useState<string[]>(() => (kept.uri === uri ? kept.shots : []));
  const held = useRef<Handle>('start');
  const span = Math.max(1, width - GRIP * 2);
  const x = (t: number) => (t / clip.duration) * span;

  useEffect(() => {
    let live = true;
    if (kept.uri !== uri) kept = { uri, shots: [] };
    const mine = kept;
    setShots([...mine.shots]);
    (async () => {
      for (let i = mine.shots.length; i < COUNT && live; i++) {
        const shot = await frame(uri, ((i + 0.5) / COUNT) * clip.duration, 160).catch(() => '');
        if (!live) return;
        mine.shots[i] = shot;
        setShots([...mine.shots]);
      }
    })();
    return () => { live = false; };
  }, [uri]);

  const move = (px: number) => {
    const t = clamp(((px - GRIP) / span) * clip.duration, 0, clip.duration);
    const least = Math.min(MIN, clip.duration);
    if (held.current === 'cover') onChange({ cover: Math.min(t, clip.duration - 0.05) }, t);
    if (held.current === 'start') { const v = clamp(t, 0, clip.end - least); onChange({ start: v }, v); }
    if (held.current === 'end') { const v = clamp(t, clip.start + least, clip.duration); onChange({ end: v }, Math.max(clip.start, v - 0.1)); }
  };
  const pan = usePanGesture({
    runOnJS: true, disableReanimated: true, minDistance: 0,
    onBegin: (e) => {
      const at = e.x - GRIP;
      held.current = mode === 'cover' ? 'cover' : Math.abs(at - x(clip.start)) <= Math.abs(at - x(clip.end)) ? 'start' : 'end';
    },
    onActivate: (e) => move(e.x),
    onUpdate: (e) => move(e.x),
  });

  const nudge = (by: number) => {
    if (mode === 'cover') { const t = clamp(clip.cover + by, 0, clip.duration - 0.05); onChange({ cover: t }, t); }
    else { const t = clamp(clip.end + by, clip.start + MIN, clip.duration); onChange({ end: t }, t); }
  };

  return (
    <View>
      <GestureDetector gesture={pan}>
        <View
          style={s.strip} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessible accessibilityRole="adjustable" accessibilityLabel={mode === 'cover' ? 'Gambar cover' : 'Akhir video'}
          accessibilityValue={{ text: clock(mode === 'cover' ? clip.cover : clip.end) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 0.5 : -0.5)}
        >
          <View style={s.shots}>
            {[...Array(COUNT)].map((_, i) => (
              <View key={i} style={{ flex: 1, backgroundColor: C.line }}>
                {shots[i] ? <Image source={{ uri: `data:image/jpeg;base64,${shots[i]}` }} style={{ flex: 1 }} resizeMode="cover" /> : null}
              </View>
            ))}
          </View>
          {mode === 'potong' && width > 0 && (
            <>
              <View style={[s.dim, { left: GRIP, width: x(clip.start) }]} />
              <View style={[s.dim, { left: GRIP + x(clip.end), right: GRIP }]} />
              <View style={[s.frame, { left: x(clip.start), width: x(clip.end) - x(clip.start) + GRIP * 2 }]}>
                <View style={s.grip} /><View style={s.grip} />
              </View>
            </>
          )}
          {width > 0 && (mode === 'cover'
            ? <View style={[s.head, s.pick, { left: GRIP + x(clip.cover) }]} />
            : <Head playhead={playhead} at={(t) => GRIP + x(clamp(t, 0, clip.duration))} />)}
        </View>
      </GestureDetector>
      <View style={s.labels}>
        {mode === 'potong' ? (
          <>
            <Text style={s.label}>{clock(clip.start)}</Text>
            <Text style={[s.label, { fontFamily: F.bold, color: C.ink }]}>{(clip.end - clip.start).toFixed(1)} detik</Text>
            <Text style={s.label}>{clock(clip.end)}</Text>
          </>
        ) : <Text style={s.label}>Cover dari {clock(clip.cover)}</Text>}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  strip: { height: 60 },
  shots: { position: 'absolute', left: GRIP, right: GRIP, top: 0, bottom: 0, flexDirection: 'row' },
  dim: { position: 'absolute', top: 0, bottom: 0, backgroundColor: 'rgba(255,255,255,0.8)' },
  frame: { position: 'absolute', top: 0, bottom: 0, borderTopWidth: 3, borderBottomWidth: 3, borderColor: C.ink, borderRadius: 10, overflow: 'hidden', flexDirection: 'row', justifyContent: 'space-between' },
  grip: { width: GRIP, backgroundColor: C.ink },
  head: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1, backgroundColor: '#fff' },
  pick: { width: 6, marginLeft: -3, top: -4, bottom: -4, borderWidth: 1, borderColor: C.ink },
  labels: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 6, paddingBottom: 8 },
  label: { fontFamily: F.text, fontSize: 14, color: C.dim, fontVariant: ['tabular-nums'] },
});

import { Canvas, Fill, ImageShader, Shader, useVideo } from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { runOnJS, useAnimatedReaction, useSharedValue } from 'react-native-reanimated';
import { effect, placement, uniformMap } from './render';
import type { StageProps } from './stage.types';

/** Pratinjau video di HP, memakai shader yang sama dengan foto. */
export function Stage({ uri, edit, width, height, start, end, paused, muted, seek, onTime }: StageProps) {
  const isPaused = useSharedValue(paused);
  const target = useSharedValue<number | null>(start * 1000);
  const volume = useSharedValue(muted ? 0 : 1);
  const range = useSharedValue({ start, end });
  const { currentFrame, currentTime, size, rotation } = useVideo(uri, { paused: isPaused, seek: target, volume, looping: true });

  useEffect(() => { isPaused.value = paused; }, [paused]);
  useEffect(() => { volume.value = muted ? 0 : 1; }, [muted]);
  useEffect(() => { range.value = { start, end }; }, [start, end]);
  useEffect(() => { target.value = seek.t * 1000; }, [seek.n, size.width]);

  useAnimatedReaction(
    () => Math.round(currentTime.value / 100),
    (now, before) => {
      if (now === before) return;
      const t = now / 10;
      if (!isPaused.value && (t >= range.value.end || t < range.value.start - 0.3)) target.value = range.value.start * 1000;
      runOnJS(onTime)(t);
    },
  );

  // Bingkai dari pemutar belum diputar sesuai orientasi HP, jadi putar lewat matriks yang sama dengan foto.
  const matrix = useMemo(
    () => placement(size.width ? size : { width: 1, height: 1 }, { ...edit, rotation: ((rotation / 90) % 4) as 0 | 1 | 2 | 3 }, width, height),
    [size, rotation, edit, width, height],
  );
  const uniforms = useMemo(() => uniformMap({ ...edit, adjust: { ...edit.adjust, vignette: 0, grain: 0 } }, width, height, true), [edit, width, height]);

  return (
    <Canvas style={{ width, height }}>
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader image={currentFrame} matrix={matrix} tx="clamp" ty="clamp" fit="none" />
        </Shader>
      </Fill>
    </Canvas>
  );
}

export const VideoResult = (_: { uri: string }) => null;

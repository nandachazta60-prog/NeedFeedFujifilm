import { requireNativeView } from 'expo';
import { useEffect, useMemo, useRef, type ComponentType, type Ref } from 'react';
import { colorTable, cropOf } from './render';
import type { StageProps } from './stage.types';

type Handle = { seek: (seconds: number) => Promise<void>; lut: (table: Uint8Array) => Promise<void> };
type Props = {
  ref: Ref<Handle>; style: object; source: string; paused: boolean; muted: boolean; range: number[]; crop: number[];
  onTime: (e: { nativeEvent: { t: number } }) => void;
};
const Preview: ComponentType<Props> = requireNativeView('SelarasVideo');
const quiet = () => {};

/** Pratinjau video di Android. Pemutar video Skia menutup aplikasi di sebagian perangkat, jadi pakai modul sendiri. */
export function Stage({ uri, video, edit, width, height, start, end, paused, muted, seek, onTime }: StageProps) {
  const view = useRef<Handle>(null);
  useEffect(() => { view.current?.seek(seek.t).catch(quiet); }, [seek.n]);
  useEffect(() => {
    const id = requestAnimationFrame(() => { view.current?.lut(colorTable(edit)).catch(quiet); });
    return () => cancelAnimationFrame(id);
  }, [edit.preset, edit.strength, edit.adjust]);
  const crop = useMemo(() => cropOf(video, edit, width / height), [video.width, video.height, edit.zoom, edit.cx, edit.cy, width, height]);
  return (
    <Preview
      ref={view} style={{ width, height }} source={uri} paused={paused} muted={muted} range={[start, end]}
      crop={crop} onTime={(e) => onTime(e.nativeEvent.t)}
    />
  );
}

export const VideoResult = (_: { uri: string }) => null;

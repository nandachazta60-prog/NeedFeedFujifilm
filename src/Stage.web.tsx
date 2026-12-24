import { createElement, useEffect, useRef } from 'react';
import { cropOf, colorTable } from './render';
import { VideoPainter } from './painter.web';
import type { StageProps } from './stage.types';

export function Stage(props: StageProps) {
  const { uri, edit, width, height, paused, muted, seek } = props;
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const painter = useRef<VideoPainter | null>(null);
  const live = useRef(props);
  live.current = props;

  useEffect(() => {
    const p = new VideoPainter(canvas.current!);
    painter.current = p;
    p.setTable(colorTable(live.current.edit));
    let id = 0;
    const tick = () => {
      const el = video.current;
      const now = live.current;
      if (el) {
        if (!el.paused && (el.currentTime >= now.end || el.currentTime < now.start - 0.3)) el.currentTime = now.start;
        if (!el.paused) now.onTime(el.currentTime);
        p.draw(el, cropOf(now.video, now.edit, now.width / now.height));
      }
      id = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(id); p.dispose(); painter.current = null; };
  }, []);

  useEffect(() => { painter.current?.setTable(colorTable(edit)); }, [edit.preset, edit.strength, edit.adjust]);
  useEffect(() => { if (video.current) video.current.currentTime = Math.max(0.001, seek.t); }, [seek.n]);
  useEffect(() => {
    const el = video.current!;
    if (paused) el.pause();
    else el.play().catch(() => {});
  }, [paused]);

  const scale = Math.min(2, window.devicePixelRatio || 1);
  return (
    <>
      <video ref={video} src={uri} muted={muted} playsInline preload="auto" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }} />
      <canvas ref={canvas} width={Math.round(width * scale)} height={Math.round(height * scale)} style={{ width, height, display: 'block' }} />
    </>
  );
}

export const VideoResult = ({ uri }: { uri: string }) =>
  createElement('video', { src: uri, controls: true, playsInline: true, style: { width: '100%', height: '100%', objectFit: 'contain' } });

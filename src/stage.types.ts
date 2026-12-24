import type { Edit } from './edit';

export type StageProps = {
  uri: string;
  video: { width: number; height: number };
  edit: Edit;
  width: number;
  height: number;
  start: number;
  end: number;
  paused: boolean;
  muted: boolean;
  /** Lompat ke detik t setiap kali n berubah. */
  seek: { t: number; n: number };
  onTime: (seconds: number) => void;
};

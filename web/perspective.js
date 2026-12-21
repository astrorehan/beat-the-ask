import { BEAT } from '../shared/rules.js';

export const LEAD_IN = 4 * BEAT;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Camera looking down the four lanes. These numbers are in CSS pixels even
// on high-density displays, so a pointer and a rendered note use the same
// projection. Below the line the lanes straighten into the four keys.
export function geometry(width, height) {
  const compact = height < 300;
  const apron = clamp(height * 0.139, compact ? 29 : 42, 83);
  const mark = Math.max(1, height - apron);
  const scale = clamp(Math.min(width / 480, height / 510), 0.55, 1.26);
  const rail = clamp(12 * scale, 5, width * 0.034);
  const laneWidth = (width - rail * 2) / 4;
  const thickness = clamp(Math.min(laneWidth * 0.48, mark * 0.109), compact ? 14 : 21, 54);
  const far = 1 - clamp((0.36 * mark) / Math.max(width, 1), 0.12, 0.31);
  return { width, height, far, mark, thickness, laneWidth, rail, scale };
}

export function laneScale({ far, mark }, y) {
  return far + (1 - far) * clamp(y / mark);
}
export function laneX(view, lane, y) {
  return view.width * 0.5 + (lane - 1.5) * view.laneWidth * laneScale(view, y);
}
export function laneAt(view, x, y) {
  const w = view.laneWidth * laneScale(view, y);
  return clamp(Math.floor(2 + (x - view.width * 0.5) / w), 0, 3);
}
export function noteHeight({ mark, far }, until) {
  // This is absolute song time, never distance integrated across frames.
  // At zero the centre of the note is exactly on the judgement line.
  const progress = 1 - until / LEAD_IN;
  return (
    mark * (progress > 1 ? 1 + (progress - 1) / far : (far * progress) / (1 - (1 - far) * progress))
  );
}

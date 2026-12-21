import { PrintRack } from './mix.js';
import { Studio } from './studio.js';

const rack = new PrintRack();
let studio;
self.onmessage = ({ data }) => {
  const { key, score, kit, band, recorded, extended } = data;
  try {
    if (kit) studio = new Studio(kit);
    const pcm = extended
      ? studio.extended(score)
      : recorded
        ? studio.render(score, band)
        : rack.render(score);
    self.postMessage({ key, ...pcm }, [pcm.left.buffer, pcm.right.buffer]);
  } catch (e) {
    self.postMessage({ key, error: e.message });
  }
};

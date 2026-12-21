// Plain 16-bit interleaved stereo PCM, readable even with no network.
export function waveBytes({ left, right, sampleRate }, layers = []) {
  if (
    !Number.isInteger(sampleRate) ||
    sampleRate <= 0 ||
    left.length !== right.length ||
    !left.length
  )
    throw Error('Invalid sample data.');
  const frames = left.length;
  const buffer = new ArrayBuffer(44 + frames * 4);
  const view = new DataView(buffer);
  const text = (i, t) => {
    for (let j = 0; j < t.length; j++) view.setUint8(i + j, t.charCodeAt(j));
  };
  const word = (i, v) => view.setUint16(i, v, true);
  const long = (i, v) => view.setUint32(i, v, true);
  text(0, 'RIFF');
  long(4, 36 + frames * 4);
  text(8, 'WAVE');
  text(12, 'fmt ');
  long(16, 16);
  word(20, 1);
  word(22, 2);
  long(24, sampleRate);
  long(28, sampleRate * 4);
  word(32, 4);
  word(34, 16);
  text(36, 'data');
  long(40, frames * 4);
  const sample = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  // The sparse guest sections are already synchronized to the finished
  // master. Interleave in one pass so saving a long record does not need
  // another full-length, floating-point copy on a phone.
  let pos = 0;
  function write(end, overlay, partner) {
    for (let i = 0; pos < end; pos++, i++) {
      const l = (overlay ? overlay.left[i] : 0) + (partner ? partner.left[i] : 0);
      const r = (overlay ? overlay.right[i] : 0) + (partner ? partner.right[i] : 0);
      view.setInt16(44 + pos * 4, sample(left[pos] + l), true);
      view.setInt16(46 + pos * 4, sample(right[pos] + r), true);
    }
  }
  // A duet has two exactly aligned parts. Sum both before converting
  // to 16 bits, without allocating another stereo mix for the finale.
  for (let i = 0; i < layers.length; i++) {
    const { offset, pcm } = layers[i];
    const partner = layers[i + 1]?.offset === offset ? layers[++i].pcm : null;
    if (
      !Number.isInteger(offset) ||
      offset < pos ||
      pcm.sampleRate !== sampleRate ||
      !pcm.left.length ||
      (partner &&
        (partner.sampleRate !== sampleRate ||
          partner.left.length !== pcm.left.length ||
          partner.right.length !== pcm.left.length)) ||
      pcm.left.length !== pcm.right.length ||
      offset + pcm.left.length > frames
    )
      throw Error('Misaligned recording part.');
    write(offset);
    write(offset + pcm.left.length, pcm, partner);
  }
  write(frames);
  return new Uint8Array(buffer);
}

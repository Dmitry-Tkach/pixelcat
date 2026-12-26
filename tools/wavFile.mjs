// Reading and writing plain WAV files (16-bit PCM), for the music tools.

/** A WAV file's bytes -> { samples (Int16Array, interleaved), channels, rate }. */
export function readWav(bytes) {
  let at = 12, channels = 0, rate = 0, bits = 0;
  while (at + 8 <= bytes.length) {
    const id = bytes.toString('ascii', at, at + 4), size = bytes.readUInt32LE(at + 4);
    if (id === 'fmt ') { channels = bytes.readUInt16LE(at + 10); rate = bytes.readUInt32LE(at + 12); bits = bytes.readUInt16LE(at + 22); }
    if (id === 'data') {
      if (bits !== 16) throw new Error(`only 16-bit WAV files are read, not ${bits}-bit`);
      const data = bytes.subarray(at + 8, at + 8 + size);
      const samples = new Int16Array(data.length / 2);
      for (let i = 0; i < samples.length; i++) samples[i] = data.readInt16LE(i * 2);
      return { samples, channels, rate };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('no sound in the WAV file');
}

/** Samples (Int16Array, interleaved) -> a WAV file's bytes. */
export function wavBytes(samples, channels, rate) {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + samples.length * 2, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24); head.writeUInt32LE(rate * channels * 2, 28); head.writeUInt16LE(channels * 2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(samples.length * 2, 40);
  return Buffer.concat([head, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength)]);
}

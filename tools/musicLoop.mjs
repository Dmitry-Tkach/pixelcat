// A recorded tune made ready to loop (tools/adventure-music.mjs): plain, so tests can check it.

// After the loop's end, this much of the loop's start is kept (seconds): played by nothing, it's
// there so a decoder that shifts the music a little still finds the right sound at the jump.
export const TAIL = 0.5;

/**
 * The samples (16-bit) made `dB` louder. Refuses to make them so loud they'd clip, as that would
 * crackle: a boost has to leave room under the loudest one.
 */
export function louder(samples, dB) {
  const k = 10 ** (dB / 20);
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak * k > 32767) throw new Error(`a boost of ${dB} dB would clip (its loudest is ${(20 * Math.log10(peak / 32768)).toFixed(1)} dB)`);
  return Int16Array.from(samples, (v) => Math.round(v * k));
}

/**
 * The music (16-bit samples, interleaved, `channels`, at `rate`) cut at its loop's end (`end`,
 * seconds), its last `fade` seconds blended, equal-power, into what comes just before `start`: so at
 * the end it's the music from just before the loop's start, and jumping back to `start` goes on as
 * the music does. Then TAIL seconds of the loop's start again.
 */
export function looped(samples, channels, rate, { start, end, fade }) {
  const s = Math.round(start * rate), e = Math.round(end * rate), f = Math.round(fade * rate), t = Math.round(TAIL * rate);
  const frames = samples.length / channels;
  if (e > frames || s - f < 0 || s + t > frames || e <= s) throw new Error(`the loop ${start}-${end} (fade ${fade}) isn't inside the music`);
  const out = new Int16Array((e + t) * channels);
  out.set(samples.subarray(0, e * channels));
  for (let i = 0; i < f; i++) {
    const k = (i + 1) / f, keep = Math.cos(k * Math.PI / 2), into = Math.sin(k * Math.PI / 2);
    const at = e - f + i, before = s - f + i;
    for (let c = 0; c < channels; c++) {
      const v = samples[at * channels + c] * keep + samples[before * channels + c] * into;
      out[at * channels + c] = Math.max(-32768, Math.min(32767, Math.round(v)));
    }
  }
  out.set(samples.subarray(s * channels, (s + t) * channels), e * channels);
  return out;
}

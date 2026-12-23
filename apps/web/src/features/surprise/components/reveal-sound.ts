// The sound of the reveal, made on the spot: the ribbon snaps, the paper
// tears, and the sea washes in. Phones allow sound only after a press, so the
// press that starts the reveal also starts this.
import { tornAt } from './paper-motion';
import {
  partMilliseconds,
  revealMilliseconds,
  snapMilliseconds,
  tearMilliseconds,
} from './surprise-timing';

const perSecond = 1000;
const noiseSeconds = 4;
const quiet = 0.0001;
const fadeOutSeconds = 0.8;

const snap = { frequency: 2600, loudness: 0.5, seconds: 0.07 };
const tear = { from: 1900, to: 4200, loudness: 0.34, grains: 110 };
const thud = { from: 82, to: 34, loudness: 0.7, seconds: 0.9 };
const surf = { cutoff: 520, bright: 1500, loudness: 0.3, swell: 0.13 };
const surfDepth = 0.12;
const arrivalSeconds = 2.4;

const noiseBuffer = (context: AudioContext) => {
  const length = context.sampleRate * noiseSeconds;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    samples[index] = Math.random() * 2 - 1;
  }
  return buffer;
};

const playNoise = (
  context: AudioContext,
  buffer: AudioBuffer,
  filterType: BiquadFilterType,
  output: AudioNode,
) => {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = filterType;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(output);
  return { source, filter, gain };
};

const playSnap = (
  context: AudioContext,
  buffer: AudioBuffer,
  output: AudioNode,
  at: number,
) => {
  const { source, filter, gain } = playNoise(
    context,
    buffer,
    'bandpass',
    output,
  );
  filter.frequency.value = snap.frequency;
  gain.gain.setValueAtTime(snap.loudness, at);
  gain.gain.exponentialRampToValueAtTime(quiet, at + snap.seconds);
  source.start(at);
  source.stop(at + snap.seconds);
};

// Paper tears fibre by fibre, so its noise crackles instead of hissing, and it
// is as loud as the tear is fast.
const playTear = (
  context: AudioContext,
  buffer: AudioBuffer,
  output: AudioNode,
  { from, until }: { readonly from: number; readonly until: number },
) => {
  const { source, filter, gain } = playNoise(
    context,
    buffer,
    'bandpass',
    output,
  );
  filter.frequency.setValueAtTime(tear.from, from);
  filter.frequency.linearRampToValueAtTime(tear.to, until);
  const grain = (until - from) / tear.grains;
  const span = partMilliseconds - tearMilliseconds;
  const tornBy = (index: number) =>
    tornAt(tearMilliseconds + (index / tear.grains) * span);
  for (let index = 0; index < tear.grains; index += 1) {
    const speed = (tornBy(index + 1) - tornBy(index)) * tear.grains;
    gain.gain.setValueAtTime(
      tear.loudness * Math.min(speed, 2) * Math.random(),
      from + index * grain,
    );
  }
  gain.gain.setValueAtTime(tear.loudness, until);
  gain.gain.exponentialRampToValueAtTime(quiet, until + fadeOutSeconds);
  source.start(from);
  source.stop(until + fadeOutSeconds);
};

const playThud = (context: AudioContext, output: AudioNode, at: number) => {
  const tone = context.createOscillator();
  const gain = context.createGain();
  tone.frequency.setValueAtTime(thud.from, at);
  tone.frequency.exponentialRampToValueAtTime(thud.to, at + thud.seconds);
  gain.gain.setValueAtTime(thud.loudness, at);
  gain.gain.exponentialRampToValueAtTime(quiet, at + thud.seconds);
  tone.connect(gain).connect(output);
  tone.start(at);
  tone.stop(at + thud.seconds);
};

// Surf swells and recedes about every eight seconds.
const playSurf = (
  context: AudioContext,
  buffer: AudioBuffer,
  output: AudioNode,
  at: number,
) => {
  const { source, filter, gain } = playNoise(
    context,
    buffer,
    'lowpass',
    output,
  );
  filter.frequency.setValueAtTime(surf.bright, at);
  filter.frequency.linearRampToValueAtTime(
    surf.cutoff,
    at + revealMilliseconds / perSecond / 2,
  );
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(surf.loudness, at + arrivalSeconds);
  const swell = context.createOscillator();
  swell.frequency.value = surf.swell;
  const depth = context.createGain();
  depth.gain.setValueAtTime(0, at);
  depth.gain.linearRampToValueAtTime(surfDepth, at + arrivalSeconds);
  swell.connect(depth).connect(gain.gain);
  swell.start(at);
  source.start(at);
};

const schedule = (context: AudioContext, output: AudioNode) => {
  output.connect(context.destination);
  const buffer = noiseBuffer(context);
  const now = context.currentTime;
  const moment = (milliseconds: number) => now + milliseconds / perSecond;
  playSnap(context, buffer, output, moment(snapMilliseconds));
  playTear(context, buffer, output, {
    from: moment(tearMilliseconds),
    until: moment(partMilliseconds),
  });
  playThud(context, output, moment(partMilliseconds));
  playSurf(context, buffer, output, moment(partMilliseconds));
};

const close = (context: AudioContext) => {
  context.close().catch(() => undefined);
};

const start = () => {
  const context = new AudioContext();
  try {
    const output = context.createGain();
    schedule(context, output);
    return { context, output };
  } catch (error) {
    close(context);
    throw error;
  }
};

// Starts the sound and returns how to fade it out. A browser that has no Web
// Audio, or fails to start it, plays the reveal without sound.
export const playReveal = (): (() => void) => {
  let playing: ReturnType<typeof start> | null = null;
  try {
    playing = start();
  } catch {
    return () => undefined;
  }
  const { context, output } = playing;
  let stopped = false;
  return () => {
    if (stopped) {
      return;
    }
    stopped = true;
    const end = context.currentTime + fadeOutSeconds;
    output.gain.setValueAtTime(1, context.currentTime);
    output.gain.linearRampToValueAtTime(0, end);
    setTimeout(() => close(context), fadeOutSeconds * perSecond);
  };
};

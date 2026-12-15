// Fetch the short samples before play, but unlock audio only on a user gesture.
const clips = import.meta.glob("./audio/*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
const samples = Object.fromEntries(
  Object.entries(clips).map(([path, url]) => [
    path.split("/").pop().split(".")[0],
    fetch(url)
      .then((r) => r.arrayBuffer())
      .catch(() => null),
  ]),
);
let context, output;
const buffers = new Map(),
  last = new Map();
export function enableAudio() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    output = context.createDynamicsCompressor();
    output.threshold.value = -12;
    output.ratio.value = 5;
    output.connect(context.destination);
    for (const [name, bytes] of Object.entries(samples)) {
      bytes
        .then((data) => data && context.decodeAudioData(data))
        .then((buffer) => {
          if (buffer) buffers.set(name, buffer);
        })
        .catch(() => {});
    }
  }
  context.resume();
}
export function muteAudio() {
  context?.suspend();
}
export function play(name, volume = 0.5, rate = 1) {
  if (!context || !buffers.has(name)) return;
  const now = context.currentTime;
  if (now - (last.get(name) ?? -1) < 0.045) return;
  last.set(name, now);
  const source = context.createBufferSource();
  source.buffer = buffers.get(name);
  source.playbackRate.value = rate;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(gain).connect(output);
  source.start();
}
export function chime(notes) {
  if (!context) return;
  notes.forEach((freq, i) => {
    const start = context.currentTime + i * 0.076;
    const osc = context.createOscillator(),
      gain = context.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.065, start + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
    osc.connect(gain).connect(output);
    osc.start(start);
    osc.stop(start + 0.37);
  });
}
export function thump(big) {
  if (!context) return;
  const osc = context.createOscillator(),
    gain = context.createGain(),
    t = context.currentTime;
  osc.frequency.setValueAtTime(big ? 105 : 180, t);
  osc.frequency.exponentialRampToValueAtTime(35, t + 0.11);
  gain.gain.setValueAtTime(big ? 0.23 : 0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + (big ? 0.28 : 0.09));
  osc.connect(gain).connect(output);
  osc.start();
  osc.stop(t + 0.3);
}

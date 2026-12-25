/*
 * Every sound is made on the spot with the Web Audio API; nothing is loaded.
 */

/** A note that slides from one pitch to another, in hertz. */
type Tone = (
  from: number,
  to: number,
  seconds: number,
  shape?: OscillatorType,
  volume?: number,
  delay?: number,
) => void;

/** Filtered noise that slides from one pitch to another. `focus` is how narrow it is. */
type Hiss = (
  from: number,
  to: number,
  seconds: number,
  volume?: number,
  focus?: number,
  delay?: number,
  filter?: BiquadFilterType,
) => void;

const SOUNDS = {
  whoosh(tone, hiss) {
    hiss(500, 1900, 0.15, 0.22, 0.9);
  },
  big(tone, hiss) {
    hiss(320, 1500, 0.26, 0.3, 0.8);
  },
  hit(tone, hiss) {
    tone(210, 70, 0.12, "sine", 0.55);
    hiss(2600, 700, 0.07, 0.32, 0.8);
    tone(620, 300, 0.05, "triangle", 0.16);
  },
  heavy(tone, hiss) {
    tone(170, 42, 0.3, "sine", 0.8);
    hiss(1800, 260, 0.18, 0.5, 0.7);
    tone(900, 240, 0.14, "square", 0.07);
  },
  block(tone, hiss) {
    tone(980, 900, 0.1, "square", 0.1);
    tone(1470, 1400, 0.16, "triangle", 0.24);
    hiss(4200, 2600, 0.05, 0.16, 2);
  },
  clank(tone) {
    tone(520, 470, 0.22, "square", 0.07);
    tone(1310, 1240, 0.28, "triangle", 0.2);
    tone(2090, 2000, 0.18, "sine", 0.1);
  },
  jump(tone) {
    tone(260, 620, 0.16, "triangle", 0.26);
  },
  land(tone, hiss) {
    tone(130, 60, 0.09, "sine", 0.35);
    hiss(700, 300, 0.06, 0.12);
  },
  warn(tone) {
    tone(1240, 1240, 0.07, "square", 0.09);
    tone(1660, 1660, 0.09, "square", 0.1, 0.09);
  },
  coil(tone) {
    tone(180, 760, 0.2, "triangle", 0.22);
    tone(240, 980, 0.16, "sawtooth", 0.05);
  },
  slam(tone, hiss) {
    tone(110, 30, 0.5, "sine", 0.95);
    hiss(900, 90, 0.42, 0.6, 0.6, 0, "lowpass");
  },
  ouch(tone) {
    tone(480, 250, 0.2, "triangle", 0.26);
    tone(150, 70, 0.14, "sine", 0.45);
  },
  /** Two short chuckles, for when a friend gets you. */
  giggle(tone) {
    [620, 760, 560, 700].forEach((f, i) => tone(f, f * 1.22, 0.07, "triangle", 0.13, i * 0.075));
  },
  join(tone) {
    [523, 784].forEach((f, i) => tone(f, f, 0.16, "triangle", 0.2, i * 0.1));
  },
  super(tone, hiss) {
    tone(220, 1320, 0.5, "sawtooth", 0.1);
    tone(330, 1760, 0.5, "triangle", 0.18);
    hiss(400, 4200, 0.55, 0.24, 0.9);
  },
  full(tone) {
    [660, 880, 1320].forEach((f, i) => tone(f, f, 0.14, "triangle", 0.16, i * 0.07));
  },
  bell(tone) {
    [523, 1046, 1571, 2093].forEach((f, i) =>
      tone(f, f * 0.998, 1.1 - 0.18 * i, "sine", 0.24 / (i + 1)),
    );
  },
  down(tone) {
    for (let i = 0; i < 9; i++) {
      tone(560 - 52 * i, 540 - 52 * i, 0.09, "square", 0.05, i * 0.085 * (1 + i * 0.09));
    }
    tone(90, 45, 0.4, "sine", 0.5, 0.95);
  },
  win(tone) {
    [523, 659, 784, 1046, 784, 1046, 1319].forEach((f, i) =>
      tone(f, f, 0.2, "triangle", 0.2, i * 0.11),
    );
  },
  lose(tone) {
    [392, 349, 311, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, "triangle", 0.18, i * 0.2));
  },
  click(tone) {
    tone(700, 900, 0.06, "triangle", 0.24);
  },
  fluff(tone, hiss) {
    hiss(620, 170, 0.16, 0.55, 0.6, 0, "lowpass");
    tone(150, 70, 0.11, "sine", 0.45);
  },
  flump(tone, hiss) {
    hiss(700, 110, 0.3, 0.8, 0.6, 0, "lowpass");
    tone(130, 45, 0.26, "sine", 0.75);
  },
  bop(tone, hiss) {
    tone(330, 170, 0.1, "triangle", 0.34);
    tone(170, 90, 0.09, "sine", 0.35);
    hiss(1500, 600, 0.05, 0.22);
  },
  squeak(tone) {
    tone(820, 1750, 0.08, "square", 0.1);
    tone(1750, 900, 0.13, "square", 0.1, 0.08);
    tone(160, 48, 0.24, "sine", 0.7);
  },
  clack(tone) {
    tone(1650, 1500, 0.05, "triangle", 0.3);
    tone(240, 110, 0.09, "sine", 0.4);
  },
  zip(tone, hiss) {
    tone(520, 1500, 0.2, "triangle", 0.12);
    hiss(1800, 4200, 0.2, 0.1, 2);
  },
  clang(tone, hiss) {
    tone(1180, 1150, 0.42, "triangle", 0.22);
    tone(2470, 2430, 0.34, "sine", 0.16);
    tone(3790, 3760, 0.22, "sine", 0.08);
    tone(300, 140, 0.09, "sine", 0.5);
    hiss(5200, 3600, 0.05, 0.22, 2);
  },
  gong(tone, hiss) {
    tone(620, 600, 0.85, "triangle", 0.26);
    tone(1290, 1262, 0.7, "sine", 0.18);
    tone(2170, 2140, 0.46, "sine", 0.1);
    tone(150, 60, 0.22, "sine", 0.8);
    hiss(3800, 1500, 0.1, 0.3, 1);
  },
  knock(tone, hiss) {
    tone(880, 560, 0.07, "triangle", 0.42);
    tone(1720, 1300, 0.04, "square", 0.07);
    tone(200, 95, 0.1, "sine", 0.5);
    hiss(3200, 1600, 0.04, 0.25, 1.2);
  },
  crack2(tone, hiss) {
    tone(1250, 520, 0.1, "triangle", 0.5);
    tone(2600, 1500, 0.05, "square", 0.1);
    tone(180, 55, 0.22, "sine", 0.75);
    hiss(4200, 900, 0.12, 0.42, 0.8);
  },
  thud(tone, hiss) {
    tone(120, 36, 0.34, "sine", 0.95);
    tone(420, 300, 0.12, "triangle", 0.22);
    hiss(1500, 180, 0.24, 0.6, 0.6, 0, "lowpass");
  },
  snap(tone, hiss) {
    tone(2100, 900, 0.05, "square", 0.1);
    tone(320, 150, 0.08, "sine", 0.45);
    hiss(6200, 3000, 0.05, 0.36, 1.6);
  },
  splat(tone, hiss) {
    hiss(1500, 260, 0.3, 0.75, 0.6);
    tone(230, 62, 0.2, "sine", 0.6);
    hiss(3000, 900, 0.14, 0.3, 0.8, 0.05);
  },
  hose(tone, hiss) {
    hiss(2600, 5200, 0.42, 0.42, 0.6);
    hiss(900, 1500, 0.36, 0.2, 0.7);
  },
  pff(tone, hiss) {
    hiss(2400, 900, 0.22, 0.42, 0.6);
    tone(260, 120, 0.12, "sine", 0.22);
  },
  splash(tone, hiss) {
    hiss(2600, 420, 0.38, 0.6, 0.6);
    tone(330, 90, 0.17, "sine", 0.4);
    hiss(5200, 2200, 0.22, 0.18, 1, 0.08);
  },
  blow(tone, hiss) {
    hiss(800, 1500, 0.3, 0.16, 0.8);
    tone(420, 760, 0.28, "sine", 0.09);
  },
  pop(tone, hiss) {
    tone(620, 1900, 0.05, "sine", 0.42);
    hiss(5200, 2600, 0.05, 0.34, 0.8);
  },
  trap(tone) {
    tone(300, 900, 0.24, "sine", 0.22);
    tone(450, 1350, 0.24, "sine", 0.14, 0.05);
  },
  crack(tone, hiss) {
    tone(1300, 190, 0.26, "square", 0.08);
    hiss(3200, 520, 0.22, 0.5, 0.8);
    tone(190, 50, 0.25, "sine", 0.6);
  },
  swap(tone) {
    tone(480, 760, 0.07, "triangle", 0.2);
    tone(760, 980, 0.06, "triangle", 0.14, 0.05);
  },
  empty(tone) {
    tone(210, 150, 0.1, "square", 0.13);
  },
  fill(tone) {
    tone(700, 1050, 0.08, "sine", 0.22);
  },
  tick(tone) {
    tone(1500, 1500, 0.03, "square", 0.12);
  },
  coin(tone) {
    tone(988, 988, 0.06, "square", 0.1);
    tone(1319, 1319, 0.22, "square", 0.1, 0.06);
  },
  buy(tone) {
    [784, 988, 1319, 1568].forEach((f, i) => tone(f, f, 0.16, "triangle", 0.18, i * 0.06));
    tone(988, 988, 0.05, "square", 0.05, 0.24);
    tone(1319, 1319, 0.3, "square", 0.05, 0.29);
  },
  deny(tone) {
    tone(230, 190, 0.13, "square", 0.07);
    tone(180, 150, 0.16, "square", 0.07, 0.12);
  },
} satisfies Record<string, (tone: Tone, hiss: Hiss) => void>;

export type SoundId = keyof typeof SOUNDS;

const VOLUME = 0.8;

/** Toy piano, bass and drums, 118 beats a minute. Notes are semitones above middle C; -1 is a rest. */
const LEAD = [
  0, -1, 4, 7, -1, 9, 7, -1, 4, -1, 7, -1, 12, -1, 9, 7, 9, -1, 4, -1, 0, -1, 4, 9, -1, 7, -1, 4,
  -1, 2, 4, -1, 5, -1, 9, 12, -1, 9, 5, -1, 9, -1, 12, -1, 14, -1, 12, 9, 7, -1, 11, 14, -1, 11, 7,
  -1, 2, -1, 7, -1, 11, -1, 14, -1,
];
const BASS = [0, 9, 5, 7];
const SIXTEENTH = 60 / 118 / 4;

/** What exists once the browser lets the page make sound. */
interface Desk {
  context: AudioContext;
  master: GainNode;
  band: GainNode;
  noise: AudioBuffer;
}

export class Sound {
  on = true;
  private desk: Desk | null = null;
  private nextNoteAt = 0;
  private beat = 0;

  /** Browsers only allow sound after a key press or a tap, so this is called on every one. */
  wake = () => {
    if (!this.desk) {
      this.desk = createDesk(this.on ? VOLUME : 0);
      this.nextNoteAt = this.desk.context.currentTime + 0.1;
      this.beat = 0;
    }
    void this.desk.context.resume();
  };

  toggle() {
    this.on = !this.on;
    if (this.desk) this.desk.master.gain.value = this.on ? VOLUME : 0;
  }

  play(id: SoundId) {
    const { desk } = this;
    if (!desk || !this.on) return;
    SOUNDS[id](
      (...note) => playTone(desk, desk.master, ...note),
      (...note) => playHiss(desk, desk.master, ...note),
    );
  }

  /** Called every frame; writes the tune a little ahead of time. */
  playMusic() {
    const { desk } = this;
    if (!desk || !this.on || desk.context.state !== "running") return;
    const now = desk.context.currentTime;
    if (this.nextNoteAt < now - 0.5) this.nextNoteAt = now + 0.05;
    while (this.nextNoteAt < now + 0.16) {
      playBeat(desk, this.beat % LEAD.length, this.nextNoteAt - now);
      this.nextNoteAt += SIXTEENTH;
      this.beat++;
    }
  }

  dispose() {
    void this.desk?.context.close();
    this.desk = null;
  }
}

function createDesk(volume: number): Desk {
  const context = new AudioContext();
  // a compressor, then a soft ceiling, so a busy fight never crackles
  const compressor = context.createDynamicsCompressor();
  compressor.threshold.value = -18;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.002;
  const ceiling = context.createWaveShaper();
  ceiling.curve = Float32Array.from(
    { length: 1025 },
    (_, i) => Math.tanh((i / 512 - 1) * 1.6) * 0.92,
  );
  compressor.connect(ceiling).connect(context.destination);
  const master = context.createGain();
  master.gain.value = volume;
  master.connect(compressor);
  const band = context.createGain();
  band.gain.value = 0.17;
  band.connect(master);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return { context, master, band, noise };
}

function playTone(
  { context }: Desk,
  output: AudioNode,
  ...[from, to, seconds, shape = "sine", volume = 0.3, delay = 0]: Parameters<Tone>
) {
  const start = context.currentTime + delay;
  const oscillator = context.createOscillator();
  oscillator.type = shape;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(volume * 1.5, start + 0.005);
  envelope.gain.exponentialRampToValueAtTime(volume * 0.06, start + seconds * 0.92);
  envelope.gain.linearRampToValueAtTime(0, start + seconds);
  oscillator.connect(envelope).connect(output);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.03);
}

function playHiss(
  { context, noise }: Desk,
  output: AudioNode,
  ...[from, to, seconds, volume = 0.3, focus = 1, delay = 0, type = "bandpass"]: Parameters<Hiss>
) {
  const start = context.currentTime + delay;
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.Q.value = focus;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.exponentialRampToValueAtTime(volume * 3.2, start + Math.min(0.02, seconds / 3));
  envelope.gain.exponentialRampToValueAtTime(volume * 0.12, start + seconds * 0.92);
  envelope.gain.linearRampToValueAtTime(0, start + seconds);
  source.connect(filter).connect(envelope).connect(output);
  source.start(start, Math.random() * 0.8);
  source.stop(start + seconds + 0.03);
}

function playBeat(desk: Desk, step: number, delay: number) {
  const inBar = step % 16;
  const lead = LEAD[step];
  const bass = BASS[step >> 4];
  const hertz = (semitones: number) => 261.63 * 2 ** (semitones / 12);
  const tone: Tone = (...note) => playTone(desk, desk.band, ...note);
  const hiss: Hiss = (...note) => playHiss(desk, desk.band, ...note);
  if (lead >= 0) {
    tone(hertz(lead + 12), hertz(lead + 12), 0.26, "sine", 0.34, delay);
    tone(hertz(lead + 24), hertz(lead + 24), 0.1, "triangle", 0.12, delay);
  }
  if ([0, 3, 6, 10, 12].includes(inBar)) {
    tone(hertz(bass - 24), hertz(bass - 24), 0.18, "triangle", 0.62, delay);
  }
  if (inBar % 8 === 0 || inBar === 14) tone(130, 44, 0.13, "sine", 0.85, delay);
  if (inBar % 8 === 4) hiss(1800, 1200, 0.1, 0.42, 0.8, delay);
  if (inBar % 2 === 0) hiss(8200, 7600, 0.03, inBar % 4 === 2 ? 0.2 : 0.1, 1.5, delay);
}

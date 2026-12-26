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

/** Voices that come and go slowly. When the pitch slides, it is the wind instead. */
type Swell = (from: number, to: number, seconds: number, volume?: number, delay?: number) => void;

const SOUNDS = {
  /** A sleeve cuts through the air. */
  whoosh(tone, hiss) {
    hiss(700, 2600, 0.09, 0.2, 0.9);
    hiss(2400, 900, 0.08, 0.08, 1, 0.06);
  },
  big(tone, hiss) {
    hiss(320, 1700, 0.17, 0.3, 0.8);
    hiss(1500, 500, 0.12, 0.12, 0.9, 0.12);
  },
  hit(tone, hiss) {
    tone(190, 62, 0.11, "sine", 0.6);
    hiss(2300, 800, 0.05, 0.5, 0.7);
    hiss(900, 400, 0.08, 0.26, 0.8, 0.012);
  },
  heavy(tone, hiss) {
    tone(150, 36, 0.28, "sine", 0.95);
    hiss(3000, 700, 0.06, 0.6, 0.6);
    hiss(1100, 220, 0.2, 0.5, 0.7, 0.01, "lowpass");
  },
  /** Forearm against forearm. */
  block(tone, hiss) {
    tone(320, 170, 0.07, "triangle", 0.42);
    tone(110, 60, 0.09, "sine", 0.4);
    hiss(1700, 900, 0.045, 0.34, 1.2);
  },
  /** A blow that a wooden man doesn't feel. */
  clank(tone, hiss) {
    tone(410, 330, 0.11, "triangle", 0.4);
    tone(930, 820, 0.06, "sine", 0.18);
    hiss(1500, 900, 0.03, 0.2, 2);
  },
  jump(tone, hiss) {
    hiss(500, 1500, 0.13, 0.2, 0.7);
    tone(120, 70, 0.06, "sine", 0.24);
  },
  land(tone, hiss) {
    tone(130, 60, 0.09, "sine", 0.35);
    hiss(700, 300, 0.06, 0.12);
  },
  /** Two taps on a woodblock: something is coming. */
  warn(tone) {
    tone(1180, 1060, 0.05, "triangle", 0.26);
    tone(1480, 1330, 0.06, "triangle", 0.28, 0.1);
  },
  /** Wood creaks as he draws back. */
  coil(tone, hiss) {
    tone(150, 260, 0.2, "sawtooth", 0.05);
    hiss(420, 900, 0.2, 0.16, 5);
  },
  slam(tone, hiss) {
    tone(110, 30, 0.5, "sine", 0.95);
    hiss(900, 90, 0.42, 0.6, 0.6, 0, "lowpass");
  },
  ouch(tone, hiss) {
    tone(170, 110, 0.16, "sawtooth", 0.05);
    hiss(760, 420, 0.13, 0.2, 3);
    tone(130, 64, 0.12, "sine", 0.4);
  },
  join(tone) {
    [440, 660].forEach((f, i) => tone(f * 1.01, f, 0.34, "triangle", 0.22, i * 0.12));
  },
  /** A breath in, and a gong. */
  super(tone, hiss) {
    hiss(260, 3200, 0.42, 0.34, 0.8);
    tone(98, 94, 1.5, "sine", 0.55, 0.05);
    tone(233, 228, 1.1, "sine", 0.22, 0.05);
    tone(377, 371, 0.8, "triangle", 0.1, 0.05);
    hiss(2600, 1100, 0.7, 0.12, 0.7, 0.06);
  },
  full(tone) {
    [440, 587, 880].forEach((f, i) => tone(f * 1.01, f, 0.3, "triangle", 0.17, i * 0.07));
  },
  /** The gong that opens a round. */
  bell(tone, hiss) {
    [131, 277, 411, 563, 742].forEach((f, i) =>
      tone(f * 1.012, f, 1.7 - 0.24 * i, i < 2 ? "sine" : "triangle", 0.34 / (i + 1)),
    );
    hiss(3000, 900, 0.5, 0.14, 0.6);
    tone(90, 50, 0.16, "sine", 0.6);
  },
  /** A wooden man falls over. */
  down(tone, hiss) {
    for (let i = 0; i < 5; i++) {
      tone(300 - 34 * i, 190 - 22 * i, 0.09, "triangle", 0.34, i * 0.12);
      hiss(1500 - 180 * i, 600, 0.05, 0.24, 1.4, i * 0.12);
    }
    tone(82, 34, 0.5, "sine", 0.9, 0.62);
    hiss(700, 120, 0.4, 0.5, 0.6, 0.62, "lowpass");
  },
  /** A run up the strings, and a gong at the end. */
  win(tone) {
    [220, 262, 294, 330, 392, 440, 523, 659].forEach((f, i) => {
      tone(f * 1.012, f, 0.55, "triangle", 0.2, i * 0.075);
      tone(f * 2, f * 2, 0.16, "sine", 0.06, i * 0.075);
    });
    [131, 277, 411].forEach((f, i) => tone(f, f * 0.99, 1.4, "sine", 0.26 / (i + 1), 0.66));
  },
  lose(tone) {
    [330, 294, 262, 220].forEach((f, i) => tone(f * 1.015, f, 0.6, "triangle", 0.2, i * 0.26));
    tone(110, 104, 1.2, "sine", 0.3, 0.8);
  },
  click(tone) {
    tone(760, 640, 0.05, "triangle", 0.26);
  },
  /** Cloth and padding: more of a thud than a crack. */
  pad(tone, hiss) {
    hiss(900, 260, 0.08, 0.6, 0.7, 0, "lowpass");
    tone(170, 72, 0.1, "sine", 0.5);
  },
  padHeavy(tone, hiss) {
    hiss(700, 120, 0.2, 0.8, 0.6, 0, "lowpass");
    tone(120, 42, 0.24, "sine", 0.8);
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
  crack(tone, hiss) {
    tone(1300, 190, 0.26, "square", 0.08);
    hiss(3200, 520, 0.22, 0.5, 0.8);
    tone(190, 50, 0.25, "sine", 0.6);
  },
  swap(tone) {
    tone(520, 440, 0.05, "triangle", 0.2);
    tone(700, 600, 0.05, "triangle", 0.16, 0.06);
  },
  empty(tone) {
    tone(210, 150, 0.1, "square", 0.13);
  },
  fill(tone) {
    tone(587, 580, 0.16, "triangle", 0.18);
  },
  tick(tone) {
    tone(1500, 1500, 0.03, "square", 0.12);
  },
  /** Bronze coins on a string. */
  coin(tone) {
    [2100, 2480, 2240].forEach((f, i) => tone(f, f * 0.99, 0.16, "triangle", 0.11, i * 0.05));
  },
  buy(tone) {
    [330, 440, 523, 659].forEach((f, i) => tone(f * 1.012, f, 0.4, "triangle", 0.18, i * 0.06));
    [2100, 2480].forEach((f, i) => tone(f, f * 0.99, 0.2, "triangle", 0.09, 0.26 + i * 0.05));
  },
  deny(tone) {
    tone(210, 170, 0.08, "triangle", 0.3);
    tone(180, 150, 0.1, "triangle", 0.3, 0.12);
  },
  /** Wide sleeves beat, and the air strikes. */
  gust(tone, hiss) {
    hiss(260, 1200, 0.3, 0.6, 0.6);
    hiss(1400, 500, 0.34, 0.3, 0.8, 0.12);
    tone(90, 60, 0.2, "sine", 0.4);
  },
  /** Night falls: a singing bowl, and the wind over a lake. This and the next four ring out in a wide hall. */
  dusk(tone, hiss, swell) {
    [98, 98.7, 269, 271.4, 512, 516].forEach((f, i) =>
      tone(f, f * 0.998, 3.4 - i * 0.3, "sine", [0.15, 0.12, 0.075, 0.06, 0.03, 0.022][i]),
    );
    hiss(1900, 700, 0.09, 0.05, 1.2);
    swell(240, 760, 1.6, 0.1, 0.1);
    swell(55, 55, 2.5, 0.075, 0.1);
    swell(82.4, 82.4, 2.4, 0.045, 0.2);
  },
  /** The flowers open: a run up the strings, and voices behind it. */
  blossom(tone, hiss, swell) {
    const scale = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31];
    scale.forEach((semitones, i) => {
      const f = 220 * 2 ** (semitones / 12);
      const at = i * 0.088 + 0.018 * (i % 2);
      tone(f * 1.004, f, 1.25 - 0.045 * i, "triangle", 0.085 - 0.0025 * i, at);
      tone(f * 2.003, f * 2, 0.6, "sine", 0.03, at);
      hiss(4200, 3000, 0.012, 0.025, 1, at);
    });
    [220, 261.6, 329.6].forEach((f, i) => swell(f, f, 1.4, 0.035 - 0.007 * i, 0.05 * i));
  },
  /** One finger touches the water. */
  drop(tone) {
    [0, 0.19, 0.35].forEach((at, i) => {
      const volume = 0.42 / 2.4 ** i;
      tone(560 + 60 * i, 1420 + 120 * i, 0.085, "sine", volume, at);
      tone(1420 + 120 * i, 1250, 0.24, "sine", volume * 0.3, at + 0.05);
    });
  },
  /** The water stands up, and carries somebody. */
  surge(tone, hiss, swell) {
    tone(76, 31, 1.5, "sine", 0.85);
    tone(152, 50, 0.5, "sine", 0.4);
    hiss(240, 2700, 0.5, 0.5, 0.5, 0, "lowpass");
    hiss(2700, 700, 1.6, 0.16, 0.5, 0.45, "lowpass");
    [110, 165, 220, 330, 494].forEach((f, i) => swell(f, f, 2.3, 0.07 - 0.009 * i, 0.03 * i));
    [880, 1047, 1319, 1568, 1760, 2093, 2637, 3136].forEach((f, i) =>
      tone(f, f * 0.999, 1.7 - 0.12 * i, "sine", 0.06, 0.24 + i * 0.115),
    );
  },
  /** It lets go of him, and the day comes back. */
  ebb(tone, hiss, swell) {
    hiss(2300, 240, 1.1, 0.22, 0.5, 0, "lowpass");
    tone(118, 42, 0.6, "sine", 0.7, 0.3);
    hiss(500, 3400, 0.16, 0.34, 0.6, 0.3);
    hiss(3400, 900, 0.7, 0.18, 0.6, 0.44);
    [98, 98.7, 269].forEach((f, i) => tone(f, f * 0.998, 3.6, "sine", 0.14 / (i + 1), 0.32));
    swell(220, 220, 1.6, 0.03, 0.1);
  },
  /** A stamp comes down on paper. */
  seal(tone, hiss) {
    tone(140, 48, 0.16, "sine", 0.9);
    hiss(900, 260, 0.1, 0.5, 0.7, 0, "lowpass");
  },
} satisfies Record<string, (tone: Tone, hiss: Hiss, swell: Swell) => void>;

export type SoundId = keyof typeof SOUNDS;

const VOLUME = 0.8;
const BAND_VOLUME = 0.17;
/** What rings out in a wide hall. */
const IN_THE_HALL: readonly SoundId[] = ["dusk", "blossom", "drop", "surge", "ebb"];

/**
 * The tune: strings, a flute, and in a fight the drums. Notes are semitones above A, on a scale of five notes; -1 is
 * a rest. Every row is a bar of sixteen.
 */
const STRINGS = [
  [0, -1, 7, -1, 12, -1, 7, -1, 10, -1, 7, -1, 12, -1, 15, -1],
  [0, -1, 7, -1, 12, -1, 7, -1, 10, -1, 12, -1, 7, -1, 5, -1],
  [-5, -1, 3, -1, 7, -1, 3, -1, 10, -1, 7, -1, 3, -1, 7, -1],
  [-2, -1, 5, -1, 10, -1, 5, -1, 12, -1, 10, -1, 7, -1, 5, -1],
].flat();
/** The flute: from which sixteenth, which note, for how many of them. Its song lasts eight bars. */
const FLUTE = new Map<number, readonly [note: number, length: number]>([
  [8, [19, 6]],
  [14, [17, 2]],
  [16, [15, 10]],
  [28, [12, 4]],
  [32, [10, 6]],
  [40, [12, 6]],
  [48, [15, 12]],
  [72, [24, 6]],
  [78, [22, 2]],
  [80, [19, 8]],
  [90, [17, 4]],
  [96, [15, 6]],
  [104, [17, 4]],
  [108, [15, 4]],
  [112, [12, 14]],
]);
const SONG = 128;
const DRUMS = { low: [0, 6, 10], high: [4, 12, 15], wood: [2, 5, 8, 13] };
const SIXTEENTH = 60 / 92 / 4;

/** What exists once the browser lets the page make sound. */
interface Desk {
  context: BaseAudioContext;
  master: GainNode;
  band: GainNode;
  noise: AudioBuffer;
  /** Whatever goes in here echoes for a while. It takes a moment to build, so it is only made when it is needed. */
  hall?: AudioNode;
}

export class Sound {
  on = true;
  private desk: (Desk & { context: AudioContext }) | null = null;
  private hushed = false;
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
    const output = IN_THE_HALL.includes(id) ? (desk.hall ??= wideHall(desk)) : desk.master;
    SOUNDS[id](
      (...note) => playTone(desk, output, ...note),
      (...note) => playHiss(desk, output, ...note),
      (...note) => playSwell(desk, output, ...note),
    );
  }

  /** The band falls silent for a while. */
  hush(hushed: boolean) {
    const { desk } = this;
    if (!desk || hushed === this.hushed) return;
    this.hushed = hushed;
    const { band, context } = desk;
    band.gain.setTargetAtTime(hushed ? 0 : BAND_VOLUME, context.currentTime, hushed ? 0.09 : 0.7);
  }

  /**
   * Called every frame; writes the tune a little ahead of time.
   *
   * @param fighting with drums
   */
  playMusic(fighting: boolean) {
    const { desk } = this;
    if (!desk || !this.on || desk.context.state !== "running") return;
    const now = desk.context.currentTime;
    if (this.nextNoteAt < now - 0.5) this.nextNoteAt = now + 0.05;
    while (this.nextNoteAt < now + 0.16) {
      playBeat(desk, this.beat % SONG, this.nextNoteAt - now, fighting);
      this.nextNoteAt += SIXTEENTH;
      this.beat++;
    }
  }

  dispose() {
    void this.desk?.context.close();
    this.desk = null;
  }
}

function createDesk(volume: number) {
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
  band.gain.value = BAND_VOLUME;
  band.connect(master);
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return { context, master, band, noise };
}

/** Stone walls, far away: every sound comes back a thousand times, softer and duller. */
function wideHall({ context, master }: Desk) {
  const seconds = 3.2;
  const { sampleRate } = context;
  const echo = context.createBuffer(2, Math.round(seconds * sampleRate), sampleRate);
  for (let side = 0; side < 2; side++) {
    const samples = echo.getChannelData(side);
    let dull = 0;
    for (let i = 0; i < samples.length; i++) {
      const age = i / samples.length;
      const brightness = 0.5 * (1 - age) ** 2 + 0.05;
      dull += (Math.random() * 2 - 1 - dull) * brightness;
      // the first echoes take a moment to come back
      samples[i] = dull * (1 - age) ** 3.2 * Math.min(1, i / (0.012 * sampleRate));
    }
  }
  const input = context.createGain();
  const walls = context.createConvolver();
  walls.buffer = echo;
  const wet = context.createGain();
  wet.gain.value = 0.85;
  const dry = context.createGain();
  dry.gain.value = 0.72;
  input.connect(dry).connect(master);
  input.connect(walls).connect(wet).connect(master);
  return input;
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

function playSwell(
  desk: Desk,
  output: AudioNode,
  ...[from, to, seconds, volume = 0.2, delay = 0]: Parameters<Swell>
) {
  const { context, noise } = desk;
  const start = context.currentTime + delay;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, start);
  envelope.gain.linearRampToValueAtTime(volume, start + seconds * 0.55);
  envelope.gain.linearRampToValueAtTime(0, start + seconds);
  envelope.connect(output);
  if (from !== to) {
    const wind = context.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    wind.connect(filter).connect(envelope);
    wind.start(start);
    wind.stop(start + seconds + 0.03);
    return;
  }
  // three voices that are never quite in tune sound like more
  for (const off of [0.9965, 1, 1.0042]) {
    const voice = context.createOscillator();
    voice.type = off === 1 ? "triangle" : "sine";
    voice.frequency.value = from * off;
    voice.connect(envelope);
    voice.start(start);
    voice.stop(start + seconds + 0.03);
  }
}

/** A bamboo flute: it swells, and after a moment it trembles. */
function playFlute({ context, band }: Desk, hertz: number, seconds: number, delay: number) {
  const start = context.currentTime + delay;
  const pipe = context.createOscillator();
  pipe.type = "sine";
  pipe.frequency.setValueAtTime(hertz * 0.975, start);
  pipe.frequency.exponentialRampToValueAtTime(hertz, start + 0.07);
  const tremble = context.createOscillator();
  tremble.frequency.value = 5.1;
  const depth = context.createGain();
  depth.gain.setValueAtTime(0, start);
  depth.gain.linearRampToValueAtTime(0, start + 0.24);
  depth.gain.linearRampToValueAtTime(hertz * 0.009, start + 0.7);
  tremble.connect(depth).connect(pipe.frequency);
  const breath = context.createGain();
  breath.gain.setValueAtTime(0, start);
  breath.gain.linearRampToValueAtTime(0.42, start + 0.09);
  breath.gain.linearRampToValueAtTime(0.32, start + seconds * 0.75);
  breath.gain.linearRampToValueAtTime(0, start + seconds);
  pipe.connect(breath).connect(band);
  for (const voice of [pipe, tremble]) {
    voice.start(start);
    voice.stop(start + seconds + 0.02);
  }
}

function playBeat(desk: Desk, step: number, delay: number, fighting: boolean) {
  const inBar = step % 16;
  const string = STRINGS[step % STRINGS.length];
  const hertz = (semitones: number) => 220 * 2 ** (semitones / 12);
  const tone: Tone = (...note) => playTone(desk, desk.band, ...note);
  const hiss: Hiss = (...note) => playHiss(desk, desk.band, ...note);
  if (string !== -1) {
    const f = hertz(string);
    const loud = inBar % 8 ? 0.34 : 0.5;
    tone(f * 1.008, f, 0.7, "triangle", loud, delay);
    tone(f * 2.01, f * 2, 0.2, "sine", loud * 0.4, delay);
    hiss(3600, 2400, 0.012, 0.1, 1, delay);
  }
  const song = FLUTE.get(step);
  if (song) playFlute(desk, hertz(song[0]), song[1] * SIXTEENTH * 1.05, delay);
  if (!fighting) return;
  if (DRUMS.low.includes(inBar)) {
    tone(96, 46, 0.3, "sine", inBar ? 0.75 : 1.05, delay);
    hiss(420, 160, 0.07, 0.3, 0.7, delay, "lowpass");
  }
  if (DRUMS.high.includes(inBar)) {
    tone(210, 130, 0.12, "sine", 0.5, delay);
    hiss(1300, 700, 0.05, 0.22, 0.8, delay);
  }
  if (DRUMS.wood.includes(inBar)) tone(940, 860, 0.04, "triangle", 0.2, delay);
}

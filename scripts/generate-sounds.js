#!/usr/bin/env node
/**
 * Generuje krótkie dźwięki interfejsu do assets/sounds/ (WAV, 16 bit, mono, 22 050 Hz).
 * Dźwięki są syntetyzowane od zera, więc nie mają obcych licencji. Uruchom: node scripts/generate-sounds.js
 * Ziarno losowości jest stałe, więc wynik jest powtarzalny.
 */
const fs = require('node:fs');
const path = require('node:path');

const RATE = 22050;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

let seed = 12345;
/** Powtarzalny szum w zakresie -1..1. */
function noise() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return (seed / 0x7fffffff) * 2 - 1;
}

function buffer(seconds) {
  return new Float32Array(Math.round(seconds * RATE));
}

/** Dodaje do `buf` od chwili `at` sygnał `fn(t)` o długości `len` sekund. */
function mix(buf, at, len, fn) {
  const start = Math.round(at * RATE);
  const n = Math.round(len * RATE);
  for (let i = 0; i < n && start + i < buf.length; i++) buf[start + i] += fn(i / RATE);
}

const sine = (f, t) => Math.sin(2 * Math.PI * f * t);
/** Obwiednia: szybkie narastanie i wykładnicze wygaszanie. */
const env = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

/** Jednobiegunowy filtr dolnoprzepustowy (łagodzi szum). */
function lowpass(fn, alpha) {
  let y = 0;
  return (t) => {
    y += alpha * (fn(t) - y);
    return y;
  };
}

/** Filtr górnoprzepustowy (szum staje się „plastikowym” kliknięciem). */
function highpass(fn, alpha) {
  let prevX = 0;
  let y = 0;
  return (t) => {
    const x = fn(t);
    y = alpha * (y + x - prevX);
    prevX = x;
    return y;
  };
}

function normalize(buf, peak) {
  let max = 0;
  for (const v of buf) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? peak / max : 1;
  // Krótkie wygaszenie na końcu – bez trzasku przy ucięciu.
  const fade = Math.min(buf.length, Math.round(0.005 * RATE));
  for (let i = 0; i < buf.length; i++) {
    const tail = buf.length - i;
    buf[i] *= k * (tail < fade ? tail / fade : 1);
  }
  return buf;
}

function writeWav(name, buf) {
  const data = Buffer.alloc(buf.length * 2);
  buf.forEach((v, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2));
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  fs.writeFileSync(path.join(OUT, `${name}.wav`), Buffer.concat([header, data]));
}

/**
 * Szelest papieru: szum w paśmie ok. 1–5 kHz z „ziarnem” włókien (nierówna głośność), narastający i cichnący
 * jak przesuwanie płyty w kopercie; na końcu ciche, głuche „puff”, gdy płyta wychodzi. `tone` < 1 – niżej.
 */
function sleeve(seconds, tone) {
  const b = buffer(seconds + 0.08);
  const band = lowpass(highpass(noise, 0.82 + 0.1 * (1 - tone)), 0.45 * tone);
  const grain = lowpass(() => Math.abs(noise()), 0.02);
  mix(b, 0, seconds, (t) => {
    const x = t / seconds;
    const swell = Math.sin(Math.PI * Math.min(1, x * 1.15)) ** 1.5;
    return band(t) * (0.45 + 1.6 * grain(t)) * swell;
  });
  mix(b, seconds - 0.02, 0.1, lowpass((t) => 0.5 * noise() * env(t, 0.004, 0.025), 0.12));
  return normalize(b, 0.55);
}

const sounds = {
  /** Odczyt kodu: krótki, miękki „pik”. */
  scan() {
    const b = buffer(0.12);
    mix(b, 0, 0.12, (t) => (sine(1760, t) + 0.25 * sine(3520, t)) * env(t, 0.004, 0.035));
    return normalize(b, 0.8);
  },
  /** Kod już na liście: dwa niższe tony. */
  scanDuplicate() {
    const b = buffer(0.26);
    const tone = (t) => sine(660, t) * env(t, 0.004, 0.03);
    mix(b, 0, 0.1, tone);
    mix(b, 0.13, 0.1, tone);
    return normalize(b, 0.75);
  },
  /** Płyta na półce: głuche stuknięcie pudełka o deskę. */
  added() {
    const b = buffer(0.25);
    mix(b, 0, 0.25, (t) => sine(140 * (1 - 0.3 * Math.min(t / 0.08, 1)), t) * env(t, 0.002, 0.045));
    mix(b, 0, 0.03, lowpass((t) => noise() * env(t, 0.001, 0.008), 0.35));
    return normalize(b, 0.85);
  },
  /** Płyta CD wysuwana z papierowej koperty: krótki szelest papieru i miękkie „puff” na końcu. */
  sleeveCd() {
    return sleeve(0.55, 1);
  },
  /** Winyl wysuwany z papierowej koperty: dłuższy, niższy szelest dużej koperty. */
  sleeveVinyl() {
    return sleeve(0.75, 0.75);
  },
  /** Losowanie: tyknięcie przy zmianie okładki. */
  tick() {
    // Dłuższe i pełniejsze niż pierwotne 30 ms: bardzo krótkie dźwięki Android potrafi zagrać ledwo słyszalnie.
    const b = buffer(0.09);
    mix(b, 0, 0.09, (t) => (sine(1500, t) * 0.7 + sine(3000, t) * 0.2 + noise() * 0.3) * env(t, 0.0008, 0.014));
    return normalize(b, 0.95);
  },
  /** Koniec losowania: dzwoneczek. */
  ding() {
    const b = buffer(0.8);
    const partials = [
      [1046.5, 1, 0.3],
      [2093, 0.4, 0.18],
      [2890, 0.25, 0.1],
      [4186, 0.1, 0.06],
    ];
    for (const [f, g, d] of partials) mix(b, 0, 0.8, (t) => g * sine(f, t) * env(t, 0.003, d));
    return normalize(b, 0.7);
  },
};

fs.mkdirSync(OUT, { recursive: true });
for (const [name, make] of Object.entries(sounds)) writeWav(name, make());
console.log(`Zapisano ${Object.keys(sounds).length} dźwięków w ${path.relative(process.cwd(), OUT)}`);

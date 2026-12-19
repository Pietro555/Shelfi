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
  /** Otwarcie pudełka CD: dwa plastikowe kliknięcia zawiasu. */
  cdOpen() {
    const b = buffer(0.14);
    const click = (gain) => highpass((t) => gain * noise() * env(t, 0.0005, 0.006), 0.6);
    mix(b, 0, 0.03, click(1));
    mix(b, 0.06, 0.03, click(0.7));
    return normalize(b, 0.6);
  },
  /** Igła na winylu: stuknięcie i chwila trzasków, które cichną. */
  vinylNeedle() {
    const b = buffer(0.9);
    mix(b, 0, 0.12, (t) => sine(90, t) * env(t, 0.002, 0.03));
    mix(b, 0, 0.9, lowpass((t) => 0.12 * noise() * Math.exp(-t / 0.35), 0.25));
    for (let i = 0; i < 14; i++) {
      const at = 0.05 + ((noise() + 1) / 2) * 0.75;
      const gain = 0.5 + 0.5 * Math.abs(noise());
      mix(b, at, 0.006, highpass((t) => gain * noise() * env(t, 0.0003, 0.0012), 0.5));
    }
    return normalize(b, 0.55);
  },
  /** Losowanie: tyknięcie przy zmianie okładki. */
  tick() {
    const b = buffer(0.03);
    mix(b, 0, 0.03, (t) => (sine(2400, t) * 0.6 + noise() * 0.4) * env(t, 0.0005, 0.004));
    return normalize(b, 0.5);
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

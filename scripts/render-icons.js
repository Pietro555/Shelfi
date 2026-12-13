// Renderuje ikony aplikacji z logo „Półka” (assets/logo/shelfi-logo.svg jest wzorem w jasnych kolorach).
// Uruchomienie: node scripts/render-icons.js  (wymaga Playwright z Chromium; wynik w assets/)
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ASSETS = path.join(__dirname, '..', 'assets');

const LIGHT = { bg: '#F7F8FA', ink: '#2F3B4C', acc: '#5B7DB1', disc: '#DDE3EC' };
const DARK = { bg: '#15181D', ink: '#E8ECF2', acc: '#8FB0E3', disc: '#3A424F' };

// Logo w układzie 100x100: grzbiety dwóch płyt, krążek z rowkiem i otworem, półka.
function logo(c, { hole = c.bg } = {}) {
  return `
  <rect x="16" y="22" width="11" height="58" rx="3" fill="${c.ink}"/>
  <rect x="30" y="28" width="9" height="52" rx="3" fill="${c.ink}" opacity=".75"/>
  <circle cx="62" cy="50" r="28" fill="${c.disc}" stroke="${c.ink}" stroke-width="4"/>
  <circle cx="62" cy="50" r="17" fill="none" stroke="${c.acc}" stroke-width="2.5" opacity=".85"/>
  <circle cx="62" cy="50" r="6.5" fill="${hole}" stroke="${c.ink}" stroke-width="3"/>
  <rect x="10" y="80" width="80" height="5" rx="2.5" fill="${c.ink}"/>`;
}

// Wersja jednobarwna (Android 13+, ikony tematyczne): tylko kształt, kolor bierze system.
function monochrome() {
  // Krążek nie ma wypełnienia, więc grzbiety są przycięte maską w miejscu krążka.
  return `
  <mask id="m"><rect width="100" height="100" fill="#fff"/><circle cx="62" cy="50" r="31.5" fill="#000"/></mask>
  <g mask="url(#m)">
    <rect x="16" y="22" width="11" height="58" rx="3" fill="#fff"/>
    <rect x="30" y="28" width="9" height="52" rx="3" fill="#fff"/>
  </g>
  <circle cx="62" cy="50" r="28" fill="none" stroke="#fff" stroke-width="5"/>
  <circle cx="62" cy="50" r="17" fill="none" stroke="#fff" stroke-width="3"/>
  <circle cx="62" cy="50" r="5" fill="#fff"/>
  <rect x="10" y="80" width="80" height="5" rx="2.5" fill="#fff"/>`;
}

// scale: jaką część boku zajmuje pole 100x100 logo; logo jest środkowane wizualnie (środek kształtu ≈ (50, 53)).
function svg(size, content, { bg = null, scale = 1, radius = 0 } = {}) {
  const box = size * scale;
  const k = box / 100;
  const tx = (size - box) / 2;
  const ty = (size - box) / 2 - 3.5 * k;
  const back = bg ? `<rect width="${size}" height="${size}" rx="${radius}" fill="${bg}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${back}<g transform="translate(${tx} ${ty}) scale(${k})">${content}</g></svg>`;
}

const OUTPUTS = [
  // Ikona ogólna (iOS / sklep): pełne tło, logo ~72% boku.
  ['icon.png', 1024, svg(1024, logo(LIGHT), { bg: LIGHT.bg, scale: 0.72 })],
  // Android adaptive: warstwa 108dp, bezpieczne koło 66dp -> logo mieści się w ~58% boku.
  ['android-icon-foreground.png', 1024, svg(1024, logo(LIGHT), { scale: 0.54 })],
  ['android-icon-background.png', 1024, svg(1024, '', { bg: LIGHT.bg })],
  ['android-icon-monochrome.png', 1024, svg(1024, monochrome(), { scale: 0.54 })],
  // Splash: przezroczyste tło (kolor tła w app.json), osobny wariant na tryb ciemny.
  ['splash-icon.png', 1024, svg(1024, logo(LIGHT), { scale: 0.9 })],
  ['splash-icon-dark.png', 1024, svg(1024, logo(DARK), { scale: 0.9 })],
  ['favicon.png', 48, svg(48, logo(LIGHT), { bg: LIGHT.bg, scale: 0.86, radius: 10 })],
];

(async () => {
  fs.writeFileSync(path.join(ASSETS, 'logo', 'shelfi-logo.svg'), svg(100, logo(LIGHT)) + '\n');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, size, markup] of OUTPUTS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await page.screenshot({
      path: path.join(ASSETS, name),
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    });
    console.log('zapisano', name);
  }
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

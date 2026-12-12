// Serwuje wyeksportowaną wersję web (dist/) z nagłówkami COOP/COEP, których wymaga expo-sqlite na web.
// `npx expo start --web` w SDK 58 nie dodaje ich do strony HTML, więc półka na web działa tylko tak.
// Użycie: npm run web:preview  →  http://localhost:8081
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(process.argv[2] ?? 'dist');
const port = Number(process.env.PORT ?? 8081);
const types = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
};

http
  .createServer((req, res) => {
    let file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = fs.existsSync(`${file}.html`) ? `${file}.html` : path.join(root, 'index.html');
    }
    res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    res.setHeader('Content-Type', types[path.extname(file)] ?? 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, () => console.log(`Shelfi web: http://localhost:${port}`));

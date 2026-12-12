const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Migracje Drizzle (pliki .sql) są dołączane do bundla.
config.resolver.sourceExts.push('sql');

// expo-sqlite na web używa wa-sqlite (WebAssembly) i SharedArrayBuffer,
// który wymaga nagłówków COOP/COEP na serwerze deweloperskim.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;

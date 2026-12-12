const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Migracje Drizzle (pliki .sql) są dołączane do bundla.
config.resolver.sourceExts.push('sql');

module.exports = config;

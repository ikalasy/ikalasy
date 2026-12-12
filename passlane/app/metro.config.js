// Content packs live outside the app root (../content, owned by Team B), so Metro has to
// watch that folder to bundle the JSON files that src/content/generated.ts imports.
const path = require('path');
const fs = require('fs');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const contentDir = path.resolve(__dirname, '../content');
if (fs.existsSync(contentDir)) {
  config.watchFolders = [...(config.watchFolders ?? []), contentDir];
}

module.exports = config;

const path = require('node:path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Shared, dependency-free helpers (`~/lib/...`) are imported from the web app's source.
config.watchFolders = [...config.watchFolders, path.resolve(__dirname, '../../src/lib')]

module.exports = config

// metro.config.js
// Allow Metro to resolve .mjs files used by the Holepunch worklet ecosystem.

const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

// Bare/Holepunch packages ship as .mjs — ensure Metro can resolve them
config.resolver.sourceExts = ['mjs', 'cjs', ...config.resolver.sourceExts]
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== 'mjs')

module.exports = config

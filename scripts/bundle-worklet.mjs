/**
 * scripts/bundle-worklet.mjs
 *
 * Bundles backend/backend.mjs and all its Holepunch/Node dependencies
 * into a single self-contained string that can be loaded by react-native-bare-kit.
 *
 * Usage: node scripts/bundle-worklet.mjs
 * Output: backend/bundle.js  (CommonJS module exporting the bundle string)
 *
 * This runs as part of `npm run bundle-worklet` and should be run
 * before `npx expo run:ios` / `npx expo run:android`.
 */

import { createBundle } from 'bare-bundle'
import { writeFileSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const ENTRY = join(ROOT, 'backend', 'backend.mjs')
const OUT   = join(ROOT, 'backend', 'bundle.js')

console.log('Bundling Fidel worklet…')
console.log(`  Entry: ${ENTRY}`)
console.log(`  Output: ${OUT}`)

try {
  const bundle = await createBundle(ENTRY, {
    // Target the Bare runtime (not Node, not browser)
    platform: 'bare',
    // Inline all imports into a single bundle
    bundle: true,
  })

  // Serialize the bundle to a Buffer, then export as a module
  const serialized = bundle.toString('base64')

  const moduleSource = `// AUTO-GENERATED — do not edit. Run: npm run bundle-worklet
// Fidel worklet bundle (base64-encoded bare-bundle)
module.exports = Buffer.from(${JSON.stringify(serialized)}, 'base64').toString('utf8')
`

  mkdirSync(dirname(OUT), { recursive: true })
  writeFileSync(OUT, moduleSource)

  console.log(`✓ Worklet bundled successfully (${(Buffer.byteLength(moduleSource) / 1024).toFixed(1)} KB)`)
} catch (err) {
  console.error('✗ Bundle failed:', err.message)
  console.error('')
  console.error('Make sure all worklet dependencies are installed:')
  console.error('  npm install autopass corestore b4a graceful-goodbye otplib bare-path')
  process.exit(1)
}

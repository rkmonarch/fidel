// AUTO-GENERATED — do not edit manually.
// Run `npm run bundle-worklet` after installing dependencies to regenerate.
//
// This file is committed so the app can load the worklet without a separate
// build step in CI. Regenerate whenever backend/backend.mjs changes.

module.exports = `
// Fidel worklet stub — run 'npm run bundle-worklet' to generate the real bundle

const send = (o) => BareKit.IPC.write(Buffer.from(JSON.stringify(o) + '\\n'))

send({ type: 'event', name: 'worklet:ready', data: { version: '1.0.0-stub' } })

let buf = ''
BareKit.IPC.on('data', (chunk) => {
  buf += chunk.toString()
  const lines = buf.split('\\n')
  buf = lines.pop()
  for (const line of lines) {
    if (!line.trim()) continue
    try {
      const msg = JSON.parse(line)
      if (msg.type === 'request') {
        // Stub responses — vault:init returns ok so UI loads
        const stubs = {
          'vault:init': { ok: true },
          'account:list': { ok: true, accounts: [] },
          'account:getCodes': { ok: true, codes: {} },
        }
        send({ type: 'response', id: msg.id, result: stubs[msg.method] ?? { ok: false, error: 'Bundle not built. Run: npm run bundle-worklet' } })
      }
    } catch {}
  }
})
`

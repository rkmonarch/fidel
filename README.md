# Fidel

A beautiful, privacy-first, zero-infrastructure **P2P TOTP Authenticator** built with [Pear Runtime](https://docs.pears.com) + React Native (Bare + Expo).

Think Google Authenticator — but your secrets never touch a server. Sync across all your devices directly, device-to-device, encrypted end-to-end via [Autopass](https://github.com/holepunchto/autopass).

---

## Features

- **Scan QR codes** or add accounts manually (otpauth:// standard)
- **Live 6-digit TOTP codes** with animated 30-second countdown rings
- **Copy on tap** with haptic feedback
- **P2P sync** across all your devices — no accounts, no cloud, no servers
- **Biometric unlock** (Face ID / Fingerprint)
- **Works fully offline** — all storage is local

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | [Bare](https://github.com/nicolo-ribaudo/bare) via `react-native-bare-kit` |
| UI | React Native + Expo (TypeScript) |
| Routing | expo-router |
| Vault | [Autopass](https://github.com/holepunchto/autopass) + Corestore |
| TOTP | [otplib](https://github.com/yeojz/otplib) (RFC 6238) |
| P2P | Hyperswarm (built into Autopass) |
| QR Scan | expo-camera |
| Biometrics | expo-local-authentication |

## Architecture

```
React Native UI (expo-router)
        │
        │  newline-delimited JSON over BareKit IPC
        │
Bare Worklet (backend/backend.mjs)
        │
        │  Autopass API
        │
Corestore → Hypercore → Hyperswarm (P2P)
```

All P2P logic runs in the Bare worklet thread. The UI communicates via a lightweight JSON request/response + push-event protocol.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Bundle the Bare worklet (required before first build)
npm run bundle-worklet

# 3. Run on iOS
npx expo run:ios

# 4. Run on Android
npx expo run:android
```

> **Note:** `npm run bundle-worklet` must be re-run whenever `backend/backend.mjs` changes.

## P2P Sync

1. On Device A: go to **Settings → Create Invite**, copy the invite code
2. On Device B: go to **Settings → Accept Invite**, paste the code
3. Both devices will sync automatically whenever they're on the same network or internet

## Project Structure

```
fidel/
├── app/
│   ├── _layout.tsx          # Root layout + biometric gate
│   ├── index.tsx            # Home screen (live TOTP list)
│   ├── add.tsx              # Add account (QR + manual)
│   ├── settings.tsx         # Sync + security settings
│   ├── components/
│   │   ├── AccountCard.tsx  # TOTP card with countdown ring
│   │   ├── CountdownRing.tsx
│   │   ├── EmptyState.tsx
│   │   └── SyncStatusBadge.tsx
│   ├── hooks/
│   │   ├── useRPC.ts        # Worklet IPC bridge
│   │   └── useBiometrics.ts
│   └── theme/
│       └── index.ts         # Colors, typography, spacing
├── backend/
│   ├── backend.mjs          # Bare worklet source (TOTP + vault + P2P)
│   └── bundle.js            # Compiled worklet bundle (auto-generated)
└── scripts/
    └── bundle-worklet.mjs   # Worklet bundler script
```

## License

MIT

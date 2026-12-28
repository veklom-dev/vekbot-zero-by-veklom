# Changelog

## 0.0.0 — 2026-12-28 (VGS-004 Draft)
- Added VGS-004 v1.0.0-draft `README.md`, `veklom.yaml`, `assets/veklom-logo.svg`, `SECURITY.md`, `CONTRIBUTING.md`, `SUPPORT.md`, and `CHANGELOG.md`.
- Aligned `core/invariants/slashing_gate.ts` and `core/test/slashing_gate.test.ts` 1:1 with `contracts/src/VeklomSlashingGate.sol` (`5/5/70/20` bps, 6-decimal micro-USDC).
- Moved local Vite dev server from `:3000 --host=0.0.0.0` to `127.0.0.1:4600` to avoid colliding with CapabilityOS VLink (`:3000`).
- Added `contracts/script/DeployBaseSepolia.s.sol` and `contracts/.env.example` (dry-run verified on Base Sepolia chain ID `84532`).

# Contributing

Contributions are subject to review, applicable licensing (`Apache-2.0` as noted in `contracts/src/*.sol` SPDX headers), and ownership verification requirements under VGS-004.

Before submitting changes:
1. Run `npm run test:slashing` and verify off-chain invariants remain aligned with `contracts/src/VeklomSlashingGate.sol` (`5/5/70/20` bps, 6-decimal micro-USDC).
2. Ensure no `.env` files, credentials, or private keys are included.
3. Keep public documentation honest and free of unsupported `VERIFIED` claims.

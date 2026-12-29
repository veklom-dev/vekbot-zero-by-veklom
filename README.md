> **Smart-Contract Warning — TESTNET-ONLY & UNAUDITED:** All Solidity contracts in this repository (`contracts/src/*.sol`) are **TESTNET-ONLY & UNAUDITED** (Base Sepolia chain ID `84532` / local evaluation only). Do not deploy with real mainnet funds prior to an independent third-party security audit.

<div align="center">
  <img src="./assets/veklom-logo.svg" alt="VEKLOM" width="240" />

# VekBot-Zero by Veklom

### Zero-Trust Local Consequence Operating Fabric & Base L2 Operator-Safety Layer

**A VEKLOM Technology Product**

[Website](https://veklom.com/) |
[Manifest](./veklom.yaml) |
[Contracts](./contracts/src/) |
[Security](#10-security--privacy) |
[Licensing](#11-intellectual-property--licensing)

</div>

---

## 01. Corporate & Product Identity

| Field | Value |
| --- | --- |
| Legal Entity | Veklom Inc. |
| Jurisdiction | Canada |
| Corporate Statute | Canada Business Corporations Act (CBCA) |
| Product | VekBot-Zero by Veklom |
| Product ID | VKLM-VEKBOT-ZERO |
| Division | RISC / Base L2 Safety Layer |
| Repository Type | Source & Distribution |
| Product Version | 0.0.0 |
| Documentation Version | VGS-004 v1.0.0-draft |
| Development Status | EXPERIMENTAL |
| Verification Status | DEVELOPER_REPORTED (Independent Audit Pending) |
| Ownership Status | PENDING_VERIFICATION |
| License | See [`LICENSE`](./LICENSE) (All Rights Reserved — Evaluation & Discovery Only; `contracts/src/*.sol` retain existing SPDX headers pending formal legal review) |
| Maintainer | anthony@veklom.com |
| Last Reviewed | 2026-12-28 |

Corporate identity verification:
- Legal name: **Veklom Inc.**
- Incorporation number: Not disclosed in this manifest (pending verified registry link)
- Corporate record reference: Internal registry (pending verification)
- Verification date: 2026-12-28

*Corporate identity does not establish ownership of every asset contained in this repository.*

---

## 02. Executive Overview

### What is VekBot-Zero by Veklom?
VekBot-Zero by Veklom is a **Zero-Trust Local Consequence Operating Fabric** combining Base L2 operator-safety Solidity contracts, deterministic off-chain verification invariants, offline-verifiable FRE 902(13)/(14) evidence packs, a 17×17 optical quorum E-Stop module (`vchip/`), and a local 3D spatial cockpit. It is designed to constrain autonomous agents and off-chain operators with hard spend clamps, EIP-712 authority gates, and enforceable collateral slashing (`Delta C == 0` on policy violation). The smart contracts are **unaudited and for local/testnet evaluation only**.

### Who is it for?
- **Base & Ethereum L2 builders** deploying autonomous agents or off-chain operators that require enforceable on-chain spend caps and slashing.
- **Security & compliance engineers** evaluating deterministic RFC 8785 JCS canonicalization, Ed25519 verification, and offline FRE 902 evidence packs.
- **Enterprise evaluators** assessing fail-closed execution patterns and loopback-isolated operator tooling.

### Who is it not for?
- Production **mainnet** deployment with real user funds prior to an independent third-party security audit.
- Use cases requiring unverified, turnkey managed SaaS hosting.

---

## 03. Problem, Solution & Differentiation

| Capability | VEKLOM Approach | Evidence |
| --- | --- | --- |
| Non-Reverting Bond Slashing | Policy violations slash the operator's escrowed USDC bond and return `false` (`deltaC == 0`) so the EVM does **not** roll back the slash | [`VeklomAuthorityGate.sol`](./contracts/src/VeklomAuthorityGate.sol) |
| Canonical 5 / 5 / 70 / 20 Slashing Split | Exact 6-decimal micro-USDC precision (`$357.90 = 357_900_000`) aligned 1:1 between Solidity and TypeScript invariants | [`VeklomSlashingGate.sol`](./contracts/src/VeklomSlashingGate.sol), [`slashing_gate.ts`](./core/invariants/slashing_gate.ts) |
| 2-of-3 On-Chain ESTOP Quorum | Registered guardians can freeze consequence execution in 1 block | [`VeklomAuthorityGate.sol`](./contracts/src/VeklomAuthorityGate.sol) |
| Offline Evidence Verification | FRE 902(13)/(14) canonical record export, detached attestation, ZIP packager, and offline verifier | [`compliance/fre902/`](./compliance/fre902/) |

*No competitive superiority is implied without documented comparative testing.*

---

## 04. Capabilities & Maturity

| ID | Capability | Status | Evidence |
| --- | --- | --- | --- |
| VKLM-CAP-001 | Base L2 Safety & Slashing Contracts (`solc 0.8.24`, 14/14 Foundry tests + 2× 10,000-run fuzz) | IMPLEMENTED | [`contracts/`](./contracts/) |
| VKLM-CAP-002 | Off-Chain Slashing & Spend-Clamp Invariants (`5/5/70/20` bps, 6-decimal micro-USDC, 5/5 tests) | IMPLEMENTED | [`core/test/slashing_gate.test.ts`](./core/test/slashing_gate.test.ts) |
| VKLM-CAP-003 | FRE 902(13)/(14) Offline Evidence Packs | EXPERIMENTAL | [`compliance/fre902/`](./compliance/fre902/) |
| VKLM-CAP-004 | Base Sepolia Live Broadcast (currently dry-run verified on chain ID `84532`) | EXPERIMENTAL | [`contracts/script/DeployBaseSepolia.s.sol`](./contracts/script/DeployBaseSepolia.s.sol) |
| VKLM-CAP-005 | Independent Third-Party Smart Contract Audit | PLANNED | N/A |

*A `VERIFIED` designation does not imply independent certification or production readiness.*

---

## 05. System Architecture & Trust Boundaries

- **Public/Testnet Contract Surface (`contracts/`):** `VeklomSafetyRegistry`, `VeklomEthicalSlashingDispatcher`, `VeklomAuthorityGate`, `OperatorStakingFactory`, and `VeklomSlashingGate` (Base Sepolia chain ID `84532` target).
- **Deterministic Off-Chain Core (`core/` & `compliance/`):** RFC 8785 JCS, Ed25519 signature verification, slashing/spend-clamp invariants, and FRE 902 evidence packs.
- **Physical / Optical Quorum (`vchip/`):** 17×17 optical matrix encoder/decoder, specular check, and E-Stop quorum.
- **Local Operator Surface (`daemon/` & `src/`):** Strictly loopback-isolated local IPC/WebSocket daemon and Vite 3D cockpit bound to `127.0.0.1:4600` (clear of CapabilityOS `3000–3099` and `8000–8099`).
- **Restricted Secrets:** Private keys and environment files (`contracts/.env`, `.env.local`) must never be committed or exposed in public manifests.

---

## 06. Product Boundaries & Limitations

| ID | Limitation | Impact | Mitigation |
| --- | --- | --- | --- |
| VKLM-LIM-001 | Contracts have not undergone an independent third-party security audit | Unsuitable for mainnet funds | Restrict to local Foundry tests and Base Sepolia testnet until audited |
| VKLM-LIM-002 | Base Sepolia deployment is currently dry-run only (not yet broadcast) | No live on-chain addresses exist yet | Broadcast `contracts/deploy-base-sepolia.ps1` from a funded testnet wallet |
| VKLM-LIM-003 | Tight wall-clock microbenchmark assertions in `milestone1.test.ts` and `milestone6.test.ts` | Can miss SLA thresholds on loaded Windows hosts | Run functional tests separately from hardware-specific SLA benchmarks |

---

## 07. System Requirements

| Requirement | Specification |
| --- | --- |
| Operating System | Windows 11 or Linux / Ubuntu 24.04 (WSL2) |
| Runtime | Node.js 22+ (required for built-in `node:sqlite`) |
| Smart Contracts | Foundry (`forge`, `solc 0.8.24`) for `.t.sol` tests and deployment |
| Network | Loopback only (`127.0.0.1:4600`); Base Sepolia RPC only for testnet deploy |

---

## 08. Installation & Downloads

```bash
# Install dependencies
npm install

# Run local 3D cockpit on loopback port 4600 (clear of all locked VEKLOM ports)
npm run dev
```

For Base Sepolia testnet deployment (testnet wallet only — never commit `.env`):

```powershell
# Copy contracts/.env.example -> contracts/.env and populate testnet addresses
& ".\contracts\deploy-base-sepolia.ps1" -DryRun
```

---

## 09. Reproducibility & Evidence

```bash
# Off-chain slashing gate invariants (5/5 passing, 5/5/70/20 bps, 6-decimal micro-USDC)
npm run test:slashing

# FRE 902 offline evidence pack verification (3/3 passing)
npm run test:milestone-5

# Solidity contracts & fuzz tests (requires Foundry installed)
cd contracts && forge test -vv
```

Independent third-party verification status: **PENDING**.

---

## 10. Security & Privacy

- **Loopback Isolation:** Dev server (`127.0.0.1:4600`) and local daemon bind strictly to loopback.
- **Secret Handling:** Never commit `contracts/.env`, `.env.local`, or private keys.
- **Vulnerability Disclosure:** Private coordinated disclosure only (`anthony@veklom.com`).
- **Regulatory Considerations:** References to PIPEDA or Quebec Law 25 are design considerations, not proof of compliance certification.

---

## 11. Intellectual Property & Licensing

Veklom Inc. identifies this repository as part of its technology portfolio. No patent protection, patent application, or patent grant is implied unless explicitly documented. Solidity contract SPDX headers specify `Apache-2.0`. Commercial licensing inquiries: `anthony@veklom.com`.

---

## 14. Machine & AI Discovery

- **Manifest:** [`veklom.yaml`](./veklom.yaml) (Standard `VGS-004`, version `1.0.0-draft`)
- **Product ID:** `VKLM-VEKBOT-ZERO`
- **Discovery Boundaries:** Public discovery metadata grants **no** execution authority, no access to private source code, and no permission to bypass authentication.

---

## 17. Roadmap

- **Released / Completed Locally:** Aligned 5/5/70/20 slashing split & 6-decimal micro-USDC invariants; loopback port lock (`127.0.0.1:4600`); VGS-004 `veklom.yaml` manifest; Base Sepolia dry-run simulation (`84532`).
- **In Progress:** Publishing `vekbot-zero-by-veklom` under `github.com/veklom-dev`; Base Sepolia live testnet broadcast.
- **Planned:** Independent third-party smart contract audit; formal JSON Schema validator & GitHub Actions compliance gate for `veklom.yaml`.

---

## 19. Federal Incorporation Disclaimer & Legal Notices

Veklom Inc. is identified as a Canadian corporation incorporated under the Canada Business Corporations Act. Federal incorporation does not constitute Government of Canada endorsement, regulatory certification, approval of software or security claims, patent protection, trademark registration, automatic transfer of intellectual property, or a guarantee of commercial or technical performance.

Copyright © 2026 Veklom Inc. Rights holder verification pending. All rights reserved except as expressly permitted by applicable licenses.

---

<div align="center">

**VEKLOM**
Where Cloud Meets Its Private Side.
Canadian Technology · Governed Execution · Sovereign Infrastructure
[https://veklom.com](https://veklom.com) · Standard: VGS-004 v1.0.0-draft · Last Reviewed: 2026-12-28

</div>

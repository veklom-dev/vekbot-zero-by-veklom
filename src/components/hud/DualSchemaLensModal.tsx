/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * DUAL-SCHEMA COMMUNICATION LENS
 * Seamlessly alternates between:
 * 1. Low-Level Technical Telemetry / Silicon Forensic Standard
 * 2. Executive Jargon-Free Plain-English Metaphors
 * 
 * Demystifies the 8 core deep-tech primitives:
 * 1. VirtualDB -> The Magic Time-Machine Mirror
 * 2. LockerPhycer -> The Invisible Safe
 * 3. CAPPO -> The Smart Allowance Piggy Bank
 * 4. CR Bank -> The Un-Rewindable Car Odometer
 * 5. vChip MiniQR -> The Unfakeable Rainbow Keycard
 * 6. VeklomAuthorityGate.sol -> The Unbreakable Vault Door
 * 7. Robin Hood Slashing Protocol -> The Bad-Guy Penalty Box
 * 8. Emergency Stop (ESTOP) -> The Giant Red Panic Button
 */

import React, { useState } from 'react';
import { 
  Languages, 
  X, 
  ShieldCheck, 
  Cpu, 
  Sparkles, 
  CheckCircle2, 
  ArrowRight,
  Database,
  Lock,
  Coins,
  History,
  QrCode,
  DoorClosed,
  Scale,
  Zap
} from 'lucide-react';

export interface DualSchemaItem {
  id: string;
  technicalName: string;
  plainEnglishName: string;
  icon: any;
  technicalSpec: string;
  plainEnglishExplanation: string;
  guaranteeMetric: string;
}

export const DUAL_SCHEMA_PRIMITIVES: DualSchemaItem[] = [
  {
    id: 'virtualdb',
    technicalName: 'VirtualDB (Three-Bucket Delta Store)',
    plainEnglishName: 'The Magic Time-Machine Mirror',
    icon: Database,
    technicalSpec: 'In-memory Copy-on-Write (CoW) SQL transaction proxy isolating WAL deltas from host disk. Discard latency ≤ 0.04 ms.',
    plainEnglishExplanation: 'The computer lets the AI play in front of a mirror. Even if the AI tries to erase everything, it only smudges the mirror. You press one button, and the mirror wipes clean instantly with zero damage to your real files.',
    guaranteeMetric: 'Strict ΔC ≡ 0 bytes on disk (0.038 ms wipe)',
  },
  {
    id: 'lockerphycer',
    technicalName: 'LockerPhycer (17-Phase MicroVM Enclave)',
    plainEnglishName: 'The Invisible Safe',
    icon: Lock,
    technicalSpec: 'Ephemeral hardware-isolated execution cell with wire-level AES-256-GCM proxy binding and WHPX / Firecracker microVM containment.',
    plainEnglishExplanation: 'When the robot works, it sits in a room with no doors. It never touches your actual passwords. As soon as the robot finishes its job, the room vanishes into thin air.',
    guaranteeMetric: 'Secretless proxy • Zero credential leak',
  },
  {
    id: 'cappo',
    technicalName: 'CAPPO (Capability Bounds Matrix)',
    plainEnglishName: 'The Smart Allowance Piggy Bank',
    icon: Coins,
    technicalSpec: 'Single-use cryptographically signed authority token enforcing execution call depth, spending ceilings, and non-bypassable headroom.',
    plainEnglishExplanation: 'Instead of giving your robot the whole wallet, you hand it a tiny gift card with a $50 limit. If it tries to buy something for $51, the cash register slams shut automatically.',
    guaranteeMetric: 'Deterministic spend ceiling (reverts on $0.01 over)',
  },
  {
    id: 'crbank',
    technicalName: 'CR Bank (Registers CR0–CR4)',
    plainEnglishName: 'The Un-Rewindable Car Odometer',
    icon: History,
    technicalSpec: 'Monotonic hardware-simulated security register bank tracking epoch state, nonces, and replay counters across worker processes.',
    plainEnglishExplanation: "Just like a car's mileage counter can only tick forward and never backward, the system clicks forward after every action. If a bad guy tries to reuse yesterday's ticket, the machine blocks it because that number is already gone.",
    guaranteeMetric: 'Strict monotonic nonce sequence • Replay impossible',
  },
  {
    id: 'vchip',
    technicalName: 'vChip MiniQR (17x17 Chromatic Carrier)',
    plainEnglishName: 'The Unfakeable Rainbow Keycard',
    icon: QrCode,
    technicalSpec: 'Multi-spectral optical spatial matrix encoding 414 bits of cryptographic state (Ed25519 signature + Merkle root) for zero-RF air-gap transit.',
    plainEnglishExplanation: 'A tiny stamp made of shiny light. A camera reads it in a split-second to make sure you are really you, with zero Wi-Fi, zero radio waves, and zero ways for hackers to reach it.',
    guaranteeMetric: '0 kbps RF emissions • 35 µs optical scan',
  },
  {
    id: 'authoritygate',
    technicalName: 'VeklomAuthorityGate.sol',
    plainEnglishName: 'The Unbreakable Vault Door',
    icon: DoorClosed,
    technicalSpec: 'Inline EVM bytecode reference monitor enforcing fail-closed assertion (ΔC ≡ 0) directly on Base L2 smart contract balances.',
    plainEnglishExplanation: 'The bouncer at the bank door. If someone brings a fake signature or tries to take more money than allowed, the door locks tight and not a single penny moves.',
    guaranteeMetric: 'EVM bytecode revert • < 28k Gas overhead',
  },
  {
    id: 'robinhood',
    technicalName: 'Robin Hood Slashing Protocol (VeklomSlashingGate.sol)',
    plainEnglishName: 'The Bad-Guy Penalty Box',
    icon: Scale,
    technicalSpec: 'Opt-in smart-contract-enforced $1,000 USDC collateral bonding. Irrevocably distributes slashed attacker funds: 25% research, 35% restitution, 15% validators, 25% treasury.',
    plainEnglishExplanation: 'If an unknown robot comes to rob the vault, it must put down $1,000 first. When it tries to break the rules, it gets kicked out, and its $1,000 is given back to the people who got hurt.',
    guaranteeMetric: '100% legal on-chain staking • Attacker EV = -$1,000',
  },
  {
    id: 'estop',
    technicalName: 'Emergency Stop (ESTOP)',
    plainEnglishName: 'The Giant Red Panic Button',
    icon: Zap,
    technicalSpec: 'Sub-millisecond process-tree termination (<0.04 ms POSIX SIGKILL barrier) ratcheting global sequence epoch and dropping volatile frames.',
    plainEnglishExplanation: 'One tap freezes every robot across the entire system in less than the blink of an eye without losing a single dollar.',
    guaranteeMetric: '< 0.04 ms response • Zero state corruption',
  },
];

interface DualSchemaLensModalProps {
  isOpen: boolean;
  onClose: () => void;
  isPlainEnglishMode: boolean;
  onToggleLens: () => void;
}

export const DualSchemaLensModal: React.FC<DualSchemaLensModalProps> = ({
  isOpen,
  onClose,
  isPlainEnglishMode,
  onToggleLens,
}) => {
  const [selectedPrimitive, setSelectedPrimitive] = useState<DualSchemaItem>(DUAL_SCHEMA_PRIMITIVES[0]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md font-sans">
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-slate-900 border border-cyan-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <Languages className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono text-cyan-300">
                Dual-Schema Communication Lens
              </h2>
              <p className="text-xs text-slate-400">
                Translating deep-tech silicon primitives into intuitive, jargon-free executive language for leadership &amp; teams.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Global Lens Toggle Pill */}
            <button
              onClick={onToggleLens}
              className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-bold flex items-center gap-2 transition-all ${
                isPlainEnglishMode
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                  : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/60 hover:bg-cyan-500/30'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isPlainEnglishMode ? 'Lens: Plain English' : 'Lens: Silicon Forensic'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body: Master List & Detail Panel */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-800">
          
          {/* Left Column: 8 Primitives Selector */}
          <div className="md:col-span-5 p-4 space-y-2 overflow-y-auto max-h-[60vh]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2 mb-2">
              8 Core Operating Fabric Primitives
            </div>
            {DUAL_SCHEMA_PRIMITIVES.map((item) => {
              const Icon = item.icon;
              const isSelected = selectedPrimitive.id === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setSelectedPrimitive(item)}
                  className={`w-full p-3 rounded-xl text-left transition-all border flex items-start gap-3 ${
                    isSelected
                      ? 'bg-cyan-950/60 border-cyan-500 text-slate-100 shadow-md'
                      : 'bg-slate-950/40 border-slate-800/80 hover:bg-slate-800/50 text-slate-300'
                  }`}
                >
                  <div className={`p-2 rounded-lg mt-0.5 ${isSelected ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-cyan-400'}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold font-mono truncate">
                      {isPlainEnglishMode ? item.plainEnglishName : item.technicalName}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {isPlainEnglishMode ? item.technicalName : item.plainEnglishName}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Comparative Lens Deep-Dive */}
          <div className="md:col-span-7 p-6 flex flex-col justify-between bg-slate-950/30">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800">
                  Interactive Primitive Card
                </span>
                <span className="text-xs font-mono text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selectedPrimitive.guaranteeMetric}
                </span>
              </div>

              {/* Plain-English Card (Top) */}
              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/40 mb-4">
                <div className="flex items-center gap-2 text-amber-300 font-mono text-xs font-bold mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Executive Plain English (Intuitive &amp; Jargon-Free)</span>
                </div>
                <h3 className="text-base font-bold text-amber-100 mb-2">
                  "{selectedPrimitive.plainEnglishName}"
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed font-sans">
                  {selectedPrimitive.plainEnglishExplanation}
                </p>
              </div>

              {/* Silicon Forensic Technical Spec (Bottom) */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs font-bold mb-2">
                  <Cpu className="w-4 h-4" />
                  <span>Real Engineering Implementation (Silicon Proof)</span>
                </div>
                <h4 className="text-xs font-mono font-bold text-slate-200 mb-1">
                  {selectedPrimitive.technicalName}
                </h4>
                <p className="text-xs text-slate-400 font-mono leading-relaxed">
                  {selectedPrimitive.technicalSpec}
                </p>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between">
              <div className="text-[11px] text-slate-400 font-mono">
                Clicking outside returns to 3D Spatial Cockpit
              </div>
              <button
                onClick={onToggleLens}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-mono text-xs font-bold transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center gap-2"
              >
                <span>Switch App Lens to {isPlainEnglishMode ? 'Silicon Spec' : 'Plain English'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

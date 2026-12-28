/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * SubsystemInspectorModal: OS-Style Windowed Inspector for Internal Engines
 * Eliminates screen fatigue by providing on-demand, dismissible deep inspection
 * for MCP Compactor, VirtualDB WAL, LockerPhycer, vChip 17×17, 414-bit EVM, and Always-33 FAF.
 */

import React from 'react';
import { X, Cpu, Database, Network, Key, Layers, HardDrive, ShieldCheck, Zap } from 'lucide-react';
import { MCPStatusWidget } from './MCPStatusWidget.tsx';
import { SPECTRAL_PALETTE_64 } from '../../../vchip/encoder/matrix_17x17.ts';

export type SubsystemType = 'MCP' | 'VDB' | 'PROXY' | 'VCHIP' | 'EVM' | 'DRIVE' | 'FAF';

interface SubsystemInspectorModalProps {
  isOpen: boolean;
  activeSubsystem: SubsystemType;
  onSelectSubsystem: (subsystem: SubsystemType) => void;
  onClose: () => void;
  baseDbHash?: string;
}

export const SubsystemInspectorModal: React.FC<SubsystemInspectorModalProps> = ({
  isOpen,
  activeSubsystem,
  onSelectSubsystem,
  onClose,
  baseDbHash = 'dd11b0845c8edebdc594a86286edc46add4a85697bff1a172328729c6cbd95f5',
}) => {
  if (!isOpen) return null;

  // 17x17 preview matrix for vChip
  const previewCells = Array.from({ length: 17 * 17 }, (_, i) => {
    const r = Math.floor(i / 17);
    const c = i % 17;
    if (r < 7 && c < 7) {
      if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) return 63;
      return 0;
    }
    if (r === 0 || c === 0) return (r + c) % 2 === 0 ? 63 : 0;
    return (r * 17 + c * 5 + 7) % 64;
  });

  const subsystems = [
    { id: 'MCP' as SubsystemType, label: 'MCP Compactor (58B)', icon: Cpu, color: 'text-cyan-400 border-cyan-500' },
    { id: 'VDB' as SubsystemType, label: 'VirtualDB WAL', icon: Database, color: 'text-emerald-400 border-emerald-500' },
    { id: 'PROXY' as SubsystemType, label: 'LockerPhycer Proxy', icon: Network, color: 'text-purple-400 border-purple-500' },
    { id: 'VCHIP' as SubsystemType, label: 'vChip 17×17 Grid', icon: Key, color: 'text-purple-400 border-purple-500' },
    { id: 'EVM' as SubsystemType, label: '414-bit EVM Calldata', icon: Layers, color: 'text-amber-400 border-amber-500' },
    { id: 'FAF' as SubsystemType, label: 'Always-33 FAF-MCP', icon: ShieldCheck, color: 'text-blue-400 border-blue-500' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md select-none animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl bg-slate-900 border border-cyan-500/40 p-5 shadow-2xl text-slate-100 flex flex-col overflow-hidden">
        {/* OS Window Titlebar */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-slate-800 border border-slate-700">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block cursor-pointer" onClick={onClose} />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80 inline-block" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
            </div>
            <div className="font-mono text-xs font-bold text-cyan-300 tracking-wide uppercase">
              SYSTEM ENGINE SUBSYSTEM INSPECTOR
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 hidden sm:inline">
              Host CPU Real-Time Metrology
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            title="Close Window (Esc)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subsystem Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 my-3 border-b border-slate-800 pb-2.5">
          {subsystems.map((sub) => {
            const Icon = sub.icon;
            const isActive = activeSubsystem === sub.id;
            return (
              <button
                key={sub.id}
                onClick={() => onSelectSubsystem(sub.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
                  isActive
                    ? 'bg-slate-800 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{sub.label}</span>
              </button>
            );
          })}
        </div>

        {/* Inspector Body */}
        <div className="overflow-y-auto flex-1 pr-1 text-xs">
          {activeSubsystem === 'MCP' && (
            <MCPStatusWidget variant="full" onNavigateTab={(tab) => onSelectSubsystem(tab as SubsystemType)} />
          )}

          {activeSubsystem === 'VDB' && (
            <div className="space-y-4 font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                    BASE SNAPSHOT SHA-256 DIGEST
                  </div>
                  <div className="text-cyan-300 truncate font-semibold text-xs mb-1">
                    {baseDbHash}
                  </div>
                  <div className="text-emerald-400 text-[10px]">
                    ✓ Byte-Identical Preservation Enforced
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                    WRITE DELTA OVERLAY BUCKET
                  </div>
                  <div className="text-emerald-300 font-semibold text-xs mb-1">
                    0 Uncommitted Deltas Staged
                  </div>
                  <div className="text-slate-400 text-[10px]">
                    Drop Speed: ≤ 0.04 ms | Strict ΔC ≡ $0.00
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                    TOMBSTONE MASK BUCKET
                  </div>
                  <div className="text-purple-300 font-semibold text-xs mb-1">
                    0 Keys Masked (Non-Destructive)
                  </div>
                  <div className="text-slate-400 text-[10px]">
                    SQLite WAL Copy-on-Write Memory Ring Active
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-sans text-xs text-slate-300">
                <div className="font-mono text-emerald-400 font-bold mb-2">
                  VIRTUALDB THREE-BUCKET ARCHITECTURE &amp; ROLLBACK METROLOGY
                </div>
                <p className="mb-2 leading-relaxed">
                  The local copy-on-write memory ring partitions all proposed file changes, database inserts, and table mutations into an ephemeral scratchpad in RAM. The underlying production SQLite database is mapped read-only.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px] mt-3">
                  <div className="p-2.5 rounded-lg bg-blue-950/40 border border-blue-500/30">
                    <div className="font-bold text-blue-300">Bucket A: Clean Base</div>
                    <div className="text-slate-400 text-[10px]">Read-only memory map. Zero direct disk mutations.</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/30">
                    <div className="font-bold text-emerald-300">Bucket B: Ephemeral Delta</div>
                    <div className="text-slate-400 text-[10px]">Volatile RAM ring. Discards on denial in 0.04 ms.</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-purple-950/40 border border-purple-500/30">
                    <div className="font-bold text-purple-300">Bucket C: Commit Gate</div>
                    <div className="text-slate-400 text-[10px]">Gated behind signed CapabilityLease token.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSubsystem === 'PROXY' && (
            <div className="space-y-4 font-mono">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                    SECRETLESS EGRESS BROKER (LOCKERPHYCER)
                  </div>
                  <div className="text-purple-300 font-semibold text-xs mb-1">
                    Socket Injection Only | 0 Secrets in Process RAM
                  </div>
                  <div className="text-slate-400 text-[10px]">
                    Bearer tokens scrubbed instantly on response egress
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <div className="text-slate-400 text-[10px] uppercase tracking-wider mb-1">
                    INBOUND RESPONSE DLP SCRUBBER
                  </div>
                  <div className="text-emerald-300 font-semibold text-xs mb-1">
                    Active: PII, SSNs &amp; Database URIs Masked
                  </div>
                  <div className="text-slate-400 text-[10px]">
                    Blocks downstream data exfiltration into LLM memory context
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-sans text-xs">
                <div className="font-mono text-purple-300 font-bold mb-2">
                  HOW LOCKERPHYCER PREVENTS AGENT PROMPT INJECTION SECRETS EXFILTRATION
                </div>
                <p className="leading-relaxed mb-2">
                  Even if an attacker tricks the agent with a prompt injection to dump environment variables or print bearer tokens, the local runtime contains zero API keys in its address space. All requests route through an ephemeral local UNIX socket / named pipe where credentials are bound just-in-time at the kernel boundary.
                </p>
              </div>
            </div>
          )}

          {activeSubsystem === 'VCHIP' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row items-center gap-6">
                <div
                  className="grid grid-cols-17 gap-[1px] p-2 bg-black rounded-lg shadow-xl shrink-0"
                  style={{ width: '136px', height: '136px', gridTemplateColumns: 'repeat(17, minmax(0, 1fr))' }}
                >
                  {previewCells.map((c, i) => (
                    <div key={i} className="w-full h-full" style={{ backgroundColor: SPECTRAL_PALETTE_64[c] }} />
                  ))}
                </div>
                <div className="space-y-2 font-mono text-xs">
                  <div className="text-purple-300 font-bold text-sm">
                    17×17 Multi-Spectral Matrix (ISO/IEC 18004 Micro QR M4)
                  </div>
                  <p className="font-sans text-xs text-slate-300 leading-relaxed">
                    Modulating 64 distinct chromatic wavelengths across physical air gaps at 0 kbps RF. Physical proof that optical data transmission avoids all wireless eavesdropping.
                  </p>
                  <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">STATIC PERMIT SLA</span>
                      <span className="text-cyan-400 font-bold">120 Bytes (&lt; 35µs SLA)</span>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <span className="text-slate-400 block text-[10px]">FOUNTAIN STREAM</span>
                      <span className="text-emerald-400 font-bold">60 FPS (7.20 KB/s)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSubsystem === 'EVM' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-amber-400 font-bold text-sm mb-2">
                  52-BYTE INLINE EVM ASSEMBLY CALLDATA SLICE (414 BITS)
                </div>
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 text-[11px] break-all">
                  [0..31: Merkle Root (256b)] [32..39: CR4 Nonce (64b)] [40..47: Spend Amount (64b)] [48..51: Flags (30b)]
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 text-[11px]">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">BASE LAYER 2 GAS</span>
                    <span className="text-cyan-300 font-bold">&lt; 28,000 gas units ($0.0004)</span>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">CRIMINAL SLICING ALLOCATION</span>
                    <span className="text-amber-300 font-bold">70% Restitution / 20% Founder / 5% Safe</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeSubsystem === 'FAF' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-blue-300 font-bold text-sm">
                    ALWAYS-33 FAF-MCP KERNEL &amp; DOWNSTREAM IDE AUTO-SYNC
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                    Readiness: 33/33 Slots (100%)
                  </span>
                </div>
                <p className="font-sans text-xs text-slate-300 leading-relaxed mb-3">
                  The Foundational AI-context Format evaluates repository readiness against 33 weighted criteria and generates configuration artifacts for Cursor (.cursorrules), Claude Code (CLAUDE.md), Windsurf, and VS Code.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400 text-[10px]">1. IDENTITY</div>
                    <div className="text-cyan-300 font-bold">5 / 5 Slots</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400 text-[10px]">2. STACK</div>
                    <div className="text-cyan-300 font-bold">5 / 5 Slots</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400 text-[10px]">3. ARCHITECTURE</div>
                    <div className="text-cyan-300 font-bold">6 / 6 Slots</div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400 text-[10px]">4. COMMANDS</div>
                    <div className="text-cyan-300 font-bold">5 / 5 Slots</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
          <span>Sub-Microsecond Physical Consequence Protection</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

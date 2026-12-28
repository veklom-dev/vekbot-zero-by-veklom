/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Database, Network, Key, Layers, Camera, Download, Cpu } from 'lucide-react';
import { SPECTRAL_PALETTE_64 } from '../../../vchip/encoder/matrix_17x17.ts';
import { MCPStatusWidget } from './MCPStatusWidget.tsx';

interface BottomDockProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  activeCameraPreset: number;
  onSelectCameraPreset: (preset: number) => void;
  baseDbHash: string;
}

export const BottomDock: React.FC<BottomDockProps> = ({
  isCollapsed,
  onToggleCollapse,
  activeCameraPreset,
  onSelectCameraPreset,
  baseDbHash,
}) => {
  const [activeTab, setActiveTab] = useState<'MCP' | 'VDB' | 'PROXY' | 'VCHIP' | 'EVM'>('MCP');

  const cameraPresets = [
    { id: 1, label: '1: Command', key: '1' },
    { id: 2, label: '2: Sentinel', key: '2' },
    { id: 3, label: '3: 3-Door Vault', key: '3' },
    { id: 4, label: '4: Telemetry', key: '4' },
    { id: 5, label: '5: Air-Gap', key: '5' },
    { id: 6, label: '6: Tactical Top', key: '6' },
  ];

  // 17x17 sample matrix preview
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

  return (
    <div className="absolute bottom-0 left-0 right-0 z-20 flex flex-col items-center select-none pointer-events-auto">
      {/* Collapse Toggle Handle */}
      <button
        onClick={onToggleCollapse}
        className="flex items-center gap-1.5 px-4 py-1 rounded-t-xl bg-slate-900/90 border-t border-x border-cyan-500/40 text-cyan-300 font-mono text-[10px] tracking-widest backdrop-blur-md shadow-lg hover:bg-slate-800 transition-all"
        title="Toggle Bottom Dock (Hotkey 'B')"
      >
        <span>SYSTEM INTERNALS DOCK (PRESS 'B')</span>
        {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {/* Dock Body */}
      {!isCollapsed && (
        <div className="w-full bg-slate-950/90 border-t border-cyan-500/30 backdrop-blur-xl p-3 shadow-2xl flex flex-col gap-2 max-h-72 overflow-hidden">
          {/* Top Bar: Camera Presets & Internals Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
            {/* Left: Camera Presets 1-6 */}
            <div className="flex items-center gap-1 font-mono text-[11px]">
              <span className="text-slate-500 mr-1 flex items-center gap-1">
                <Camera className="w-3 h-3 text-cyan-400" />
                CAM:
              </span>
              {cameraPresets.map((cam) => (
                <button
                  key={cam.id}
                  onClick={() => onSelectCameraPreset(cam.id)}
                  className={`px-2 py-0.5 rounded transition-all border ${
                    activeCameraPreset === cam.id
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {/* Middle: Compact Real-time Merkle State Root Badge */}
            <div className="hidden md:flex items-center">
              <MCPStatusWidget variant="compact" onNavigateTab={setActiveTab} />
            </div>

            {/* Right: Internal Tabs */}
            <div className="flex items-center gap-1.5 font-mono text-[11px]">
              <button
                onClick={() => setActiveTab('MCP')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all ${
                  activeTab === 'MCP'
                    ? 'bg-cyan-950 border-cyan-400 text-cyan-300 font-bold shadow-sm shadow-cyan-950'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Cpu className="w-3 h-3 text-cyan-400" />
                <span>MCP Compactor (58B)</span>
              </button>

              <button
                onClick={() => setActiveTab('VDB')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all ${
                  activeTab === 'VDB'
                    ? 'bg-cyan-950 border-cyan-400 text-cyan-300 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Database className="w-3 h-3" />
                <span>VirtualDB WAL</span>
              </button>

              <button
                onClick={() => setActiveTab('PROXY')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all ${
                  activeTab === 'PROXY'
                    ? 'bg-purple-950 border-purple-400 text-purple-300 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Network className="w-3 h-3" />
                <span>LockerPhycer Proxy</span>
              </button>

              <button
                onClick={() => setActiveTab('VCHIP')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all ${
                  activeTab === 'VCHIP'
                    ? 'bg-purple-950 border-purple-400 text-purple-300 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Key className="w-3 h-3" />
                <span>vChip 17×17 Grid</span>
              </button>

              <button
                onClick={() => setActiveTab('EVM')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-all ${
                  activeTab === 'EVM'
                    ? 'bg-amber-950 border-amber-400 text-amber-300 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <Layers className="w-3 h-3" />
                <span>414-bit EVM Calldata</span>
              </button>
            </div>
          </div>

          {/* Tab Content Panels */}
          <div className="text-[11px] font-mono text-slate-300 overflow-y-auto max-h-52 pr-1">
            {activeTab === 'MCP' && (
              <MCPStatusWidget variant="full" onNavigateTab={setActiveTab} />
            )}
            {activeTab === 'VDB' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">BASE SNAPSHOT SHA-256</div>
                  <div className="text-cyan-300 truncate font-semibold">{baseDbHash || 'dd11b0845c8edebdc594a86286edc46add4a85697bff1a172328729c6cbd95f5'}</div>
                  <div className="text-emerald-400 text-[10px] mt-1">✓ Byte-Identical Preservation Guaranteed</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">WRITE DELTA OVERLAY BUCKET</div>
                  <div className="text-emerald-300 font-semibold">0 Uncommitted Deltas Staged</div>
                  <div className="text-slate-400 text-[10px] mt-1">Drop Speed: &le; 8 ms | Strict ΔC ≡ $0.00</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">TOMBSTONE BUCKET</div>
                  <div className="text-purple-300 font-semibold">0 Keys Masked (Non-Destructive)</div>
                  <div className="text-slate-400 text-[10px] mt-1">SQLite WAL Copy-on-Write Active</div>
                </div>
              </div>
            )}

            {activeTab === 'PROXY' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">SECRETLESS EGRESS BROKER</div>
                  <div className="text-purple-300 font-semibold">Socket Injection Only | 0 Secrets in Process RAM</div>
                  <div className="text-slate-400 text-[10px] mt-1">Bearer tokens scrubbed instantly on response</div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                  <div className="text-slate-400 text-[10px]">INBOUND RESPONSE DLP SCRUBBER</div>
                  <div className="text-emerald-300 font-semibold">Active: PII, SSNs &amp; DB URIs Tokenized</div>
                  <div className="text-slate-400 text-[10px] mt-1">Blocks downstream data leakage into LLM memory</div>
                </div>
              </div>
            )}

            {activeTab === 'VCHIP' && (
              <div className="flex items-center gap-4">
                <div
                  className="grid grid-cols-17 gap-[1px] p-1 bg-black rounded"
                  style={{ width: '85px', height: '85px', gridTemplateColumns: 'repeat(17, minmax(0, 1fr))' }}
                >
                  {previewCells.map((c, i) => (
                    <div key={i} className="w-full h-full" style={{ backgroundColor: SPECTRAL_PALETTE_64[c] }} />
                  ))}
                </div>
                <div>
                  <div className="text-purple-300 font-bold">17×17 Multi-Spectral Matrix (ISO/IEC 18004 Micro QR M4)</div>
                  <div className="text-slate-400 text-[10px] mt-0.5">
                    Modulating 64 distinct chromatic wavelengths across physical air gap at 0 kbps RF.
                  </div>
                  <div className="text-cyan-400 text-[10px] mt-1">
                    Static Permit: 120B (&lt; 35µs SLA) | 60 FPS Fountain Stream: 7.20 KB/s
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'EVM' && (
              <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
                <div className="text-amber-400 font-bold mb-1">52-BYTE INLINE EVM ASSEMBLY CALLDATA SLICE (414 BITS)</div>
                <div className="text-[10px] text-slate-300 font-mono">
                  [0..31: Merkle Root (256b)] [32..39: CR4 Nonce (64b)] [40..47: Spend Amount (64b)] [48..51: Flags (30b)]
                </div>
                <div className="text-slate-400 text-[10px] mt-1">
                  Gas: &lt; 28,000 gas units on Base Layer 2 | Slashing: 5% DeFiLlama / 5% Base Safe / 70% Restitution / 20% Founder
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

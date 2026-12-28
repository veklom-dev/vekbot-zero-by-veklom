/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Layers, X, Cpu, Radio, BarChart3, Terminal, Sparkles, BookOpen, Monitor, FileCheck2 } from 'lucide-react';
import { PilotScorecardDisplay } from './PilotScorecardDisplay.tsx';

interface ArchitectureModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ArchitectureModal: React.FC<ArchitectureModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'SPATIAL' | 'TAURI' | 'FAF' | 'ZEROCLICK' | 'SYSTEM' | 'PHYSICS' | 'MARKET' | 'SCORECARD'>('SPATIAL');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md select-none animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[90vh] rounded-2xl bg-slate-900 border border-cyan-500/40 p-6 shadow-2xl text-slate-100 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-400">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-mono tracking-wide text-cyan-300">
                SYSTEM BLUEPRINTS, TAURI DESKTOP &amp; ALWAYS-33 FAF ENGINE
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Master engineering specifications, 60 FPS optical physics, and zero-click enterprise deployment
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex flex-wrap gap-1.5 my-3 border-b border-slate-800 pb-2.5">
          <button
            onClick={() => setActiveTab('SPATIAL')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'SPATIAL'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.25)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>1. Spatial Cockpit &amp; Companion</span>
          </button>

          <button
            onClick={() => setActiveTab('TAURI')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'TAURI'
                ? 'bg-purple-500/20 border-purple-400 text-purple-300 shadow-[0_0_12px_rgba(168,85,247,0.25)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>2. Tauri Desktop &amp; CLI</span>
          </button>

          <button
            onClick={() => setActiveTab('FAF')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'FAF'
                ? 'bg-blue-500/20 border-blue-400 text-blue-300 shadow-[0_0_12px_rgba(59,130,246,0.25)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>3. Always-33 FAF Schema</span>
          </button>

          <button
            onClick={() => setActiveTab('ZEROCLICK')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'ZEROCLICK'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>4. Zero-Click Setup &amp; Buyer ROI</span>
          </button>

          <button
            onClick={() => setActiveTab('SYSTEM')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'SYSTEM'
                ? 'bg-slate-800 border-cyan-400 text-cyan-300'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>5. Consequence Fabric Core</span>
          </button>

          <button
            onClick={() => setActiveTab('PHYSICS')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'PHYSICS'
                ? 'bg-purple-950 border-purple-400 text-purple-300'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>6. Optical Air-Gap Physics</span>
          </button>

          <button
            onClick={() => setActiveTab('MARKET')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'MARKET'
                ? 'bg-amber-950 border-amber-400 text-amber-300'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>7. Sector Valuations</span>
          </button>

          <button
            onClick={() => setActiveTab('SCORECARD')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono text-xs font-bold transition-all border ${
              activeTab === 'SCORECARD'
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>8. 6-Week Pilot Scorecard</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="overflow-y-auto flex-1 pr-1 text-xs">
          {activeTab === 'SPATIAL' && (
            <div className="space-y-4 font-sans text-slate-300">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-mono text-cyan-300 font-bold text-sm mb-2">
                  SPATIAL COCKPIT: AIR-GAPPED OFFLINE COMPANION BLUEPRINT
                </div>
                <p className="leading-relaxed mb-3">
                  Rather than presenting an intimidating developer console or a screen cluttered with debug panels and sliders, the user experience is intentionally serene and cinematic. The primary viewport is completely uncluttered, highlighting the real-time 3D spatial cockpit with live projected data terminals on the 3D glass doors.
                </p>

                {/* Hardware Budget Table */}
                <div className="overflow-x-auto my-3 font-mono text-[11px]">
                  <table className="w-full text-left border border-slate-800">
                    <thead className="bg-slate-900 text-slate-400">
                      <tr>
                        <th className="p-2 border-b border-slate-800">Functional Layer</th>
                        <th className="p-2 border-b border-slate-800">Hardware Target</th>
                        <th className="p-2 border-b border-slate-800">RAM Footprint</th>
                        <th className="p-2 border-b border-slate-800">Operational Latency</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      <tr>
                        <td className="p-2 font-semibold text-cyan-300">Volumetric 3D Cockpit</td>
                        <td className="p-2">Integrated Iris Xe / GPU</td>
                        <td className="p-2">~350 MB VRAM</td>
                        <td className="p-2 text-emerald-400">60 FPS (16.6 ms frame budget)</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold text-cyan-300">Cognitive Brain (Ollama)</td>
                        <td className="p-2">CPU (Llama-3.2-3B Q4)</td>
                        <td className="p-2">~2.0 GB RAM</td>
                        <td className="p-2">28 - 35 tokens / second</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold text-cyan-300">Fast-Path Regex Scrubber</td>
                        <td className="p-2">CPU (Shared Thread)</td>
                        <td className="p-2">&lt; 5 MB RAM</td>
                        <td className="p-2 text-emerald-400">&lt; 3.0 ms per evaluation</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold text-cyan-300">MCP Context Compactor</td>
                        <td className="p-2">tANS + Merkle DAG</td>
                        <td className="p-2">~20 MB RAM</td>
                        <td className="p-2 text-emerald-400">9.9 µs SLA (Sub-35µs)</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-semibold text-cyan-300">VirtualDB Memory Ring</td>
                        <td className="p-2">CoW SQLite WAL Mirror</td>
                        <td className="p-2">~30 MB RAM</td>
                        <td className="p-2 text-emerald-400">0.04 ms discard / rollback</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'TAURI' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-bold text-purple-300 text-sm mb-2">
                  TAURI 2.0 DESKTOP INSTALL GUIDE &amp; LOCAL-FIRST CLI
                </div>
                <p className="font-sans text-xs text-slate-300 leading-relaxed mb-3">
                  The spatial cockpit compiles to a lightweight ~15MB native desktop application using Tauri 2.0 with a Rust core, delivering native 60–120 FPS WebGL rendering without browser tabs, cloud latency, or hosting fees.
                </p>

                <div className="p-3 rounded-lg bg-black border border-slate-800 text-slate-300 mb-3 text-[11px]">
                  <div className="text-slate-500 mb-1"># Build &amp; Compile Native Production Desktop Installer</div>
                  <div className="text-emerald-400">bunx tauri build</div>
                  <div className="text-slate-500 mt-2 mb-1"># Run Live in Dev Mode with Hot Reloading</div>
                  <div className="text-cyan-400">bunx tauri dev</div>
                </div>

                <div className="font-bold text-slate-200 mb-2">
                  The 6-Stage Physical Execution Brake (veklom run):
                </div>
                <div className="space-y-1.5 text-[11px] font-mono">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-cyan-400 font-bold">01 Need:</span> Agent declares intent without ambient rights.
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-blue-400 font-bold">02 CAPPO:</span> Consequence evaluation [M(s) ⊆ A_permitted, spend budget].
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-purple-400 font-bold">03 LockerPhycer:</span> Secretless proxy: agent RAM never sees API keys.
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-emerald-400 font-bold">04 VirtualDB:</span> Writes trapped in SQLite WAL RAM mirror (≤ 0.04 ms rollback).
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-amber-400 font-bold">05 Transport:</span> Egress socket opened; API credentials injected at wire only.
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <span className="text-slate-300 font-bold">06 GnomLedger:</span> Tamper-evident RFC 8785 dual-state receipt recorded.
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'FAF' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-blue-300 text-sm">
                    THE ALWAYS-33 FAF SCHEMA &amp; DOWNSTREAM IDE AUTO-SYNC
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[10px] font-bold">
                    Score: 33/33 Slots (100% Grade A+)
                  </span>
                </div>
                <p className="font-sans text-xs text-slate-300 leading-relaxed mb-3">
                  Rather than maintaining separate instruction files across Cursor, Claude Code, and Windsurf, the repository maintains a single master manifest: <code>project.faf</code>.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] mb-3">
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">1. IDENTITY (5 Slots)</div>
                    <div className="text-slate-400 text-[10px]">Name, title, semver, license, owner.</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">2. STACK (5 Slots)</div>
                    <div className="text-slate-400 text-[10px]">TypeScript 5.8+, Rust 1.85+, React 19, Ollama.</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">3. ARCHITECTURE (6 Slots)</div>
                    <div className="text-slate-400 text-[10px]">Proof-and-Seal, CAPPO, GnomLedger, VirtualDB.</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">4. COMMANDS (5 Slots)</div>
                    <div className="text-slate-400 text-[10px]">dev, build, lint, test, sync.</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">5. GUIDELINES (4 Slots)</div>
                    <div className="text-slate-400 text-[10px]">Anti-mock invariant, local hardware first.</div>
                  </div>
                  <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                    <div className="text-cyan-300 font-bold">6. CONTEXT PRUNING (3 Slots)</div>
                    <div className="text-slate-400 text-[10px]">&lt; 4,096 tokens, 6 domain buckets.</div>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-black border border-slate-800 text-emerald-300 font-mono text-xs">
                  bunx faf-mcp sync # Auto-generates .cursorrules, CLAUDE.md, and mcp_config.json
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ZEROCLICK' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-bold text-emerald-400 text-sm mb-2">
                  THE ZERO-CLICK INSTALLABLE: REPO SETUP &amp; BUYER OPERATIONAL PLAYBOOK
                </div>
                <div className="p-3 rounded-lg bg-black border border-slate-800 text-emerald-300 font-mono text-xs mb-3">
                  npx @veklom/gateway init
                </div>
                <div className="overflow-x-auto my-2">
                  <table className="w-full text-left border border-slate-800 text-[11px]">
                    <thead className="bg-slate-900 text-slate-400 text-[10px]">
                      <tr>
                        <th className="p-2 border-b border-slate-800">Metric / Parameter</th>
                        <th className="p-2 border-b border-slate-800">Conventional Agent</th>
                        <th className="p-2 border-b border-slate-800">Veklom Governed</th>
                        <th className="p-2 border-b border-slate-800">Savings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300">
                      <tr>
                        <td className="p-2">Input Context / Turn</td>
                        <td className="p-2 text-rose-300">~173,000 tokens</td>
                        <td className="p-2 text-emerald-300">515 tokens</td>
                        <td className="p-2 text-emerald-400 font-bold">&gt; 99.7% reduction</td>
                      </tr>
                      <tr>
                        <td className="p-2">Cost / 200-Turn Session</td>
                        <td className="p-2 text-rose-300">$103.80</td>
                        <td className="p-2 text-emerald-300">$0.30</td>
                        <td className="p-2 text-emerald-400 font-bold">$103.50 saved</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold">Monthly (10-Dev Team)</td>
                        <td className="p-2 text-rose-300 font-bold">$20,760.00 / mo</td>
                        <td className="p-2 text-emerald-300 font-bold">$60.00 / mo</td>
                        <td className="p-2 text-cyan-300 font-bold">$20,700.00 saved</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'SYSTEM' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-mono text-cyan-400 font-bold mb-2">
                  ZERO-TRUST LOCAL OPERATING FABRIC (TOPOLOGY WIRING DIAGRAM)
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-[11px] my-3">
                  <div className="p-3 rounded-xl bg-blue-950/40 border border-blue-500/40">
                    <div className="font-bold text-blue-300 mb-1">Untrusted Agent Sandbox</div>
                    <div className="text-[10px] text-slate-400">Contained strictly in LockerPhycer Cell. Zero ambient OS privileges or plaintext secrets in RAM.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-cyan-950/50 border border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]">
                    <div className="font-bold text-cyan-300 mb-1">CAPPO Consequence Authority</div>
                    <div className="text-[10px] text-slate-300">Reference monitor in execution path. Evaluates leases, monotonic epochs, and spend caps.</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40">
                    <div className="font-bold text-emerald-300 mb-1">VirtualDB Delta Store</div>
                    <div className="text-[10px] text-slate-400">Base Snapshot + Ephemeral Delta. Discarding delta yields Strict ΔC ≡ $0.00 in 0.04ms.</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'PHYSICS' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-mono text-purple-300 font-bold mb-1">
                  OPTICAL AIR-GAP TRANSFER DURATION AT 60 FPS (7.20 KB/s SUSTAINED)
                </div>
                <div className="space-y-3 font-mono text-xs mt-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span>Mode A: Static 120-Byte Permit (CapabilityLease)</span>
                      <span className="text-cyan-400 font-bold">&lt; 0.035 ms (Near-Instant)</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-4 overflow-hidden border border-slate-800">
                      <div className="bg-cyan-400 h-full rounded-full" style={{ width: '2%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span>P2-HOST Evidence Bundle (15,251 Bytes)</span>
                      <span className="text-cyan-400 font-bold">2.118 Seconds</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-4 overflow-hidden border border-slate-800">
                      <div className="bg-cyan-500 h-full rounded-full" style={{ width: '84%' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'MARKET' && (
            <div className="space-y-4 font-mono text-xs">
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="font-bold text-emerald-400 text-sm mb-2">
                  AUTONOMOUS RUNTIME &amp; SANDBOX SECTOR VALUATIONS
                </div>
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-bold">Modal Sandboxes (Cloud Containers)</span>
                      <span className="text-cyan-400 font-bold">$4.65 Billion Valuation</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800">
                      <div className="bg-cyan-400 h-full rounded-full" style={{ width: '100%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="font-bold">Daytona (Managed Agent Cloud)</span>
                      <span className="text-blue-400 font-bold">$1.00 Billion Valuation</span>
                    </div>
                    <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800">
                      <div className="bg-blue-500 h-full rounded-full" style={{ width: '22%' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'SCORECARD' && (
            <div className="py-2">
              <PilotScorecardDisplay />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-semibold transition-all">
            Close Blueprint Viewer
          </button>
        </div>
      </div>
    </div>
  );
};

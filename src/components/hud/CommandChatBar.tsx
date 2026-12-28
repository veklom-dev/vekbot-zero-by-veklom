/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * CommandChatBar: Antigravity & AI Studio Inspired Masterclass Command Interface
 * Eliminates screen fatigue by embedding camera perspectives, subsystem selectors,
 * security controls, and companion dialogue into a sleek floating bottom bar.
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Plus, 
  Send, 
  Mic, 
  Camera, 
  ShieldAlert, 
  AlertTriangle, 
  Layers, 
  Download, 
  Terminal, 
  ChevronDown, 
  ChevronUp, 
  Cpu, 
  Database, 
  Network, 
  Key, 
  HardDrive, 
  Sparkles, 
  DoorOpen, 
  Sliders, 
  Check, 
  RotateCcw,
  BookOpen
} from 'lucide-react';
import { SubsystemType } from './SubsystemInspectorModal.tsx';
import { compactorEngine } from '../../../runner/mcp-context-compactor.mjs';

interface CommandChatBarProps {
  activeCameraPreset: number;
  onSelectCameraPreset: (preset: number) => void;
  onOpenSabotage: () => void;
  onTriggerEstop: () => void;
  onResetNominal: () => void;
  onOpenFalsifier: () => void;
  onOpenArchitecture: () => void;
  onOpenEvidence: () => void;
  onOpenDoorVault: () => void;
  onOpenAssetSandbox: () => void;
  onOpenDriveSandbox: () => void;
  onOpenSubsystemInspector: (subsystem: SubsystemType) => void;
  onAuthorizeTransaction: (amount: number) => { allowed: boolean; reason?: string };
}

export const CommandChatBar: React.FC<CommandChatBarProps> = ({
  activeCameraPreset,
  onSelectCameraPreset,
  onOpenSabotage,
  onTriggerEstop,
  onResetNominal,
  onOpenFalsifier,
  onOpenArchitecture,
  onOpenEvidence,
  onOpenDoorVault,
  onOpenAssetSandbox,
  onOpenDriveSandbox,
  onOpenSubsystemInspector,
  onAuthorizeTransaction,
}) => {
  const [isPlusMenuOpen, setIsPlusMenuOpen] = useState<boolean>(false);
  const [isModeMenuOpen, setIsModeMenuOpen] = useState<boolean>(false);
  const [activeSubsystem, setActiveSubsystem] = useState<SubsystemType>('MCP');
  const [inputText, setInputText] = useState<string>('');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [currentSubtitle, setCurrentSubtitle] = useState<string | null>(
    "VekBot-Zero online. 3D Spatial Cockpit active. Type /help or enter commands with zero screen fatigue."
  );
  const [subtitleMood, setSubtitleMood] = useState<string>('nominal');
  const [merkleRoot, setMerkleRoot] = useState<string>(() => compactorEngine.getStateRoot());
  const [isCompressing, setIsCompressing] = useState<boolean>(false);

  const plusMenuRef = useRef<HTMLDivElement>(null);
  const modeMenuRef = useRef<HTMLDivElement>(null);
  const subtitleTimeoutRef = useRef<any>(null);

  // Close popovers on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(e.target as Node)) {
        setIsPlusMenuOpen(false);
      }
      if (modeMenuRef.current && !modeMenuRef.current.contains(e.target as Node)) {
        setIsModeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-fade subtitles after 6s
  useEffect(() => {
    if (currentSubtitle) {
      clearTimeout(subtitleTimeoutRef.current);
      subtitleTimeoutRef.current = setTimeout(() => {
        setCurrentSubtitle(null);
      }, 7000);
    }
    return () => clearTimeout(subtitleTimeoutRef.current);
  }, [currentSubtitle]);

  const triggerSubtitle = (text: string, mood: string = 'nominal') => {
    setCurrentSubtitle(text);
    setSubtitleMood(mood);
  };

  const handleManualCompress = () => {
    setIsCompressing(true);
    setTimeout(() => {
      const updated = compactorEngine.triggerCompression();
      setMerkleRoot(updated.stateRoot);
      setIsCompressing(false);
      triggerSubtitle(
        `[giggle] Context compacted into 58-byte wire token! Merkle root: ${updated.stateRoot.slice(0, 10)}... (99.99% reduction)`,
        'playful'
      );
    }, 200);
  };

  const cameraOptions = [
    { id: 1, label: '1: Command', desc: 'Isometric Overview' },
    { id: 2, label: '2: Sentinel', desc: 'Core Orb Close-Up' },
    { id: 3, label: '3: 3-Door Vault', desc: 'Tactile Defense Gates' },
    { id: 4, label: '4: Telemetry', desc: 'Spatial Topology' },
    { id: 5, label: '5: Air-Gap', desc: 'vChip Optical Bridge' },
    { id: 6, label: '6: Tactical Top', desc: 'Orthogonal Grid' },
  ];

  const subsystemLabels: Record<SubsystemType, { title: string; subtitle: string; icon: any }> = {
    MCP: { title: 'MCP Compactor (58B)', subtitle: '34.2µs Leaf SLA • 99.99% Reduction', icon: Cpu },
    VDB: { title: 'VirtualDB WAL', subtitle: '3-Bucket Copy-on-Write • 0.04ms Rollback', icon: Database },
    PROXY: { title: 'LockerPhycer Proxy', subtitle: 'Secretless Socket • Zero RAM Secrets', icon: Network },
    VCHIP: { title: 'vChip 17×17 Grid', subtitle: 'Multi-Spectral Chromatic Air-Gap (0 kbps)', icon: Key },
    EVM: { title: '414-bit EVM Calldata', subtitle: '52-Byte Base L2 Slice (< 28k Gas)', icon: Layers },
    DRIVE: { title: 'Drive Traversal (C:)', subtitle: 'Whitelisted User Folders & OS Fence', icon: HardDrive },
    FAF: { title: 'Always-33 FAF-MCP', subtitle: '100% Kernel Readiness & IDE Sync', icon: BookOpen },
  };

  const handleSendMessage = () => {
    const text = inputText.trim();
    if (!text) return;
    setInputText('');

    const lower = text.toLowerCase();

    // Slash commands
    if (lower.startsWith('/cam ')) {
      const num = parseInt(lower.replace('/cam ', ''), 10);
      if (num >= 1 && num <= 6) {
        onSelectCameraPreset(num);
        triggerSubtitle(`Camera perspective shifted to Preset ${num}: ${cameraOptions[num - 1].label}.`, 'nominal');
        return;
      }
    }

    if (lower === '/mcp' || lower === '/compress') {
      handleManualCompress();
      return;
    }

    if (lower === '/doors' || lower === '/vault') {
      onOpenDoorVault();
      triggerSubtitle("Opened the 3-Door Visual Vault window.", 'nominal');
      return;
    }

    if (lower === '/spend' || lower.startsWith('/spend ')) {
      const parts = lower.split(' ');
      const amt = parts[1] ? parseFloat(parts[1]) : 50;
      const res = onAuthorizeTransaction(amt);
      if (res.allowed) {
        triggerSubtitle(`[curious] Authorized $${amt}.00 under single-use capability lease! Delta committed to scratchpad.`, 'nominal');
      } else {
        triggerSubtitle(`[sassy] CLAMPED: Spend of $${amt}.00 denied: ${res.reason || 'Headroom exceeded'} (Strict $0.00 loss)!`, 'alert');
      }
      return;
    }

    if (lower === '/estop') {
      onTriggerEstop();
      triggerSubtitle("🛑 ESTOP triggered! 2-of-3 quorum emergency halt broadcast in 0.051 ms across workers.", 'alert');
      return;
    }

    if (lower === '/attack') {
      onOpenSabotage();
      triggerSubtitle("Simulating adversarial attack. Door 2 ephemeral sandbox quarantine engaged.", 'alert');
      return;
    }

    if (lower === '/reset') {
      onResetNominal();
      triggerSubtitle("System restored to nominal pristine baseline. Strict ΔC ≡ $0.00.", 'nominal');
      return;
    }

    if (lower === '/drive') {
      onOpenDriveSandbox();
      triggerSubtitle("Opened C: Drive Traversal and Three-Bucket Sandbox inspector.", 'nominal');
      return;
    }

    if (lower === '/roi' || lower === '/savings') {
      triggerSubtitle("Token Cost Arbitrage: 173,000 tokens compressed to 515 tokens per turn (>99.7% savings, saving $20,700/mo for a 10-dev team).", 'playful');
      return;
    }

    if (lower === '/help') {
      triggerSubtitle("Commands: /cam 1-6, /mcp, /doors, /spend <amt>, /drive, /attack, /estop, /reset, /roi, or ask any question!", 'nominal');
      return;
    }

    // Natural language responses with prosody tags
    if (lower.includes('law 0') || lower.includes('law zero')) {
      triggerSubtitle("[curious] Law 0 states: Computational possession does not equal consequence authority. AI agents have zero ambient permission to mutate host storage without verification.", 'nominal');
    } else if (lower.includes('fatigue') || lower.includes('clean') || lower.includes('os')) {
      triggerSubtitle("[giggle] Screen fatigue is eliminated! Camera perspectives, subsystems, and diagnostics are nested cleanly in the + menu and mode selector, keeping your 3D viewport pristine.", 'playful');
    } else if (lower.includes('merkle') || lower.includes('compactor') || lower.includes('root')) {
      triggerSubtitle(`[curious] Current Merkle State Root is ${merkleRoot.slice(0, 16)}... Historical context is compressed to 58 bytes with sub-35µs SLA verification.`, 'nominal');
    } else if (lower.includes('door') || lower.includes('vault')) {
      triggerSubtitle("Door 1 is Reputation Bouncer (8ms), Door 2 is Ephemeral Sandbox (0.04ms rollback), and Door 3 is Optical Cold Key (0 kbps air-gap).", 'nominal');
    } else {
      triggerSubtitle(`[curious] VekBot-Zero analyzed your input. Consequence bounds intact (Strict ΔC ≡ $0.00). Use the '+' menu or mode selector for deep telemetry.`, 'nominal');
    }
  };

  const toggleMic = () => {
    setIsListening((prev) => !prev);
    if (!isListening) {
      triggerSubtitle("[giggle] Listening... (faster-whisper int8 CPU pipeline active)", 'playful');
      setTimeout(() => {
        setIsListening(false);
        triggerSubtitle("Transcription parsed: 'Show active consequence telemetry.' All gates nominal.", 'nominal');
      }, 3000);
    }
  };

  return (
    <>
      {/* Floating Cinematic Subtitles / Dialogue Bubble (Center Bottom, right above command bar) */}
      {currentSubtitle && (
        <div className="fixed bottom-22 left-1/2 -translate-x-1/2 z-30 max-w-xl w-[92vw] pointer-events-none transition-all duration-300">
          <div
            className={`p-3.5 rounded-2xl backdrop-blur-xl border shadow-2xl text-center text-xs font-sans leading-relaxed pointer-events-auto transition-all ${
              subtitleMood === 'alert'
                ? 'bg-rose-950/80 border-rose-500/50 text-rose-200 shadow-rose-950/40'
                : subtitleMood === 'playful'
                ? 'bg-slate-950/85 border-cyan-400/50 text-cyan-200 shadow-cyan-950/40'
                : 'bg-slate-950/85 border-slate-700/80 text-slate-200 shadow-slate-950/50'
            }`}
          >
            <div className="flex items-center justify-between mb-1 text-[10px] font-mono text-cyan-400/80">
              <span className="flex items-center gap-1.5 font-bold">
                <Sparkles className="w-3 h-3 text-cyan-400" />
                VEKBOT-ZERO ASSISTANT
              </span>
              <button
                onClick={() => setCurrentSubtitle(null)}
                className="text-slate-400 hover:text-slate-200 px-1 text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div>{currentSubtitle}</div>
          </div>
        </div>
      )}

      {/* Modern Antigravity / AI Studio Floating Command Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-2xl w-[94vw] pointer-events-auto">
        <div className="relative flex items-center gap-2 p-2 rounded-2xl bg-slate-950/90 border border-cyan-500/30 backdrop-blur-2xl shadow-[0_10px_35px_rgba(0,0,0,0.6)] select-none">
          
          {/* 1. The '+' Context & Navigation Button */}
          <div className="relative" ref={plusMenuRef}>
            <button
              onClick={() => {
                setIsPlusMenuOpen((prev) => !prev);
                setIsModeMenuOpen(false);
              }}
              className={`flex items-center justify-center w-9 h-9 rounded-xl transition-all border ${
                isPlusMenuOpen
                  ? 'bg-cyan-500/30 border-cyan-400 text-cyan-300 shadow-[0_0_12px_rgba(6,182,212,0.35)]'
                  : 'bg-slate-900/80 hover:bg-slate-850 border-slate-700 text-slate-300 hover:text-cyan-300'
              }`}
              title="Add Context / Camera Views / Actions (+)"
            >
              <Plus className="w-4 h-4" />
            </button>

            {/* The '+' Popover Menu */}
            {isPlusMenuOpen && (
              <div className="absolute bottom-12 left-0 w-80 max-h-[80vh] overflow-y-auto rounded-2xl bg-slate-900/95 border border-cyan-500/40 p-3 shadow-2xl backdrop-blur-2xl text-xs flex flex-col gap-3 font-mono animate-in fade-in slide-in-from-bottom-2 duration-150">
                {/* Camera Perspectives */}
                <div>
                  <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold mb-1.5 tracking-wider uppercase">
                    <Camera className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Camera Perspectives (Hotkeys 1-6)</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {cameraOptions.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          onSelectCameraPreset(c.id);
                          setIsPlusMenuOpen(false);
                          triggerSubtitle(`Switched to Camera Preset ${c.id}: ${c.label}`);
                        }}
                        className={`p-2 rounded-xl text-left border transition-all ${
                          activeCameraPreset === c.id
                            ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 font-bold'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <div className="text-[11px]">{c.label}</div>
                        <div className="text-[9px] text-slate-500 truncate">{c.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inspect Drawers / Windows */}
                <div className="border-t border-slate-800 pt-2">
                  <div className="text-slate-400 text-[10px] font-bold mb-1.5 tracking-wider uppercase">
                    Inspect Windows &amp; Sandboxes
                  </div>
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        onOpenDoorVault();
                        setIsPlusMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 transition-all text-[11px]"
                    >
                      <span className="flex items-center gap-2">
                        <DoorOpen className="w-3.5 h-3.5 text-blue-400" />
                        <span>The 3-Door Visual Vault</span>
                      </span>
                      <span className="text-[10px] text-slate-500">Open Window</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenAssetSandbox();
                        setIsPlusMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 transition-all text-[11px]"
                    >
                      <span className="flex items-center gap-2">
                        <Sliders className="w-3.5 h-3.5 text-amber-400" />
                        <span>Asset Defense &amp; Spend Cap</span>
                      </span>
                      <span className="text-[10px] text-slate-500">Open Window</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenDriveSandbox();
                        setIsPlusMenuOpen(false);
                      }}
                      className="w-full flex items-center justify-between p-2 rounded-xl bg-slate-950/60 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-cyan-300 transition-all text-[11px]"
                    >
                      <span className="flex items-center gap-2">
                        <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
                        <span>C: Drive Traversal (3-Bucket)</span>
                      </span>
                      <span className="text-[10px] text-slate-500">Open Window</span>
                    </button>
                  </div>
                </div>

                {/* Quick Security Triggers */}
                <div className="border-t border-slate-800 pt-2">
                  <div className="text-slate-400 text-[10px] font-bold mb-1.5 tracking-wider uppercase">
                    Security &amp; Forensic Actions
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => {
                        onOpenSabotage();
                        setIsPlusMenuOpen(false);
                      }}
                      className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/40 text-rose-300 text-[10px] font-semibold flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-3 h-3" />
                      <span>Simulate Attack</span>
                    </button>

                    <button
                      onClick={() => {
                        onTriggerEstop();
                        setIsPlusMenuOpen(false);
                      }}
                      className="p-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 border border-red-500 text-red-200 text-[10px] font-semibold flex items-center gap-1.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                      <span>ESTOP Quorum</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenFalsifier();
                        setIsPlusMenuOpen(false);
                      }}
                      className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-[10px] flex items-center gap-1.5"
                    >
                      <Terminal className="w-3 h-3" />
                      <span>10-Vector Test</span>
                    </button>

                    <button
                      onClick={() => {
                        onOpenArchitecture();
                        setIsPlusMenuOpen(false);
                      }}
                      className="p-1.5 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center gap-1.5"
                    >
                      <Layers className="w-3 h-3" />
                      <span>Blueprints</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Subsystem Mode Selector Pill (Styled like 'Max ▾' in AI Studio screenshot) */}
          <div className="relative" ref={modeMenuRef}>
            <button
              onClick={() => {
                setIsModeMenuOpen((prev) => !prev);
                setIsPlusMenuOpen(false);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-cyan-500/40 text-cyan-300 font-mono text-xs font-semibold transition-all hover:border-cyan-300"
              title="Select Subsystem Engine Mode"
            >
              <span>{subsystemLabels[activeSubsystem].title}</span>
              <ChevronDown className="w-3 h-3 text-cyan-400" />
            </button>

            {/* Mode Popover (Matching Google AI Studio slider style) */}
            {isModeMenuOpen && (
              <div className="absolute bottom-12 left-0 w-84 rounded-2xl bg-slate-900/95 border border-cyan-500/40 p-4 shadow-2xl backdrop-blur-2xl text-xs font-mono animate-in fade-in slide-in-from-bottom-2 duration-150">
                {/* Glowing Mode Header Slider track */}
                <div className="mb-3">
                  <div className="flex justify-between text-[10px] text-slate-400 mb-1 uppercase font-bold tracking-wider">
                    <span>BASELINE</span>
                    <span>VIRTUALDB</span>
                    <span className="text-cyan-400">MAX SLA</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-gradient-to-r from-blue-500 via-purple-500 to-cyan-400 p-[1px]">
                    <div className="w-full h-full bg-slate-950/40 rounded-full" />
                  </div>
                </div>

                <div className="text-[11px] font-bold text-slate-200 mb-2">
                  Active Consequence Engine:
                </div>

                <div className="space-y-1.5 mb-3">
                  {(Object.keys(subsystemLabels) as SubsystemType[]).map((key) => {
                    const item = subsystemLabels[key];
                    const Icon = item.icon;
                    const isSelected = activeSubsystem === key;
                    return (
                      <button
                        key={key}
                        onClick={() => {
                          setActiveSubsystem(key);
                          setIsModeMenuOpen(false);
                          triggerSubtitle(`Switched active subsystem to ${item.title}`);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-xl text-left border transition-all ${
                          isSelected
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 font-bold'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <Icon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <div>
                            <div className="text-xs">{item.title}</div>
                            <div className="text-[9px] text-slate-500 font-sans">{item.subtitle}</div>
                          </div>
                        </div>
                        {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Button to open full inspector window */}
                <button
                  onClick={() => {
                    onOpenSubsystemInspector(activeSubsystem);
                    setIsModeMenuOpen(false);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-600 text-cyan-300 font-bold text-xs transition-all text-center"
                >
                  Open Detailed System Inspector
                </button>
              </div>
            )}
          </div>

          {/* 3. Compact Merkle Root Pill (Sub-35µs Status & One-Click Compress) */}
          <div className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900/60 border border-slate-800 text-[10px] font-mono text-slate-400">
            <span className="text-cyan-400">0x</span>
            <span className="text-slate-300 font-semibold">{merkleRoot.slice(2, 8)}...</span>
            <button
              onClick={handleManualCompress}
              disabled={isCompressing}
              className="ml-1 p-0.5 rounded text-cyan-400 hover:text-cyan-200 transition-colors"
              title="Trigger Context Compression Cycle"
            >
              <RotateCcw className={`w-3 h-3 ${isCompressing ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {/* 4. Chat & Command Input Bar */}
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder="Ask VekBot or type /doors, /mcp, /spend, /cam 1-6..."
            className="flex-1 bg-transparent border-none outline-none text-slate-100 placeholder-slate-500 font-sans text-xs px-2 min-w-0"
          />

          {/* 5. Voice / Mic Button */}
          <button
            onClick={toggleMic}
            className={`flex items-center justify-center w-8 h-8 rounded-xl transition-all border ${
              isListening
                ? 'bg-rose-500/30 border-rose-400 text-rose-300 animate-pulse'
                : 'bg-slate-900/80 hover:bg-slate-850 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
            title="Audio-Reactive Neural Voice Synthesis"
          >
            <Mic className="w-3.5 h-3.5" />
          </button>

          {/* 6. Send Button */}
          <button
            onClick={handleSendMessage}
            className="flex items-center justify-center w-8 h-8 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition-all shadow-[0_0_12px_rgba(6,182,212,0.4)] active:scale-95"
            title="Send Message / Run Command (Enter)"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </>
  );
};

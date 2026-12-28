/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Shield, AlertTriangle, Download, Terminal, Layers, Activity, DoorOpen, Sliders, HardDrive, Cpu, Sparkles } from 'lucide-react';
import { TelemetryState } from '../../types/telemetry.ts';

interface TopNavProps {
  telemetry: TelemetryState;
  isDoorVaultOpen: boolean;
  onToggleDoorVault: () => void;
  isAssetSandboxOpen: boolean;
  onToggleAssetSandbox: () => void;
  onOpenCompilers: () => void;
  onOpenDriveSandbox: () => void;
  onOpenConsumerOverview: () => void;
  onOpenSabotage: () => void;
  onTriggerEstop: () => void;
  onOpenFalsifier: () => void;
  onOpenArchitecture: () => void;
  onOpenEvidence: () => void;
  onOpenVerificationAtlas?: () => void;
  workspaceMode?: '3D_VEKBOT' | 'DOOR_VAULT';
  onToggleWorkspaceMode?: () => void;
  onOpenDualSchemaLens?: () => void;
  isPlainEnglishMode?: boolean;
}

export const TopNav: React.FC<TopNavProps> = ({
  telemetry,
  isDoorVaultOpen,
  onToggleDoorVault,
  isAssetSandboxOpen,
  onToggleAssetSandbox,
  onOpenCompilers,
  onOpenDriveSandbox,
  onOpenConsumerOverview,
  onOpenSabotage,
  onTriggerEstop,
  onOpenFalsifier,
  onOpenArchitecture,
  onOpenEvidence,
  onOpenVerificationAtlas,
  workspaceMode = '3D_VEKBOT',
  onToggleWorkspaceMode,
  onOpenDualSchemaLens,
  isPlainEnglishMode = false,
}) => {
  const isAlert = telemetry.systemStatus !== 'NOMINAL';

  return (
    <header className="absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-2 bg-slate-950/80 backdrop-blur-xl border-b border-cyan-500/20 text-slate-100 select-none">
      {/* Left: Brand & Live Sentinel Status Beacon */}
      <div className="flex items-center gap-3">
        <div className="relative flex items-center justify-center w-7 h-7 rounded-lg bg-slate-900 border border-cyan-500/40 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
          <div
            className={`w-2.5 h-2.5 rounded-full ${
              isAlert
                ? 'bg-rose-500 shadow-[0_0_12px_#f43f5e] animate-ping'
                : 'bg-cyan-400 shadow-[0_0_12px_#06b6d4] animate-pulse'
            }`}
          />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-xs tracking-wider text-cyan-400">VEKBOT-ZERO</span>
            <span className="text-[9px] uppercase tracking-widest px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
              Veklom Fabric v1.0
            </span>
          </div>
          <p className="text-[10px] text-slate-400 font-sans hidden sm:block">
            Zero-Trust Local Consequence Deck &amp; 3D Visual Vault
          </p>
        </div>
      </div>

      {/* Center: Invariant Metrics & Drawer Quick Toggles */}
      <div className="flex items-center gap-1.5 font-mono text-[11px]">
        {/* Core Invariant Badge */}
        <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-cyan-500/30">
          <Shield className="w-3 h-3 text-cyan-400" />
          <span className="text-slate-400">Law 0:</span>
          <span className="text-emerald-400 font-semibold">Strict ΔC ≡ $0.00</span>
        </div>

        {/* 3D Workspace Switcher (VEKBOT 3D Spatial Cockpit vs Door Vault) */}
        {onToggleWorkspaceMode && (
          <button
            onClick={onToggleWorkspaceMode}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold transition-all shadow-[0_0_12px_rgba(6,182,212,0.3)] active:scale-95 ${
              workspaceMode === '3D_VEKBOT'
                ? 'bg-cyan-500/30 border-cyan-400 text-cyan-200'
                : 'bg-slate-900/80 border-slate-700 text-slate-300 hover:text-cyan-300'
            }`}
            title="Toggle between VEKBOT 3D Spatial Consequence Workspace and 3-Door Vault"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>{workspaceMode === '3D_VEKBOT' ? '3D Cockpit Active' : 'Switch to 3D Cockpit'}</span>
          </button>
        )}

        {/* Dual-Schema Communication Lens Button */}
        {onOpenDualSchemaLens && (
          <button
            onClick={onOpenDualSchemaLens}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all active:scale-95 ${
              isPlainEnglishMode
                ? 'bg-amber-500/30 border-amber-400 text-amber-200 font-bold'
                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-amber-300'
            }`}
            title="Dual-Schema Communication Lens (Silicon Forensic Spec vs Executive Plain English)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>{isPlainEnglishMode ? 'Lens: Plain English' : 'Lens: Silicon Spec'}</span>
          </button>
        )}

        {/* Executive Plain-English Button: The 3 Core Guarantees */}
        <button
          onClick={onOpenConsumerOverview}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-300 font-bold transition-all shadow-[0_0_10px_rgba(6,182,212,0.25)] active:scale-95"
          title="Executive Overview: The 3 Core Protective Guarantees & Enterprise Pilot Kit"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>The 3 Core Guarantees &amp; Pilot Kit</span>
        </button>

        {/* 30-Day Reverse Trial Live ROI Badge */}
        <button
          onClick={onOpenConsumerOverview}
          className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-950/70 hover:bg-emerald-900/60 border border-emerald-500/40 text-[11px] transition-all"
          title="30-Day Reverse Trial (30d OR 1,000 Turns Cap) · Downgrades to $0 Community Core, Never Deletes"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-slate-300 font-medium">Pro Trial:</span>
          <span className="text-emerald-400 font-bold">23d · 342/1k</span>
          <span className="text-slate-600">|</span>
          <span className="text-cyan-300 font-bold">+$2,140 Saved</span>
        </button>

        {/* Drawer Toggle: 3-Door Visual Vault */}
        <button
          onClick={onToggleDoorVault}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all ${
            isDoorVaultOpen
              ? 'bg-blue-500/25 border-blue-400 text-blue-300 font-bold shadow-[0_0_10px_rgba(59,130,246,0.3)]'
              : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-cyan-300'
          }`}
          title="Toggle 3-Door Visual Vault Drawer"
        >
          <DoorOpen className="w-3.5 h-3.5 text-blue-400" />
          <span className="hidden sm:inline">Doors</span>
          <span className="text-[9px] px-1 rounded bg-slate-950 text-slate-400">#{telemetry.activeDoor}</span>
        </button>

        {/* Drawer Toggle: Asset Defense Sandbox */}
        <button
          onClick={onToggleAssetSandbox}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border transition-all ${
            isAssetSandboxOpen
              ? 'bg-amber-500/25 border-amber-400 text-amber-300 font-bold shadow-[0_0_10px_rgba(245,158,11,0.3)]'
              : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:text-amber-300'
          }`}
          title="Toggle Asset Defense Sandbox Drawer"
        >
          <Sliders className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Spend Cap</span>
          <span className="text-[9px] px-1 rounded bg-slate-950 text-amber-300">$230</span>
        </button>

        {/* Drawer Toggle: Dual-Path Compilers AST */}
        <button
          onClick={onOpenCompilers}
          className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-850 border border-slate-800 text-purple-300 transition-all"
          title="Open Dual-Path HRM Compilers AST Drawer"
        >
          <Cpu className="w-3.5 h-3.5 text-purple-400" />
          <span>Compilers AST</span>
        </button>

        {/* Drawer Toggle: C: Drive 3-Bucket Sandbox */}
        <button
          onClick={onOpenDriveSandbox}
          className="hidden lg:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-850 border border-slate-800 text-emerald-300 transition-all"
          title="Open C: Drive & Three-Bucket Sandbox"
        >
          <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
          <span>Drive</span>
        </button>
      </div>

      {/* Right: Emergency ESTOP & Critical Action Buttons */}
      <div className="flex items-center gap-1.5 font-mono text-xs">
        <button
          onClick={onOpenSabotage}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300 text-[11px] transition-all active:scale-95"
          title="Simulate Inbound Attack"
        >
          <AlertTriangle className="w-3 h-3" />
          <span className="hidden md:inline font-semibold">Attack Sim</span>
        </button>

        <button
          onClick={onTriggerEstop}
          className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-red-600/40 hover:bg-red-600/60 border border-red-500 text-red-200 text-[11px] font-bold transition-all shadow-[0_0_12px_rgba(239,68,68,0.4)] active:scale-95"
          title="Trigger Emergency Stop Circuit-Breaker (0.051 ms)"
        >
          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
          <span>ESTOP</span>
        </button>

        <button
          onClick={onOpenArchitecture}
          className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[11px] transition-all"
          title="System Blueprints & Master Architecture"
        >
          <Layers className="w-3 h-3 text-cyan-400" />
          <span className="hidden lg:inline">Blueprints</span>
        </button>

        {onOpenVerificationAtlas && (
          <button
            onClick={onOpenVerificationAtlas}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/50 text-cyan-300 text-[11px] font-bold transition-all shadow-[0_0_10px_rgba(6,182,212,0.25)]"
            title="Veklom Machine Protocol & Live Verification Atlas (veklom.com/machine & api.veklom.com/proof)"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
            <span>Proof Atlas</span>
          </button>
        )}
      </div>
    </header>
  );
};

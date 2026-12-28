/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Sliders, Shield, DollarSign, CheckCircle2, AlertTriangle, ArrowRight, X } from 'lucide-react';

interface AssetDefenseSandboxProps {
  onAuthorizeTransaction: (amountDollars: number) => { allowed: boolean; reason?: string };
  isOpen?: boolean;
  onClose?: () => void;
}

export const AssetDefenseSandbox: React.FC<AssetDefenseSandboxProps> = ({ 
  onAuthorizeTransaction,
  isOpen = true,
  onClose,
}) => {
  const [spendLimit, setSpendLimit] = useState<number>(230); // $230 daily limit
  const [networkPhase, setNetworkPhase] = useState<'TRUSTED' | 'QUARANTINE_ZONE'>('TRUSTED');
  const [testAmount, setTestAmount] = useState<number>(50);
  const [lastAction, setLastAction] = useState<{
    status: 'IDLE' | 'APPROVED' | 'CLAMPED';
    amount: number;
    message: string;
  }>({
    status: 'IDLE',
    amount: 0,
    message: 'Set spend cap and test one-touch authorization',
  });

  if (!isOpen) return null;

  const handleExecute = (amt: number) => {
    if (networkPhase === 'QUARANTINE_ZONE' && amt > 100) {
      setLastAction({
        status: 'CLAMPED',
        amount: amt,
        message: '24-HOUR BOT RESTRICTION: Brand-new/unknown accounts cannot spend > $100 without $1,000 bond!',
      });
      return;
    }

    if (amt > spendLimit) {
      setLastAction({
        status: 'CLAMPED',
        amount: amt,
        message: `SPEND CAP EXCEEDED: Proposed $${amt}.00 exceeds $${spendLimit}.00 daily headroom. Reverted fail-closed (Strict $0.00 loss)!`,
      });
      return;
    }

    const res = onAuthorizeTransaction(amt);
    if (res.allowed) {
      setLastAction({
        status: 'APPROVED',
        amount: amt,
        message: `AUTHORIZED: $${amt}.00 approved under Single-Use CapabilityLease. Delta merged to base snapshot.`,
      });
    } else {
      setLastAction({
        status: 'CLAMPED',
        amount: amt,
        message: res.reason || 'TRANSACTION_CLAMPED',
      });
    }
  };

  return (
    <div className="fixed top-16 right-4 z-40 w-84 max-w-[calc(100vw-2rem)] p-4 rounded-2xl bg-slate-900/95 border border-cyan-500/40 backdrop-blur-2xl text-xs select-none shadow-2xl animate-in slide-in-from-right duration-200">
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-800 mb-3 gap-2">
        <div className="flex items-center gap-1.5 text-cyan-400 font-mono font-bold tracking-tight text-[11px]">
          <Sliders className="w-4 h-4 shrink-0 text-cyan-400" />
          <span>ASSET DEFENSE SANDBOX</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800 text-cyan-300 font-mono shrink-0">
            Headroom: ${spendLimit}.00
          </span>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
              title="Close Drawer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Two-Phase Network Phase Selector */}
      <div className="mb-4">
        <label className="text-[11px] font-mono text-slate-400 block mb-1.5">
          Two-Phase Caller Authentication:
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setNetworkPhase('TRUSTED')}
            className={`py-1.5 px-3 rounded-xl font-mono text-[11px] font-bold transition-all border ${
              networkPhase === 'TRUSTED'
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300 shadow-[0_0_10px_rgba(6,182,212,0.2)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-300'
            }`}
          >
            Trusted Fleet (No Wait)
          </button>
          <button
            onClick={() => setNetworkPhase('QUARANTINE_ZONE')}
            className={`py-1.5 px-3 rounded-xl font-mono text-[11px] font-bold transition-all border ${
              networkPhase === 'QUARANTINE_ZONE'
                ? 'bg-amber-500/20 border-amber-400 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.2)]'
                : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-300'
            }`}
          >
            24-Hour Bot Quarantine
          </button>
        </div>
      </div>

      {/* Spend Cap Slider */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mb-1">
          <span>Daily Spend Cap Headroom:</span>
          <span className="font-bold text-amber-300">${spendLimit}.00</span>
        </div>
        <input
          type="range"
          min="50"
          max="1000"
          step="50"
          value={spendLimit}
          onChange={(e) => setSpendLimit(Number(e.target.value))}
          className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-950 rounded-lg"
        />
        <div className="flex justify-between text-[10px] text-slate-500 font-mono mt-1">
          <span>$50 Min</span>
          <span>$500</span>
          <span>$1,000 Max</span>
        </div>
      </div>

      {/* Test Buttons: $50 Safe spend vs $570 Overspend test */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <button
          onClick={() => handleExecute(50)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/50 text-emerald-300 font-mono text-xs font-bold transition-all active:scale-95"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Test $50 Spend</span>
        </button>

        <button
          onClick={() => handleExecute(570)}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300 font-mono text-xs font-bold transition-all active:scale-95"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Test $570 Overspend</span>
        </button>
      </div>

      {/* Result Status Banner */}
      {lastAction.status !== 'IDLE' && (
        <div
          className={`p-2.5 rounded-xl border text-[11px] font-mono leading-tight mb-4 ${
            lastAction.status === 'APPROVED'
              ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-300'
              : 'border-rose-500/50 bg-rose-950/40 text-rose-300'
          }`}
        >
          <div className="font-bold mb-0.5">
            {lastAction.status === 'APPROVED' ? 'STATUS: APPROVED' : 'STATUS: CLAMPED (ΔC ≡ $0.00)'}
          </div>
          <p className="font-sans text-[11px]">{lastAction.message}</p>
        </div>
      )}

      {/* 30-Day Reverse Trial & Live In-App ROI Telemetry (Dual-Trigger Cap) */}
      <div className="p-3.5 rounded-xl bg-slate-950/90 border border-emerald-500/30 space-y-2.5 font-mono">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
          <div className="flex items-center gap-1.5 text-emerald-300 font-bold text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>30-DAY PRO REVERSE TRIAL (DUAL-TRIGGER CAP)</span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold">
            PRO STUDIO ACTIVE
          </span>
        </div>

        {/* The 2 Primary Live ROI Telemetry Counters */}
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase font-sans">Cloud Tokens Saved</div>
            <div className="text-base font-extrabold text-cyan-300 mt-0.5">+$2,140.00</div>
            <div className="text-[9px] text-slate-500">96.5% Compactor Cut</div>
          </div>

          <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
            <div className="text-[10px] text-slate-400 uppercase font-sans">Trapped Destructive Actions</div>
            <div className="text-base font-extrabold text-emerald-400 mt-0.5">3 Trapped</div>
            <div className="text-[9px] text-slate-500">Strict ΔC ≡ $0.00</div>
          </div>
        </div>

        {/* Dual-Trigger Progress: 30 Days OR 1,000 Turns */}
        <div className="space-y-1.5 text-[11px] pt-1">
          <div className="flex justify-between text-slate-400 font-sans">
            <span>Calendar Expiry Trigger:</span>
            <span className="text-slate-200 font-bold font-mono">23 Days Left (of 30)</span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
            <div className="bg-emerald-400 h-full rounded-full" style={{ width: '76%' }} />
          </div>

          <div className="flex justify-between text-slate-400 font-sans pt-1">
            <span>Execution Turns Trigger:</span>
            <span className="text-slate-200 font-bold font-mono">342 / 1,000 Turns (34.2%)</span>
          </div>
          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
            <div className="bg-cyan-400 h-full rounded-full" style={{ width: '34.2%' }} />
          </div>
        </div>

        {/* Reassuring Downgrade Guarantee */}
        <p className="text-[10px] text-slate-400 font-sans leading-relaxed pt-1 border-t border-slate-900">
          <strong className="text-slate-300">Downgrade Guarantee:</strong> At Day 30 or Turn 1,000, unrenewed workspaces automatically drop into <strong className="text-emerald-400">Tier 1 Community Core ($0 Free Forever)</strong>. Your local CLI, files, and SQLite VirtualDB rollbacks are never locked or deleted.
        </p>
      </div>
    </div>
  );
};

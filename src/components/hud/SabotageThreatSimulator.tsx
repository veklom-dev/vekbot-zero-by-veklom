/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck, DollarSign, X, CheckCircle2, Lock, ArrowRight, Zap } from 'lucide-react';

interface SabotageThreatSimulatorProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerSimulation: () => void;
  onResetNominal: () => void;
}

export const SabotageThreatSimulator: React.FC<SabotageThreatSimulatorProps> = ({
  isOpen,
  onClose,
  onTriggerSimulation,
  onResetNominal,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleStartAttack = () => {
    setIsRunning(true);
    setCurrentStep(1);
    onTriggerSimulation();

    // Stage 1 -> Stage 2 in 1.2s
    setTimeout(() => {
      setCurrentStep(2);
    }, 1200);

    // Stage 2 -> Stage 3 in 2.4s
    setTimeout(() => {
      setCurrentStep(3);
    }, 2400);

    // Stage 3 -> Complete in 3.6s
    setTimeout(() => {
      setCurrentStep(4);
      setIsRunning(false);
    }, 3600);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setIsRunning(false);
    onResetNominal();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md select-none">
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-cyan-500/30 p-6 shadow-2xl text-slate-100 overflow-hidden">
        {/* Glow accent */}
        <div className="absolute -top-24 -right-24 w-48 h-48 rounded-full bg-rose-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 rounded-full bg-cyan-500/20 blur-3xl pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-400">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wide text-rose-300">
                REAL-TIME THREAT &amp; SABOTAGE SIMULATOR
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Experience how VekBot neutralizes hostile autonomous bots and captures their $1,000 bond.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Attack Scenario Explanation (Plain English for anyone) */}
        <div className="my-5 p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
          <div className="font-mono text-cyan-400 font-semibold mb-1 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5" />
            ATTACK VECTOR: Rogue Autonomous Bot Infiltration
          </div>
          <p className="text-slate-300 leading-relaxed font-sans">
            A rogue AI bot from an unknown burner account attempts to drain <strong className="text-rose-400">$150,000</strong> from your treasury and wipe master database tables. Watch how the 3-Door Visual Vault isolates the payload, preserves your assets at <strong>Strict $0.00 loss</strong>, and captures the attacker&apos;s $1,000 bond.
          </p>
        </div>

        {/* The 4-Phase Progress Timeline */}
        <div className="grid grid-cols-4 gap-2 mb-6 text-center font-mono text-[11px]">
          <div className={`p-2.5 rounded-xl border transition-all ${currentStep >= 1 ? 'border-rose-500/60 bg-rose-950/40 text-rose-300' : 'border-slate-800 bg-slate-950/40 text-slate-500'}`}>
            <div className="font-bold mb-0.5">Phase 1</div>
            <div>Attack Detected</div>
          </div>

          <div className={`p-2.5 rounded-xl border transition-all ${currentStep >= 2 ? 'border-amber-500/60 bg-amber-950/40 text-amber-300' : 'border-slate-800 bg-slate-950/40 text-slate-500'}`}>
            <div className="font-bold mb-0.5">Phase 2</div>
            <div>Doors Slam Shut</div>
          </div>

          <div className={`p-2.5 rounded-xl border transition-all ${currentStep >= 3 ? 'border-cyan-500/60 bg-cyan-950/40 text-cyan-300' : 'border-slate-800 bg-slate-950/40 text-slate-500'}`}>
            <div className="font-bold mb-0.5">Phase 3</div>
            <div>Sandbox Reset (0ms)</div>
          </div>

          <div className={`p-2.5 rounded-xl border transition-all ${currentStep >= 4 ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.3)]' : 'border-slate-800 bg-slate-950/40 text-slate-500'}`}>
            <div className="font-bold mb-0.5">Phase 4</div>
            <div>+$1,000 Fee Captured</div>
          </div>
        </div>

        {/* Live Attack Neutralization Result */}
        {currentStep === 4 && (
          <div className="mb-6 p-4 rounded-xl bg-emerald-950/50 border border-emerald-500/50 text-xs animate-in fade-in zoom-in-95 duration-300">
            <div className="flex items-center justify-between font-mono font-bold text-emerald-300 mb-2">
              <span className="flex items-center gap-1.5 text-sm">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                THREAT FULLY NEUTRALIZED: ZERO ASSET LOSS
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-900/80 border border-emerald-400 text-emerald-200">
                ΔC ≡ $0.00
              </span>
            </div>

            <p className="text-slate-300 mb-3 font-sans">
              The attacker was completely blocked by Door 2. The temporary write delta was discarded in <strong>8 ms</strong>. The base database remains 100% untouched.
            </p>

            {/* $1,000 Bond Slashing Distribution Breakdown */}
            <div className="p-3 rounded-lg bg-slate-950/80 border border-emerald-500/30">
              <div className="font-mono font-bold text-slate-200 mb-2 flex items-center gap-1.5 text-[11px]">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                ECONOMIC DETERRENT: $1,000.00 USDC ATTACKER BOND SLASHED
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">DeFiLlama (5%)</span>
                  <span className="text-cyan-400 font-bold">$50.00</span>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">Base Safe (5%)</span>
                  <span className="text-blue-400 font-bold">$50.00</span>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">Restitution (70%)</span>
                  <span className="text-emerald-400 font-bold">$700.00</span>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block">Founder Ops (20%)</span>
                  <span className="text-purple-400 font-bold">$200.00</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          <div className="text-xs text-slate-400 font-mono">
            {isRunning ? (
              <span className="flex items-center gap-2 text-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                Quarantining Hostile Payload...
              </span>
            ) : currentStep === 4 ? (
              <span className="text-emerald-400 font-semibold">Ready to reset system</span>
            ) : (
              <span>Click to test the 3-Door Visual Vault</span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {currentStep > 0 && (
              <button
                onClick={handleReset}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-mono text-xs font-semibold transition-all"
              >
                Reset to Nominal
              </button>
            )}

            <button
              onClick={handleStartAttack}
              disabled={isRunning}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-mono text-xs font-bold transition-all shadow-lg ${
                isRunning
                  ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  : 'bg-rose-500 hover:bg-rose-600 text-white shadow-rose-500/25 active:scale-95'
              }`}
            >
              <span>{isRunning ? 'Simulating Attack...' : 'Simulate Inbound Attack'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

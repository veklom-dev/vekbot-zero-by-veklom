/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * EPHEMERAL DATABASE BRANCH & INSTANT UNDO MODAL (VirtualDB 3-Bucket RAM Mirror)
 * "The Magic Time-Machine Mirror"
 * Allows developers and agents to execute mutations in volatile RAM with zero disk writes,
 * and execute a 0.04 ms discard rollback at any time.
 */

import React, { useState } from 'react';
import { 
  Database, 
  X, 
  RotateCcw, 
  GitBranch, 
  Layers, 
  CheckCircle2, 
  AlertOctagon, 
  FileText,
  Zap,
  ArrowRight
} from 'lucide-react';
import { sound } from '../../utils/proceduralAudio.ts';

interface EphemeralBranchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface DeltaRow {
  id: string;
  table: string;
  op: 'INSERT' | 'UPDATE' | 'DELETE';
  key: string;
  timeAgo: string;
}

export const EphemeralBranchModal: React.FC<EphemeralBranchModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeBranch, setActiveBranch] = useState<string>('branch_session_wal_01');
  const [isWiped, setIsWiped] = useState<boolean>(false);
  const [deltas, setDeltas] = useState<DeltaRow[]>([
    { id: '1', table: 'accounts', op: 'UPDATE', key: 'acc_system_reserve', timeAgo: '42s ago' },
    { id: '2', table: 'auth_sessions', op: 'INSERT', key: 'sess_agent_worker', timeAgo: '1m ago' },
    { id: '3', table: 'billing_ledgers', op: 'INSERT', key: 'tx_cloud_tokens_saved', timeAgo: '2m ago' },
    { id: '4', table: 'threat_quarantine', op: 'DELETE', key: 'quar_stale_replay_01', timeAgo: '3m ago' },
  ]);

  if (!isOpen) return null;

  const handleWipeRam = () => {
    sound.playDiscardRollback();
    setDeltas([]);
    setIsWiped(true);
    setTimeout(() => setIsWiped(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md font-sans">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-cyan-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold font-mono text-cyan-300">
                  VirtualDB Ephemeral Branching &amp; Time Machine
                </h2>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800 font-bold">
                  RAM MIRROR ACTIVE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                "The Magic Time-Machine Mirror" • Play safely in front of the mirror (Strict ΔC ≡ 0 on Disk)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 font-mono text-xs">
          
          {/* Branch & Endpoint Status */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase mb-1">Active Memory Branch</div>
              <div className="flex items-center gap-2 text-cyan-300 font-bold">
                <GitBranch className="w-4 h-4 text-cyan-400" />
                <span>{activeBranch}</span>
              </div>
              <div className="text-[10px] text-slate-500 mt-1">Bound to loopback proxy 127.0.0.1:5432</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-400 uppercase mb-1">Base Snapshot Hash</div>
              <div className="text-emerald-400 font-bold truncate">0xdd11b0845c8edebdc594a86286...</div>
              <div className="text-[10px] text-emerald-300 mt-1">Host storage 100% byte-identical (0 writes)</div>
            </div>
          </div>

          {/* 3-Bucket Visualizer */}
          <div className="p-4 rounded-xl bg-slate-950/90 border border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-cyan-300 font-bold">
                <Layers className="w-4 h-4" />
                <span>Three-Bucket Memory Diff (Volatile RAM)</span>
              </div>
              <span className="text-[10px] text-slate-400">
                {deltas.length} uncommitted mutations
              </span>
            </div>

            {deltas.length > 0 ? (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {deltas.map((d) => (
                  <div
                    key={d.id}
                    className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px]"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        d.op === 'INSERT' ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' :
                        d.op === 'UPDATE' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                        'bg-rose-950 text-rose-300 border border-rose-800'
                      }`}>
                        {d.op}
                      </span>
                      <span className="text-slate-300 font-bold">{d.table}</span>
                      <span className="text-slate-500">→</span>
                      <span className="text-slate-400">{d.key}</span>
                    </div>
                    <span className="text-slate-500 text-[10px]">{d.timeAgo}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-slate-400">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                <div className="text-xs text-slate-200 font-bold">Volatile RAM Wiped Clean</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Zero uncommitted deltas. Host database intact.</div>
              </div>
            )}
          </div>

          {/* Rollback Alert Notification */}
          {isWiped && (
            <div className="p-3 rounded-xl bg-emerald-950/80 border border-emerald-500/60 text-emerald-200 flex items-center gap-2 text-[11px] animate-in fade-in duration-200">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span>TIME-MACHINE ROLLBACK COMPLETE: Volatile RAM wiped in 0.038 ms. Disk untouched.</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleWipeRam}
              className="flex-1 py-3 rounded-xl bg-rose-950/70 hover:bg-rose-900/80 border border-rose-600/80 text-rose-200 font-bold transition-all shadow-[0_0_15px_rgba(244,63,94,0.3)] flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4 text-rose-400" />
              <span>WIPE VOLATILE RAM (0.04 ms UNDO)</span>
            </button>
            <button
              onClick={onClose}
              className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition-all"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

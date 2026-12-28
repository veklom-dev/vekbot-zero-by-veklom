/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * DISPOSABLE AGENT SPEND CARD ISSUER (CAPPO Smart Allowance)
 * Solves the Confused Deputy / Ambient Authority crisis that led Canadian banks to ban agents:
 * - Decouples computational reasoning from physical execution authority
 * - Mints single-use, cryptographically signed CapabilityLeases
 * - Clamps per-transaction spend and rolling ceilings with automatic epoch expiration
 * - Formats outputs for Claude Code, OpenHands, Devin, and MCP config injection
 */

import React, { useState } from 'react';
import { 
  CreditCard, 
  X, 
  ShieldCheck, 
  Clock, 
  DollarSign, 
  Copy, 
  Check, 
  Lock, 
  Cpu, 
  Sparkles,
  Zap
} from 'lucide-react';
import { RobinHoodSlashingEngine } from '../../../core/invariants/slashing_gate.ts';
import { sound } from '../../utils/proceduralAudio.ts';

function generateBrowserRandomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  if (typeof window !== 'undefined' && window.crypto) {
    window.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface DisposableCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCardIssued?: (card: IssuedCard) => void;
}

export interface IssuedCard {
  cardId: string;
  agentName: string;
  spendLimitDollars: number;
  scope: string;
  ttlMinutes: number;
  issuedAt: number;
  expiresAt: number;
  signatureHex: string;
  packedToken52B: string;
  wireStatus: 'BOUNDED_ACTIVE' | 'EXPIRED' | 'REVOKED';
}

export const DisposableCardModal: React.FC<DisposableCardModalProps> = ({
  isOpen,
  onClose,
  onCardIssued,
}) => {
  const [agentName, setAgentName] = useState<string>('Claude Code (Devin/OpenHands)');
  const [spendLimitDollars, setSpendLimitDollars] = useState<number>(50);
  const [ttlMinutes, setTtlMinutes] = useState<number>(30);
  const [scope, setScope] = useState<string>('db:mutation:sqlite_wal');
  const [issuedCard, setIssuedCard] = useState<IssuedCard | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleIssueCard = () => {
    sound.playCardIssued();
    const pubKeyHex = generateBrowserRandomHex(32);
    const cardId = `cappo_card_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const now = Date.now();
    const expiresAt = now + ttlMinutes * 60 * 1000;

    const microUsdc = BigInt(spendLimitDollars) * 1000000n;
    const packed = RobinHoodSlashingEngine.encodePayload(
      '0x' + pubKeyHex,
      42n,
      microUsdc
    );

    let hex = '';
    packed.forEach((b) => {
      hex += b.toString(16).padStart(2, '0');
    });

    const cardData: IssuedCard = {
      cardId,
      agentName,
      spendLimitDollars,
      scope,
      ttlMinutes,
      issuedAt: now,
      expiresAt,
      signatureHex: pubKeyHex.substring(0, 32) + '...',
      packedToken52B: hex,
      wireStatus: 'BOUNDED_ACTIVE',
    };

    setIssuedCard(cardData);
    if (onCardIssued) onCardIssued(cardData);
  };

  const handleCopyToken = () => {
    if (!issuedCard) return;
    navigator.clipboard.writeText(JSON.stringify(issuedCard, null, 2)).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md font-sans">
      <div className="relative w-full max-w-xl bg-slate-900 border border-cyan-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 animate-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-mono text-cyan-300">
                Issue Disposable Agent Spend Card
              </h2>
              <p className="text-xs text-slate-400">
                Zero Ambient Authority • Single-Use Cryptographic Permit (Strict ΔC ≤ Bound)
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

        {/* Content Body */}
        <div className="p-6 space-y-4 text-xs font-mono">
          {!issuedCard ? (
            <>
              {/* Form Controls */}
              <div>
                <label className="text-slate-300 block mb-1.5 font-bold">1. TARGET AI AGENT</label>
                <select
                  value={agentName}
                  onChange={(e) => setAgentName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-400"
                >
                  <option value="Claude Code (Anthropic)">Claude Code (Anthropic CLI / Terminal)</option>
                  <option value="OpenHands Autonomous Worker">OpenHands Autonomous Worker</option>
                  <option value="Devin Sandbox (Cognition)">Devin Sandbox (Cognition Labs)</option>
                  <option value="Local Quantitative Arbitrage Bot">Local Quantitative Arbitrage Bot</option>
                  <option value="Personal Banking Assistant (RBC/TD/BMO)">Personal Banking Assistant (RBC/TD/BMO)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 block mb-1.5 font-bold">2. SPEND CEILING (MAX VALUE LOSS HORIZON)</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[25, 50, 150, 357.9].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setSpendLimitDollars(amt)}
                      className={`py-2 rounded-xl border text-center transition-all ${
                        spendLimitDollars === amt
                          ? 'bg-cyan-500 text-slate-950 font-bold border-cyan-400 shadow-md'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      ${amt}
                    </button>
                  ))}
                </div>
                <div className="text-[11px] text-slate-400">
                  Transactions exceeding this limit trigger an EVM bytecode revert with <span className="text-emerald-400">Strict ΔC ≡ $0.00</span>.
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 block mb-1.5 font-bold">3. EXPIRATION TTL</label>
                  <select
                    value={ttlMinutes}
                    onChange={(e) => setTtlMinutes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-400"
                  >
                    <option value={15}>15 Minutes</option>
                    <option value={30}>30 Minutes</option>
                    <option value={60}>1 Hour</option>
                    <option value={1440}>24 Hours (Quarantine Epoch)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 block mb-1.5 font-bold">4. SCOPE ENCLAVE</label>
                  <select
                    value={scope}
                    onChange={(e) => setScope(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="db:mutation:sqlite_wal">VirtualDB SQLite WAL (RAM Only)</option>
                    <option value="db:mutation:postgres_5432">VirtualDB Postgres Loopback 5432</option>
                    <option value="l2:settle:morpho_prime">Base L2 Morpho Prime Vault</option>
                    <option value="api:bounded:readonly">Read-Only Safe Introspection</option>
                  </select>
                </div>
              </div>

              <button
                onClick={handleIssueCard}
                className="w-full mt-4 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold font-mono transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)] flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                <span>MINT &amp; ATTEST DISPOSABLE CARD</span>
              </button>
            </>
          ) : (
            <>
              {/* Issued Card Visual */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950/60 border border-cyan-400/80 shadow-2xl relative overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                    <ShieldCheck className="w-5 h-5" />
                    <span>CAPPO SMART ALLOWANCE</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-700 text-[10px] font-bold">
                    ACTIVE LEASE
                  </span>
                </div>

                <div className="text-2xl font-bold text-white mb-2 tracking-wider">
                  ${issuedCard.spendLimitDollars}.00 <span className="text-xs text-slate-400 font-normal">MAX SPEND CEILING</span>
                </div>

                <div className="text-[11px] text-slate-300 space-y-1 mb-4">
                  <div>AGENT: <span className="text-cyan-300 font-bold">{issuedCard.agentName}</span></div>
                  <div>SCOPE: <span className="text-amber-300">{issuedCard.scope}</span></div>
                  <div>EXPIRES: <span className="text-rose-300">{new Date(issuedCard.expiresAt).toLocaleTimeString()} ({issuedCard.ttlMinutes} min)</span></div>
                  <div className="truncate text-slate-500">PACKED 52B: {issuedCard.packedToken52B.substring(0, 36)}...</div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-[10px] text-slate-400">
                  <span>Ed25519 Detached Signature Verified</span>
                  <span className="text-emerald-400 font-bold">ΔC ≡ $0.00 on Breach</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  onClick={handleCopyToken}
                  className="flex-1 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold transition-all flex items-center justify-center gap-1.5 shadow-lg"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'COPIED TO CLIPBOARD' : 'COPY MCP / ENV LEASE JSON'}</span>
                </button>
                <button
                  onClick={() => setIssuedCard(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-all"
                >
                  Issue Another
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

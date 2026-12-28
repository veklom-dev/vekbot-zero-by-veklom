/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * ConsumerOverviewModal:
 * 1. Plain-English Consumer Product Guide (Zero Jargon): "Let AI Build for You Without the Fear"
 * 2. Enterprise Pilot-to-Contract Playbook: "AI Pilots That Convert to Contracts"
 *    - Escaping Pilot Purgatory (The 95% Failure Problem)
 *    - The 8 Pillars of Converting AI Trials
 *    - Interactive 1-Page Success Criteria Template & Contract Credit Generator
 */

import React, { useState } from 'react';
import { 
  X, 
  Sparkles, 
  Shield, 
  DollarSign, 
  CheckCircle2, 
  Zap, 
  FileText, 
  Download, 
  Building2, 
  Users, 
  Lock, 
  Calendar, 
  TrendingUp,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';

interface ConsumerOverviewModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ConsumerOverviewModal: React.FC<ConsumerOverviewModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'CONSUMER' | 'ENTERPRISE_PILOT'>('CONSUMER');
  
  // Interactive Pilot Agreement Generator State
  const [pilotWorkflow, setPilotWorkflow] = useState<string>('Autonomous Code Migration & API Security');
  const [pilotEconomicOwner, setPilotEconomicOwner] = useState<string>('Jane Doe, VP of Engineering / CISO');
  const [pilotTimeboxWeeks, setPilotTimeboxWeeks] = useState<number>(4);
  const [pilotDepositDollars, setPilotDepositDollars] = useState<number>(20000);
  const [annualContractDollars, setAnnualContractDollars] = useState<number>(120000);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  if (!isOpen) return null;

  const exportPilotTermSheet = () => {
    const agreement = {
      title: "VEKLOM SOVEREIGN FABRIC - 1-PAGE PILOT SUCCESS AGREEMENT",
      effectiveDate: new Date().toISOString().split('T')[0],
      framework: "Law 0 Consequence Control (Strict ΔC ≡ $0.00)",
      economicOwner: pilotEconomicOwner,
      workflow: pilotWorkflow,
      timebox: `${pilotTimeboxWeeks} weeks (Fixed evaluation window)`,
      baselineMetrics: "Uncontained ambient authority: 4-6 manual review hours/week, secret leakage risk in memory, unverified agent tool-calls.",
      successCriteriaTarget: "100% fail-closed containment, < 35µs offline verification SLA, 0 plaintext API keys in agent RAM, 0.04ms discardSession.",
      commercialTerms: {
        pilotFee: `$${pilotDepositDollars.toLocaleString()} (Paid Pilot)`,
        conversionCredit: `100% credited against Year-1 Annual Contract ($${annualContractDollars.toLocaleString()})`,
        netYearOneCommitment: `$${(annualContractDollars - pilotDepositDollars).toLocaleString()} due upon criteria sign-off`,
        decisionRule: "Pass: Automatically transitions to production contract. Fail: Immediate written teardown, zero residual host state, 100% data intact."
      },
      securityPreClearance: "Host-only SQLite WAL isolation + FRE 902 self-authenticating audit trail. No customer code or data used for model training."
    };

    const blob = new Blob([JSON.stringify(agreement, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veklom_enterprise_pilot_agreement_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md select-none animate-in fade-in duration-150">
      <div className="relative w-full max-w-4xl max-h-[92vh] rounded-3xl bg-slate-900 border border-cyan-400/50 p-5 sm:p-6 shadow-2xl text-slate-100 flex flex-col overflow-hidden">
        
        {/* Header with Dual Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-cyan-400 font-bold">
                COMMERCIAL &amp; CONSUMER BLUEPRINT
              </div>
              <h2 className="text-base sm:text-lg font-bold font-sans text-slate-100 leading-tight">
                {activeTab === 'CONSUMER'
                  ? 'Let AI Build for You Without the Fear That It Will Break Your Computer or Steal Your Money.'
                  : 'AI Pilots That Convert to Contracts: Escaping Pilot Purgatory'}
              </h2>
            </div>
          </div>

          {/* Mode Switcher Pills */}
          <div className="flex items-center gap-2">
            <div className="flex p-1 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs">
              <button
                onClick={() => setActiveTab('CONSUMER')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  activeTab === 'CONSUMER'
                    ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/50 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Executive Plain-English Guide
              </button>
              <button
                onClick={() => setActiveTab('ENTERPRISE_PILOT')}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  activeTab === 'ENTERPRISE_PILOT'
                    ? 'bg-purple-500/25 text-purple-300 border border-purple-400/50 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Enterprise Pilot Kit
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="overflow-y-auto flex-1 pr-1 text-xs space-y-4 my-3 font-sans">
          
          {/* TAB 1: CONSUMER & BUILDER PLAIN-ENGLISH PRODUCT GUIDE */}
          {activeTab === 'CONSUMER' && (
            <>
              {/* The Big Problem in 10 Seconds */}
              <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30">
                <div className="flex items-center gap-2 font-bold text-rose-300 text-sm mb-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>The Big Problem in 10 Seconds</span>
                </div>
                <p className="text-slate-300 leading-relaxed text-xs">
                  Right now, letting an AI coding bot loose on your computer is like <strong>handing a toddler a permanent marker on your living room wall</strong>. If the AI makes a single silly mistake, gets tricked, or gets confused:
                </p>
                <ul className="list-disc list-inside text-rose-200 mt-2 space-y-1 text-[11px]">
                  <li>It can accidentally delete your most important files.</li>
                  <li>It can wipe out your whole project or database.</li>
                  <li>It can leak your private passwords or drain your money.</li>
                </ul>
                <p className="text-slate-400 mt-2 text-[11px] italic">
                  Today, people are terrified to let AI work on its own. They have to sit there, bite their nails, and watch every single letter it types.
                </p>
              </div>

              {/* How We Fix It (The 3 Simple Magic Tricks) */}
              <div className="space-y-2.5">
                <div className="font-bold text-cyan-300 text-sm font-mono uppercase tracking-wide">
                  How We Fix It (The 3 Simple Magic Tricks)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Trick 1 */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-cyan-500/30 shadow-lg flex flex-col justify-between">
                    <div>
                      <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 flex items-center justify-center font-bold text-sm mb-2">
                        1
                      </div>
                      <div className="font-bold text-cyan-300 text-xs mb-1">
                        The Magic Glass Sheet (Instant Undo)
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        We slide an invisible glass sheet over your wall. The AI writes with dry-erase marker. If it does something brilliant, you keep it. If it messes up, <strong>you wipe the glass clean in 0.04 milliseconds</strong>. Your real files are never touched.
                      </p>
                    </div>
                    <div className="mt-2 text-[10px] font-mono text-emerald-400 font-bold">
                      ✓ Strict $0.00 Loss Invariant
                    </div>
                  </div>

                  {/* Trick 2 */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-amber-500/30 shadow-lg flex flex-col justify-between">
                    <div>
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center font-bold text-sm mb-2">
                        2
                      </div>
                      <div className="font-bold text-amber-300 text-xs mb-1">
                        The Passenger Brake Pedal (Safety Seatbelt)
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        Just like a Driver’s Ed car with dual pedals. The AI can drive and steer, but the exact millisecond it tries to run a red light or spend more money than it’s allowed, <strong>the car stops dead in its tracks</strong>.
                      </p>
                    </div>
                    <div className="mt-2 text-[10px] font-mono text-amber-300 font-bold">
                      ✓ 0.051 ms Instant ESTOP
                    </div>
                  </div>

                  {/* Trick 3 */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-purple-500/30 shadow-lg flex flex-col justify-between">
                    <div>
                      <div className="w-8 h-8 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-300 flex items-center justify-center font-bold text-sm mb-2">
                        3
                      </div>
                      <div className="font-bold text-purple-300 text-xs mb-1">
                        The Secret Wallet (No Passwords Allowed)
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        The bot never sees your passwords or credit cards in memory. When it needs to call an API, our guard hands over the exact penny needed at the doorway and locks the door shut. <strong>The bot never touches your wallet</strong>.
                      </p>
                    </div>
                    <div className="mt-2 text-[10px] font-mono text-purple-300 font-bold">
                      ✓ Secretless Socket Proxy
                    </div>
                  </div>
                </div>
              </div>

              {/* The Secret Superpower: Slashing Your AI Bill by 90% */}
              <div className="p-4 rounded-2xl bg-emerald-950/30 border border-emerald-500/40">
                <div className="font-bold text-emerald-300 text-sm mb-1.5 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <span>The Secret Superpower: Slashing Your AI Bill by 90%</span>
                </div>
                <p className="text-slate-300 text-xs leading-relaxed mb-2">
                  Imagine you had to pay a tutor $1 every time you asked a question, but before answering, you had to force them to read a 500-page encyclopedia from page 1 all over again. You'd go broke by lunchtime.
                </p>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-cyan-300">
                  Our engine takes that giant 500-page stack of papers and squashes it into a <strong>tiny 58-byte sticky note (515 tokens)</strong>. Your AI reads the sticky note instantly, answers in a snap, and your monthly AI bill drops through the floor.
                </div>
              </div>

              {/* Dual Mental Model Switcher (Plain English Mode vs Silicon Proof Mode) */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/30">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 mb-3 border-b border-slate-800 gap-2">
                  <div>
                    <div className="text-[10px] font-mono text-cyan-400 font-bold uppercase tracking-wider">
                      THE PRACTICE COPY PRINCIPLE (DUAL MENTAL MODEL)
                    </div>
                    <div className="text-xs font-bold text-slate-100">
                      Autonomous agents try actions inside an isolated scratchpad. Failed experiments wipe clean in 0.04 ms.
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800 text-[10px] font-mono">
                    <span className="text-slate-400 px-1">Auditor View:</span>
                    <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 font-bold">
                      Silicon Proofs Available
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-slate-400 text-[9px] uppercase font-bold">Front Door Plain English</div>
                    <div className="text-emerald-400 font-bold text-xs my-0.5">Safety Status: 100% Protected (No Loss)</div>
                    <div className="text-cyan-300/80 text-[10px]">Silicon Proof: Law 0 · Strict ΔC ≡ $0.00 (CoW RAM Rollback)</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-slate-400 text-[9px] uppercase font-bold">Front Door Plain English</div>
                    <div className="text-emerald-400 font-bold text-xs my-0.5">Instant Undo (0.04 ms Practice Reset)</div>
                    <div className="text-cyan-300/80 text-[10px]">Silicon Proof: 0.04 ms VirtualDB NVMe / WAL Reversal</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-slate-400 text-[9px] uppercase font-bold">Front Door Plain English</div>
                    <div className="text-amber-400 font-bold text-xs my-0.5">Stop AI Actions (Emergency Pause)</div>
                    <div className="text-cyan-300/80 text-[10px]">Silicon Proof: 0.005–0.051 ms SharedArrayBuffer ESTOP</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="text-slate-400 text-[9px] uppercase font-bold">Front Door Plain English</div>
                    <div className="text-cyan-400 font-bold text-xs my-0.5">Amount Left to Spend Today: $230</div>
                    <div className="text-cyan-300/80 text-[10px]">Silicon Proof: Daily Spend Cap Headroom ($230.00 USDC)</div>
                  </div>
                </div>
              </div>

              {/* Professional Four-Tier Commercial Waterfall */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="font-bold text-slate-200 text-sm font-mono uppercase">
                    Professional Four-Tier Waterfall (Calibrated to Blast Radius)
                  </div>
                  <span className="text-[10px] font-mono text-cyan-400">Zero Cloud Hostage Invoices</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 font-sans">
                  {/* Tier 1 */}
                  <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col justify-between">
                    <div>
                      <div className="text-cyan-400 font-bold text-[10px] uppercase font-mono">Tier 1: Community Core</div>
                      <div className="text-lg font-bold text-slate-100 my-1">$0 <span className="text-[10px] text-slate-500 font-normal">Free Forever</span></div>
                      <p className="text-[10px] text-slate-400 mb-2">Individual software engineers, open-source devs &amp; indie builders.</p>
                      <ul className="text-[10px] text-slate-300 space-y-1">
                        <li>• 100% local CLI (veklom run)</li>
                        <li>• VirtualDB CoW RAM isolation</li>
                        <li>• 58-byte MCP compactor</li>
                        <li>• Local Ollama daemon support</li>
                      </ul>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-900 text-[9px] font-mono text-emerald-400 font-semibold">
                      Bottom-up Developer Standard
                    </div>
                  </div>

                  {/* Tier 2 */}
                  <div className="p-3 rounded-2xl bg-cyan-950/30 border border-cyan-400/80 shadow-[0_0_15px_rgba(6,182,212,0.15)] flex flex-col justify-between">
                    <div>
                      <div className="text-cyan-300 font-bold text-[10px] uppercase font-mono">Tier 2: Pro Studio Team</div>
                      <div className="text-lg font-bold text-cyan-200 my-1">$29 <span className="text-[10px] text-slate-400 font-normal">/mo ind · $49 team</span></div>
                      <p className="text-[10px] text-slate-400 mb-2">Agile engineering teams (5 to 30 devs) shipping production code.</p>
                      <ul className="text-[10px] text-slate-200 space-y-1">
                        <li>• Team policy synchronization</li>
                        <li>• Shared secretless cloud proxies</li>
                        <li>• 4D replay viewer (/trace)</li>
                        <li>• Expensable on corporate cards</li>
                      </ul>
                    </div>
                    <div className="mt-3 pt-2 border-t border-cyan-900/60 text-[9px] font-mono text-cyan-300 font-semibold">
                      &gt;90% Token Gross Margin
                    </div>
                  </div>

                  {/* Tier 3 */}
                  <div className="p-3 rounded-2xl bg-slate-950 border border-purple-500/50 flex flex-col justify-between">
                    <div>
                      <div className="text-purple-400 font-bold text-[10px] uppercase font-mono">Tier 3: Enterprise Platform</div>
                      <div className="text-base font-bold text-slate-100 my-1">$50k–$250k+ <span className="text-[10px] text-slate-500 font-normal">/yr</span></div>
                      <p className="text-[10px] text-slate-400 mb-2">Global 2000 enterprises deploying agents to master databases.</p>
                      <ul className="text-[10px] text-slate-300 space-y-1">
                        <li>• Full CAGE-1 prebind gateway</li>
                        <li>• PostgreSQL/MySQL non-bypass</li>
                        <li>• Okta/CyberArk IAM &amp; SIEM</li>
                        <li>• FRE 902 &amp; ISO 42001 export</li>
                      </ul>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-900 text-[9px] font-mono text-purple-300 font-semibold">
                      $378,000/yr Net Token Savings
                    </div>
                  </div>

                  {/* Tier 4 */}
                  <div className="p-3 rounded-2xl bg-slate-950 border border-amber-500/40 flex flex-col justify-between">
                    <div>
                      <div className="text-amber-400 font-bold text-[10px] uppercase font-mono">Tier 4: Sovereign Defense</div>
                      <div className="text-base font-bold text-slate-100 my-1">$1,000,000+ <span className="text-[10px] text-slate-500 font-normal">/multi-yr</span></div>
                      <p className="text-[10px] text-slate-400 mb-2">Defense primes, national security SCIFs &amp; tier-one finance.</p>
                      <ul className="text-[10px] text-slate-300 space-y-1">
                        <li>• Physical 17×17 optical cards</li>
                        <li>• 0 kbps RF emissions (SCIF)</li>
                        <li>• TPM 2.0 / Secure Enclave root</li>
                        <li>• Custom Firecracker MicroVMs</li>
                      </ul>
                    </div>
                    <div className="mt-3 pt-2 border-t border-slate-900 text-[9px] font-mono text-amber-300 font-semibold">
                      Mission-Critical SCIF Certified
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* TAB 2: ENTERPRISE PILOT PLAYBOOK (REWORK GTM CONVERSION BLUEPRINT) */}
          {activeTab === 'ENTERPRISE_PILOT' && (
            <div className="space-y-4">
              
              {/* Escaping Pilot Purgatory Banner */}
              <div className="p-4 rounded-2xl bg-purple-950/30 border border-purple-500/40">
                <div className="flex items-center gap-2 font-bold text-purple-300 text-sm mb-1.5">
                  <Building2 className="w-4 h-4 text-purple-400" />
                  <span>How to Escape "Pilot Purgatory" (The 95% Stagnation Problem)</span>
                </div>
                <p className="text-slate-300 text-xs leading-relaxed mb-2">
                  MIT NANDA and BCG enterprise studies show that <strong>95% of generative AI pilots fail to reach production</strong>. The failure is almost never due to model intelligence—it is caused by <strong>operational friction</strong>: lack of a budget-signing owner, unorganized data, delayed security audits, and no agreed commercial next step.
                </p>
                <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-300">
                  Veklom Sovereign Fabric treats the pilot as the <strong>first stage of a purchase</strong>, pre-agreeing pricing, security clearance, and quantifiable ROI before day one.
                </div>
              </div>

              {/* The 8 Structural Features of Pilots That Convert */}
              <div>
                <div className="font-bold text-slate-200 text-sm font-mono uppercase mb-2">
                  The 8 Non-Negotiable Conversion Pillars
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">1. Named Economic Owner</div>
                    <p className="text-slate-400">Sponsored by someone with C-suite budget authority (CISO / VP Eng) who commits to decide on day 28.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">2. Measured Business Baseline</div>
                    <p className="text-slate-400">Explicit baseline (e.g. 133 hours lost to manual auditing, $0 data leak tolerance) measured beforehand.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">3. 1-Page Signed Success Criteria</div>
                    <p className="text-slate-400">Written agreement defining exact pass/fail criteria (&lt; 35µs SLA, strict ΔC = $0.00) signed before testing.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">4. Fixed 4-Week Timebox</div>
                    <p className="text-slate-400">No open-ended evaluations. Formal results meeting booked on the calendar on kickoff day.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">5. Week 1 Pre-Cleared Security Review</div>
                    <p className="text-slate-400">Zero cloud egress, offline loopback, and FRE 902 tamper-evident ZIP audit pre-approved in parallel.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">6. Pre-Agreed Path to Contract</div>
                    <p className="text-slate-400">Draft order form agreed up front: pilot fee is 100% credited as a deposit toward annual production.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">7. Full Buying Committee Alignment</div>
                    <p className="text-slate-400">IT, Legal, Procurement, and future end-users sit in the decision room from day one.</p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                    <div className="font-bold text-cyan-300 mb-0.5">8. Reversible, Zero-Risk Exit</div>
                    <p className="text-slate-400">If criteria fail, 0.04 ms instant memory discard wipes state with zero residual vendor lock-in.</p>
                  </div>
                </div>
              </div>

              {/* Interactive Pilot Success-Criteria & Agreement Generator */}
              <div className="p-4 rounded-2xl bg-slate-950 border border-cyan-500/40 shadow-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-mono font-bold text-xs text-cyan-300 uppercase flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-cyan-400" />
                    <span>Interactive 1-Page Pilot Agreement Generator</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                    Pre-Agreed Commercial Structure
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-[10px] font-mono text-slate-400 block mb-1">EVALUATED WORKFLOW:</label>
                    <input
                      type="text"
                      value={pilotWorkflow}
                      onChange={(e) => setPilotWorkflow(e.target.value)}
                      className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-mono text-[11px] focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-400 block mb-1">NAMED ECONOMIC OWNER (CISO / CFO):</label>
                    <input
                      type="text"
                      value={pilotEconomicOwner}
                      onChange={(e) => setPilotEconomicOwner(e.target.value)}
                      className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-mono text-[11px] focus:outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-400 block mb-1">PILOT TIMEBOX &amp; RESULTS DATE:</label>
                    <select
                      value={pilotTimeboxWeeks}
                      onChange={(e) => setPilotTimeboxWeeks(Number(e.target.value))}
                      className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-mono text-[11px] focus:outline-none focus:border-cyan-400"
                    >
                      <option value={2}>2 Weeks (Diagnostic Sandbox)</option>
                      <option value={4}>4 Weeks (Standard Enterprise Trial)</option>
                      <option value={8}>8 Weeks (Multi-Agent Swarm Cluster)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-mono text-slate-400 block mb-1">PILOT DEPOSIT &amp; CONTRACT CREDIT:</label>
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-mono text-emerald-300 flex justify-between items-center">
                      <span>${pilotDepositDollars.toLocaleString()} Pilot Fee</span>
                      <span className="text-[10px] text-slate-400">100% Credited to ${annualContractDollars.toLocaleString()}/yr</span>
                    </div>
                  </div>
                </div>

                {/* Agreement Terms Preview Slate */}
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px] font-mono space-y-1.5 text-slate-300">
                  <div className="text-cyan-400 font-bold">DECISION RULE &amp; CONVERSION GUARANTEE:</div>
                  <div className="text-slate-300 leading-relaxed">
                    • <strong>PASS</strong>: Upon meeting the &lt; 35µs SLA and Strict $0.00 Loss audit, buyer signs the pre-drafted order form for ${annualContractDollars.toLocaleString()}/year, with the ${pilotDepositDollars.toLocaleString()} fee deducted immediately.
                  </div>
                  <div className="text-slate-400 leading-relaxed">
                    • <strong>FAIL</strong>: If criteria are unmet, the test terminates cleanly with zero production lingering state, an FRE 902 cryptographic exit receipt, and zero future commitment.
                  </div>
                </div>

                {/* Export Action */}
                <div className="flex items-center justify-between pt-1">
                  <div className="text-[10px] text-slate-400">
                    Ready to bring to your CISO, Legal &amp; Procurement team.
                  </div>
                  <button
                    onClick={exportPilotTermSheet}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold font-mono text-xs transition-all shadow-[0_0_15px_rgba(6,182,212,0.4)] active:scale-95"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isCopied ? '✓ Pilot Agreement Exported!' : 'Export 1-Page Pilot Agreement (.json)'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* The One-Sentence Universal Promise */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-900/40 via-cyan-900/40 to-emerald-900/40 border border-cyan-400/50 text-center">
            <div className="text-[10px] font-mono text-cyan-400 font-bold uppercase mb-1">
              THE ONE-SENTENCE PROMISE
            </div>
            <p className="text-xs font-semibold text-slate-100 leading-relaxed">
              "You get to work as fast as a superhero with all the latest AI tools, but with an unbreakable safety net that makes it impossible for the computer to ruin your day."
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
          <div className="text-[10px] font-mono text-slate-400 hidden sm:block">
            {activeTab === 'CONSUMER' ? 'Family & Consumer Safe • Strict ΔC ≡ $0.00' : 'Enterprise Rework GTM Standard • Zero Pilot Purgatory'}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-bold transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)]"
          >
            Got It! Start Building Safely
          </button>
        </div>
      </div>
    </div>
  );
};

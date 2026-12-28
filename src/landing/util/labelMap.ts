/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Centralized Translation Dictionary (The Practice Copy Principle)
 * Maps between "Plain English Mode" (Consumer Front Door) and 
 * "Silicon Proof Mode" (Auditor / Red Team / CISO Engine Room).
 */

export type MentalModelMode = 'PLAIN_ENGLISH' | 'SILICON_PROOF';

export interface TermDefinition {
  siliconProof: string;
  plainEnglish: string;
  description: string;
  category: 'SAFETY' | 'STORAGE' | 'EXECUTION' | 'BUDGET' | 'BOND' | 'SECURITY';
}

export const LABEL_DICTIONARY: Record<string, TermDefinition> = {
  LAW_0: {
    siliconProof: "Law 0 · Strict ΔC ≡ $0.00 (CoW RAM Rollback)",
    plainEnglish: "Safety Status: 100% Protected (No Loss)",
    description: "Reassures the operator that unauthorized AI actions cannot damage files or drain funds.",
    category: "SAFETY",
  },
  VIRTUALDB_ROLLBACK: {
    siliconProof: "0.04 ms VirtualDB NVMe / WAL Reversal",
    plainEnglish: "Instant Undo (0.04 ms Practice Reset)",
    description: "Conveys that failed AI experiments vanish instantly without touching master data.",
    category: "STORAGE",
  },
  ATOMIC_ESTOP: {
    siliconProof: "0.005–0.051 ms SharedArrayBuffer ESTOP",
    plainEnglish: "Stop AI Actions (Emergency Pause)",
    description: "Provides a tangible, immediate physical brake pedal if an agent misbehaves.",
    category: "EXECUTION",
  },
  DAILY_SPEND_CAP: {
    siliconProof: "Daily Spend Cap Headroom ($230.00 USDC)",
    plainEnglish: "Amount Left to Spend Today: $230",
    description: "Translates smart contract quotas into a clear, everyday daily budget balance.",
    category: "BUDGET",
  },
  DUAL_TIER_BOND: {
    siliconProof: "Dual-Tier Bond (5/5/70/20 Slashing Split)",
    plainEnglish: "Security Deposit: $0 for Humans / $1k for Bots",
    description: "Clarifies that human developers never pay collateral; only external bots are bonded.",
    category: "BOND",
  },
  COMPILERS_AST: {
    siliconProof: "Compilers AST & Lexical Filter (< 3ms)",
    plainEnglish: "Code & Query Safety Checks",
    description: "Explains inbound and outbound payload inspection without compiler theory jargon.",
    category: "SECURITY",
  },
  SPATIAL_DECK: {
    siliconProof: "3D Spatial Flight Deck (WebGL2)",
    plainEnglish: "3D Visual Map (Shift+T) vs. Simple Dashboard",
    description: "Lets operators choose between a low-fatigue daily HUD and a spatial audit topology.",
    category: "EXECUTION",
  },
};

/**
 * Helper to retrieve a translated label according to the active mental model
 */
export function getLocalizedTerm(key: keyof typeof LABEL_DICTIONARY, mode: MentalModelMode): string {
  const item = LABEL_DICTIONARY[key];
  if (!item) return key as string;
  return mode === 'PLAIN_ENGLISH' ? item.plainEnglish : item.siliconProof;
}

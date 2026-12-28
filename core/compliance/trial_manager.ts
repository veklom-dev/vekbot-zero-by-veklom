/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ReverseTrialState {
  currentTier: 'PRO_STUDIO_REVERSE_TRIAL' | 'COMMUNITY_CORE_DOWNGRADED' | 'PRO_STUDIO_ACTIVATED';
  daysTotal: number;
  daysRemaining: number;
  turnsMax: number;
  turnsUsed: number;
  cloudTokensSavedDollars: number;
  destructiveActionsTrappedCount: number;
  trialExpiresAtUtc: string;
  isDowngraded: boolean;
  proFeatures: {
    sharedSecretlessProxies: boolean;
    fourDReplayViewer: boolean;
    teamPolicySync: boolean;
    localVirtualDbRollback: boolean;
    localCli: boolean;
    localOllama: boolean;
  };
}

export class ReverseTrialManager {
  private static readonly STORAGE_KEY = 'veklom_reverse_trial_v1';

  public static getInitialState(): ReverseTrialState {
    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const expiresAt = new Date(now + thirtyDaysMs).toISOString();

    return {
      currentTier: 'PRO_STUDIO_REVERSE_TRIAL',
      daysTotal: 30,
      daysRemaining: 23, // 7 days active in sprint
      turnsMax: 1000,
      turnsUsed: 342,
      cloudTokensSavedDollars: 2140.0,
      destructiveActionsTrappedCount: 3, // 3 schema drops trapped
      trialExpiresAtUtc: expiresAt,
      isDowngraded: false,
      proFeatures: {
        sharedSecretlessProxies: true,
        fourDReplayViewer: true,
        teamPolicySync: true,
        localVirtualDbRollback: true,
        localCli: true,
        localOllama: true,
      },
    };
  }

  public static loadState(): ReverseTrialState {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(this.STORAGE_KEY);
        if (stored) {
          return JSON.parse(stored);
        }
      }
    } catch {
      // Fallback
    }
    return this.getInitialState();
  }

  public static saveState(state: ReverseTrialState): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore in non-browser env
    }
  }

  public static recordTurn(state: ReverseTrialState, tokensSavedThisTurn: number = 7080): ReverseTrialState {
    const turnsUsed = state.turnsUsed + 1;
    // Calculation: $0.003 per 1k tokens saved
    const dollarsSaved = Number((state.cloudTokensSavedDollars + (tokensSavedThisTurn / 1000) * 0.003).toFixed(2));

    const isExhausted = turnsUsed >= state.turnsMax || state.daysRemaining <= 0;

    let currentTier = state.currentTier;
    let isDowngraded = state.isDowngraded;

    if (isExhausted && currentTier === 'PRO_STUDIO_REVERSE_TRIAL') {
      currentTier = 'COMMUNITY_CORE_DOWNGRADED';
      isDowngraded = true;
    }

    const updated: ReverseTrialState = {
      ...state,
      turnsUsed,
      cloudTokensSavedDollars: dollarsSaved,
      currentTier,
      isDowngraded,
      proFeatures: {
        ...state.proFeatures,
        sharedSecretlessProxies: !isDowngraded,
        fourDReplayViewer: !isDowngraded,
        teamPolicySync: !isDowngraded,
        // Crucial: Tier 1 ALWAYS retains local VirtualDB, local CLI, and local Ollama
        localVirtualDbRollback: true,
        localCli: true,
        localOllama: true,
      },
    };

    this.saveState(updated);
    return updated;
  }

  public static recordTrap(state: ReverseTrialState): ReverseTrialState {
    const updated = {
      ...state,
      destructiveActionsTrappedCount: state.destructiveActionsTrappedCount + 1,
    };
    this.saveState(updated);
    return updated;
  }
}

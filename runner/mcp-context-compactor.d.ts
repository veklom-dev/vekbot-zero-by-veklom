/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DAGNode {
  stateRoot: string;
  epoch: number;
  rawBytes: number;
  compressedBytes: number;
  compressionRatio: string;
  token58Hex: string;
  timestamp: number;
  resolutionLatencyUs: number;
  promptSlice515: string;
  vchipMatrix: Uint8Array;
  verified: boolean;
}

export interface CompactorMetrics {
  stateRoot: string;
  epoch: number;
  rawBytes: number;
  compressedBytes: number;
  compressionRatio: string;
  token58Hex: string;
  resolutionLatencyUs: number;
  promptSlice515: string;
  historyCount: number;
  vchipMatrix: Uint8Array;
}

export interface GraphQLResult {
  data?: any;
  errors?: Array<{ message: string; code?: string }>;
}

export declare function compactAgentContext(params?: {
  rawLogs?: string;
  rawBytes?: number;
  epoch?: number;
  sessionId?: string;
  agentPromptId?: string;
}): DAGNode;

export declare function executeGraphQL(query?: string, variables?: any): GraphQLResult;

export declare class MCPContextCompactor {
  getStateRoot(): string;
  getMetrics(): CompactorMetrics;
  triggerCompression(customLogs?: string | null): DAGNode;
  verify(isTampered?: boolean): GraphQLResult;
  queryTree(): GraphQLResult;
  subscribe(callback: (metrics: CompactorMetrics) => void): () => void;
  notify(): void;
}

export declare const compactorEngine: MCPContextCompactor;

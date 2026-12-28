/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * RUNTIME: Model Context Protocol (MCP) Drop-in Consequence Server
 * Standard MCP JSON-RPC 2.0 interface for Claude Code, Cursor, and OpenHands.
 * "Clamp, Don't Replace": Governs tool execution and database mutations without modifying agent code.
 */

import { VirtualDBDeltaStore } from '../virtualdb/delta_store.ts';
import { EstopQuorumController } from '../../vchip/quorum/estop.ts';
import {
  sanitizeConsequenceAmount,
  SpendClampEngine,
} from '../../core/invariants/spend_clamp.ts';
import { HornDlGuard } from '../primitives/index.ts';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export const VEKLOM_MCP_TOOLS: McpToolDefinition[] = [
  {
    name: 'veklom_evaluate_consequence',
    description: 'Evaluates proposed consequence before execution against spend headroom and monotonic epoch.',
    inputSchema: {
      type: 'object',
      properties: {
        operationType: { type: 'string', enum: ['DB_MUTATION', 'EXTERNAL_API', 'ACTUATOR'] },
        targetResource: { type: 'string' },
        proposedSpendMicroCents: { type: 'string' },
        leaseId: { type: 'string' },
      },
      required: ['operationType', 'targetResource'],
    },
  },
  {
    name: 'veklom_stage_delta',
    description: 'Stages a database mutation into the ephemeral VirtualDB delta bucket (base DB remains untouched).',
    inputSchema: {
      type: 'object',
      properties: {
        table: { type: 'string' },
        operation: { type: 'string', enum: ['INSERT', 'UPDATE', 'DELETE'] },
        key: { type: 'string' },
        payload: { type: 'object' },
      },
      required: ['table', 'operation', 'key'],
    },
  },
  {
    name: 'veklom_discard_session',
    description: 'Instant microsecond rollback: drops the delta bucket and restores pristine base snapshot (Strict ΔC ≡ 0).',
    inputSchema: { type: 'object', properties: { reason: { type: 'string' } } },
  },
  {
    name: 'veklom_trigger_estop',
    description: 'Hardware/software Emergency Stop (ESTOP): halts all agent workers in < 0.1 ms.',
    inputSchema: { type: 'object', properties: { reason: { type: 'string' } }, required: ['reason'] },
  },
];

const ALLOWED_OPERATIONS = new Set(['DB_MUTATION', 'EXTERNAL_API', 'ACTUATOR']);

export class VeklomMcpServer {
  private deltaStore: VirtualDBDeltaStore;
  private estop: EstopQuorumController;
  private spendClamp: SpendClampEngine;
  private readonly hornGuard: HornDlGuard;

  constructor(
    deltaStore: VirtualDBDeltaStore,
    estop: EstopQuorumController,
    spendClamp: SpendClampEngine = new SpendClampEngine(1000)
  ) {
    this.deltaStore = deltaStore;
    this.estop = estop;
    this.spendClamp = spendClamp;
    this.hornGuard = new HornDlGuard();
    this.hornGuard.addClause(
      ['ESTOP_CLEAR', 'HAS_LEASE', 'VALID_SPEND', 'KNOWN_OPERATION', 'KNOWN_TARGET'],
      'CONSEQUENCE_PERMITTED'
    );
    this.hornGuard.addClause(['ESTOP_HALTED'], 'FALSE');
    this.hornGuard.addClause(['INVALID_SPEND'], 'FALSE');
  }

  public handleRpcRequest(method: string, params: Record<string, unknown>): { result?: unknown; error?: unknown } {
    if (method === 'tools/list') {
      return { result: { tools: VEKLOM_MCP_TOOLS } };
    }

    if (method === 'tools/call') {
      const toolName = params.name as string;
      const args = (params.arguments as Record<string, unknown>) || {};

      if (toolName === 'veklom_evaluate_consequence') {
        return this.evaluateConsequence(args);
      }

      if (toolName === 'veklom_stage_delta') {
        this.estop.assertExecutionPermitted('mcp_stage_delta');
        this.deltaStore.beginSession();
        const delta = this.deltaStore.executeAgentMutation(
          args.table as string,
          args.operation as 'INSERT' | 'UPDATE' | 'DELETE',
          args.key as string,
          (args.payload as Record<string, unknown>) || null
        );
        return { result: { status: 'STAGED_IN_DELTA_OVERLAY', deltaId: delta.deltaId, baseProtected: true } };
      }

      if (toolName === 'veklom_discard_session') {
        this.deltaStore.discardSession();
        return { result: { status: 'DELTA_DROPPED_CLEAN', deltaC: '0', baseIntegrityVerified: true } };
      }

      if (toolName === 'veklom_trigger_estop') {
        this.estop.submitEstopVote({
          witnessId: 'mcp_client_operator',
          witnessRole: 'PHYSICAL_OPERATOR',
          clusterNodeId: 'node_mcp',
          timestamp: Date.now(),
          reason: (args.reason as string) || 'MANUAL_HALT',
          signatureHex: 'mcp_deadbeef',
        });
        return { result: { status: 'ESTOP_ENGAGED', epoch: this.estop.getState().activeEpoch } };
      }

      return { error: { code: -32601, message: `Method '${toolName}' not found` } };
    }

    return { error: { code: -32600, message: `Unsupported MCP method '${method}'` } };
  }

  private evaluateConsequence(args: Record<string, unknown>): { result: unknown } {
    const assertions: string[] = [];

    try {
      this.estop.assertExecutionPermitted('mcp_evaluate_consequence');
      assertions.push('ESTOP_CLEAR');
    } catch (err) {
      assertions.push('ESTOP_HALTED');
      const hornEntailment = this.hornGuard.entails(assertions, 'CONSEQUENCE_PERMITTED');
      return {
        result: {
          allowed: false,
          decision: 'DENY_FAIL_CLOSED',
          reason: (err as Error).message,
          deltaC: '0',
          hornEntailment,
          p5State: 'COMPLETED_FAILURE',
        },
      };
    }

    if (typeof args.operationType === 'string' && ALLOWED_OPERATIONS.has(args.operationType)) {
      assertions.push('KNOWN_OPERATION');
    }

    if (typeof args.targetResource === 'string' && args.targetResource.trim().length > 0) {
      assertions.push('KNOWN_TARGET');
    }

    if (typeof args.leaseId === 'string' && args.leaseId.trim().length > 0) {
      assertions.push('HAS_LEASE');
    }

    let proposedMicroCents = 0n;
    let spendFailureReason: string | undefined;
    if (args.proposedSpendMicroCents !== undefined) {
      try {
        const rawSpend = args.proposedSpendMicroCents;
        const normalizedInput =
          typeof rawSpend === 'string' && /^\d+$/.test(rawSpend.trim())
            ? BigInt(rawSpend.trim())
            : rawSpend;
        proposedMicroCents = sanitizeConsequenceAmount(normalizedInput, false);

        const clampState = this.spendClamp.getState();
        if (clampState.isClamped) {
          spendFailureReason = clampState.clampReason || 'SPEND_ENGINE_CLAMPED';
          assertions.push('INVALID_SPEND');
        } else if (proposedMicroCents > clampState.remainingHeadroomMicroCents) {
          spendFailureReason = `HEADROOM_EXCEEDED: proposed ${proposedMicroCents} exceeds remaining ${clampState.remainingHeadroomMicroCents}`;
          assertions.push('INVALID_SPEND');
        } else {
          assertions.push('VALID_SPEND');
        }
      } catch (err) {
        spendFailureReason = (err as Error).message;
        assertions.push('INVALID_SPEND');
      }
    }

    const hornEntailment = this.hornGuard.entails(assertions, 'CONSEQUENCE_PERMITTED');
    if (hornEntailment !== 'TRUE') {
      const reason =
        spendFailureReason ||
        (!assertions.includes('HAS_LEASE')
          ? 'MISSING_CAPABILITY_LEASE_ID'
          : hornEntailment === 'OPEN'
          ? 'OPEN_WORLD_MISSING_AUTHORIZATION_FACTS'
          : 'HORN_DL_CONSEQUENCE_DENIED');

      return {
        result: {
          allowed: false,
          decision: 'DENY_FAIL_CLOSED',
          reason,
          deltaC: '0',
          hornEntailment,
          p5State: 'COMPLETED_FAILURE',
        },
      };
    }

    return {
      result: {
        allowed: true,
        decision: 'ALLOW',
        leaseId: args.leaseId,
        approvedMicroCents: proposedMicroCents.toString(),
        hornEntailment,
        p5State: 'AUTHORIZED',
      },
    };
  }
}

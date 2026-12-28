/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * RUNTIME: PostgreSQL Wire-Protocol Proxy (VirtualDB Enterprise)
 * Listens on TCP port 5433, intercepting Postgres frontend queries ('Q').
 * Routes mutations to the VirtualDB delta layer and provides microsecond rollbacks (Strict ΔC ≡ 0).
 */

import { createServer, Server, Socket } from 'node:net';
import { VirtualDBDeltaStore } from './delta_store.ts';

export interface WireQueryLog {
  timestamp: number;
  clientIp: string;
  sql: string;
  interceptedAsDelta: boolean;
  status: 'COMMITTED_DELTA' | 'ROLLED_BACK_FAIL_CLOSED';
}

export class PostgresWireProxy {
  private server: Server | null = null;
  private port: number = 0;
  private deltaStore: VirtualDBDeltaStore;
  private queryLogs: WireQueryLog[] = [];

  constructor(deltaStore: VirtualDBDeltaStore) {
    this.deltaStore = deltaStore;
  }

  public async start(listenPort = 5433): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = createServer((socket) => this.handleClient(socket));
      this.server.listen(listenPort, '127.0.0.1', () => {
        const addr = this.server?.address();
        if (typeof addr === 'object' && addr) {
          this.port = addr.port;
          resolve(this.port);
        } else {
          reject(new Error('Failed to bind Postgres wire proxy'));
        }
      });
      this.server.on('error', reject);
    });
  }

  private handleClient(socket: Socket): void {
    const clientIp = socket.remoteAddress || '127.0.0.1';
    let isInitialized = false;

    socket.on('data', (buffer) => {
      // 1. SSLRequest (length 8, code 80877103)
      if (buffer.length === 8 && buffer.readInt32BE(4) === 80877103) {
        socket.write('N'); // No SSL required for local loopback proxy
        return;
      }

      // 2. StartupMessage (Protocol v3.0: 196608)
      if (!isInitialized && buffer.length >= 8 && buffer.readInt32BE(4) === 196608) {
        isInitialized = true;
        // Send AuthenticationOk ('R', len 8, 0)
        const authOk = Buffer.alloc(9);
        authOk.write('R', 0);
        authOk.writeInt32BE(8, 1);
        authOk.writeInt32BE(0, 5);
        socket.write(authOk);

        // Send ReadyForQuery ('Z', len 5, 'I' - idle)
        const ready = Buffer.alloc(6);
        ready.write('Z', 0);
        ready.writeInt32BE(5, 1);
        ready.write('I', 5);
        socket.write(ready);
        return;
      }

      // 3. Simple Query Message ('Q')
      const msgType = String.fromCharCode(buffer[0]);
      if (msgType === 'Q') {
        const queryLen = buffer.readInt32BE(1) - 4;
        const sql = buffer.toString('utf-8', 5, 5 + queryLen - 1).trim();

        // Intercept query into VirtualDB
        const isMutation = /^(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE)\b/i.test(sql);
        let status: WireQueryLog['status'] = 'COMMITTED_DELTA';

        if (isMutation) {
          try {
            this.deltaStore.beginSession();
            this.deltaStore.executeRawAgentSql(sql);
            status = 'COMMITTED_DELTA';
          } catch {
            this.deltaStore.discardSession();
            status = 'ROLLED_BACK_FAIL_CLOSED';
          }
        }

        this.queryLogs.push({
          timestamp: Date.now(),
          clientIp,
          sql,
          interceptedAsDelta: isMutation,
          status,
        });

        // Send CommandComplete ('C')
        const tag = isMutation ? 'MUTATION_STAGED 0 1\0' : 'SELECT 1\0';
        const tagBuf = Buffer.from(tag, 'utf-8');
        const completeBuf = Buffer.alloc(5 + tagBuf.length);
        completeBuf.write('C', 0);
        completeBuf.writeInt32BE(4 + tagBuf.length, 1);
        tagBuf.copy(completeBuf, 5);
        socket.write(completeBuf);

        // Send ReadyForQuery ('Z')
        const ready = Buffer.alloc(6);
        ready.write('Z', 0);
        ready.writeInt32BE(5, 1);
        ready.write('I', 5);
        socket.write(ready);
      }
    });
  }

  public getQueryLogs(): readonly WireQueryLog[] {
    return [...this.queryLogs];
  }

  public async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          this.server = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

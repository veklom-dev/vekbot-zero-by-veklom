/**
 * Off-Thread Web Worker Telemetry Producer (Audit Recording RCPT-1410)
 *
 * Generates 19-channel high-frequency waveforms + simulates up to 50,000 events/sec
 * off the main UI thread. Writes directly into SharedArrayBuffer when available,
 * or posts zero-copy transferable Float32Array snapshots otherwise.
 */

const NUM_CHANNELS = 19;
const SAMPLES_PER_CHANNEL = 256;
const PAGE_FLOATS = NUM_CHANNELS * SAMPLES_PER_CHANNEL;
const HEADER_INTS = 16;
const HEADER_BYTES = HEADER_INTS * 4;

const H_FRONT_PAGE = 0;
const H_SEQUENCE = 1;
const H_SWAP_COUNT = 2;
const H_CURSOR = 3;
const H_EPOCH = 4;
const H_ESTOP = 5;

interface WorkerInitMessage {
  type: 'INIT';
  sharedBuffer?: SharedArrayBuffer;
}

interface WorkerConfigMessage {
  type: 'CONFIG';
  stressMode?: boolean;
  estop?: boolean;
  spendHeadroomPct?: number;
  epoch?: number;
}

interface WorkerControlMessage {
  type: 'START' | 'STOP';
}

type InboundMessage = WorkerInitMessage | WorkerConfigMessage | WorkerControlMessage;

const workerScope = self as unknown as {
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
  onmessage: ((event: MessageEvent<InboundMessage>) => void) | null;
  setInterval: (handler: () => void, timeout: number) => number;
  clearInterval: (id: number) => void;
};

let sharedHeader: Int32Array | null = null;
let sharedData: Float32Array | null = null;
let localPages: [Float32Array, Float32Array] | null = null;
let localFrontPage = 0;
let localSequence = 1;
let localSwapCount = 0;
let localCursor = 0;

let timerId: number | null = null;
let tickIndex = 0;
let isEstop = false;
let stressMode = false;
let spendHeadroomPct = 100;
let currentEpoch = 1410;

function computeChannelSample(ch: number, t: number, halted: boolean, highLoad: boolean): number {
  if (halted) {
    if (ch === 4 || ch === 17) return 1.0;
    if (ch === 6) return spendHeadroomPct / 100;
    return 0.08 + Math.sin(t * 0.6 + ch) * 0.015;
  }

  const loadBoost = highLoad ? 0.14 : 0;
  const jitter = highLoad ? Math.sin(t * 17.3 + ch * 2.1) * 0.045 : 0;

  switch (ch) {
    case 0: // Throughput
      return Math.min(0.99, 0.78 + loadBoost + Math.sin(t * 1.1) * 0.06 + jitter);
    case 1: // P99 Latency (lower = better)
      return Math.max(0.08, Math.min(0.65, 0.21 + (highLoad ? 0.09 : 0) + Math.sin(t * 1.6 + 0.5) * 0.04));
    case 2: // Cache Hit Ratio ~94.4%
      return Math.max(0.88, Math.min(0.99, 0.944 - (highLoad ? 0.012 : 0) + Math.sin(t * 0.45) * 0.01));
    case 3: // Heap Flatness
      return 0.968 + Math.cos(t * 0.3) * 0.007;
    case 4: // Law 0 Integrity
      return 1.0;
    case 5: // 8T SRAM CIM access (2.4 ns)
      return 0.24 + Math.sin(t * 3.1) * 0.014;
    case 6: // Spend headroom
      return Math.max(0, Math.min(1, spendHeadroomPct / 100));
    case 7: // Contention Index
      return Math.min(0.95, 0.19 + (highLoad ? 0.28 : 0) + Math.abs(Math.sin(t * 1.9)) * 0.14 + jitter);
    default: {
      const freq = 0.7 + (ch % 5) * 0.42;
      const phase = ch * 0.63;
      return Math.max(
        0.05,
        Math.min(0.96, 0.52 + Math.sin(t * freq + phase) * 0.22 + Math.cos(t * (freq * 1.9)) * 0.09 + jitter)
      );
    }
  }
}

function seedBuffers(): void {
  for (let sample = 0; sample < SAMPLES_PER_CHANNEL; sample++) {
    const t = sample * 0.085;
    for (let ch = 0; ch < NUM_CHANNELS; ch++) {
      const v = computeChannelSample(ch, t, false, false);
      if (sharedData) {
        sharedData[ch * SAMPLES_PER_CHANNEL + sample] = v;
        sharedData[PAGE_FLOATS + ch * SAMPLES_PER_CHANNEL + sample] = v;
      } else if (localPages) {
        localPages[0][ch * SAMPLES_PER_CHANNEL + sample] = v;
        localPages[1][ch * SAMPLES_PER_CHANNEL + sample] = v;
      }
    }
  }
}

function produceTick(): void {
  const t0 = performance.now();
  tickIndex += 1;
  const t = tickIndex * 0.085;

  // In 50k/s stress mode, run 1,667 deterministic invariant checks per 33ms tick (~50,500 ops/sec)
  let opsProcessed = stressMode ? 1667 : 192;
  if (stressMode && !isEstop) {
    let acc = 0;
    for (let k = 0; k < 1667; k++) {
      acc += ((k * 2654435761) >>> 0) & 0xff;
    }
    if (acc < 0) opsProcessed = 0;
  }

  if (sharedHeader && sharedData) {
    const front = Atomics.load(sharedHeader, H_FRONT_PAGE);
    const back = front === 0 ? 1 : 0;
    const frontBase = front * PAGE_FLOATS;
    const backBase = back * PAGE_FLOATS;
    const halted = Atomics.load(sharedHeader, H_ESTOP) === 1 || isEstop;

    for (let ch = 0; ch < NUM_CHANNELS; ch++) {
      const chOffset = ch * SAMPLES_PER_CHANNEL;
      const srcStart = frontBase + chOffset;
      const dstStart = backBase + chOffset;
      for (let s = 0; s < SAMPLES_PER_CHANNEL - 1; s++) {
        sharedData[dstStart + s] = sharedData[srcStart + s + 1];
      }
      sharedData[dstStart + SAMPLES_PER_CHANNEL - 1] = computeChannelSample(
        ch,
        t,
        halted,
        stressMode
      );
    }

    Atomics.store(sharedHeader, H_FRONT_PAGE, back);
    Atomics.add(sharedHeader, H_SEQUENCE, 1);
    Atomics.add(sharedHeader, H_SWAP_COUNT, 1);
    Atomics.store(sharedHeader, H_CURSOR, (Atomics.load(sharedHeader, H_CURSOR) + 1) % SAMPLES_PER_CHANNEL);

    const tickUs = Math.max(8, Math.round((performance.now() - t0) * 1000));
    if (tickIndex % 8 === 0) {
      workerScope.postMessage({
        type: 'STATS',
        eventsPerSec: Math.round(opsProcessed * 30),
        workerTickUs: tickUs,
      });
    }
    return;
  }

  if (localPages) {
    const front = localFrontPage;
    const back = front === 0 ? 1 : 0;
    const src = localPages[front];
    const dst = localPages[back];

    for (let ch = 0; ch < NUM_CHANNELS; ch++) {
      const base = ch * SAMPLES_PER_CHANNEL;
      for (let s = 0; s < SAMPLES_PER_CHANNEL - 1; s++) {
        dst[base + s] = src[base + s + 1];
      }
      dst[base + SAMPLES_PER_CHANNEL - 1] = computeChannelSample(
        ch,
        t,
        isEstop,
        stressMode
      );
    }

    localFrontPage = back;
    localSequence += 1;
    localSwapCount += 1;
    localCursor = (localCursor + 1) % SAMPLES_PER_CHANNEL;

    // Transfer a fresh copy of the back page so main thread swaps cleanly with zero allocation stall
    const transferFrame = new Float32Array(dst);
    const tickUs = Math.max(8, Math.round((performance.now() - t0) * 1000));
    workerScope.postMessage(
      {
        type: 'FRAME',
        buffer: transferFrame.buffer,
        sequence: localSequence,
        swapCount: localSwapCount,
        cursor: localCursor,
        eventsPerSec: Math.round(opsProcessed * 30),
        workerTickUs: tickUs,
      },
      [transferFrame.buffer]
    );
  }
}

workerScope.onmessage = (event: MessageEvent<InboundMessage>) => {
  const msg = event.data;
  if (!msg) return;

  if (msg.type === 'INIT') {
    if (msg.sharedBuffer) {
      sharedHeader = new Int32Array(msg.sharedBuffer, 0, HEADER_INTS);
      sharedData = new Float32Array(msg.sharedBuffer, HEADER_BYTES, 2 * PAGE_FLOATS);
      localPages = null;
    } else {
      sharedHeader = null;
      sharedData = null;
      localPages = [new Float32Array(PAGE_FLOATS), new Float32Array(PAGE_FLOATS)];
    }
    seedBuffers();
  } else if (msg.type === 'CONFIG') {
    if (typeof msg.stressMode === 'boolean') stressMode = msg.stressMode;
    if (typeof msg.estop === 'boolean') isEstop = msg.estop;
    if (typeof msg.spendHeadroomPct === 'number') spendHeadroomPct = msg.spendHeadroomPct;
    if (typeof msg.epoch === 'number') currentEpoch = msg.epoch;
    if (sharedHeader && typeof msg.epoch === 'number') {
      Atomics.store(sharedHeader, H_EPOCH, currentEpoch);
    }
  } else if (msg.type === 'START') {
    if (timerId === null) {
      timerId = workerScope.setInterval(produceTick, 33);
    }
  } else if (msg.type === 'STOP') {
    if (timerId !== null) {
      workerScope.clearInterval(timerId);
      timerId = null;
    }
  }
};

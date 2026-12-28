export type DraftingThemeId =
  | 'clean-obsidian'
  | 'drafting-green'
  | 'midnight-slate'
  | 'blueprint-steel';

export type InkColorId =
  | 'chalk-white'
  | 'ocean-blue'
  | 'warm-gold'
  | 'mint-green'
  | 'bright-pink';

export type WorkspaceMode = 'WATCH' | 'STUDIO';
export type StageTool = 'SELECT' | 'DRAW';
export type AuthorityZone = 'ZONE_1_LOCKED' | 'ZONE_2_BOUNDED' | 'ZONE_3_STUDIO';
export type RoleTier = 'TIER_1_TRIAGE' | 'TIER_2_SPECIALIST' | 'TIER_3_SIGNOFF';
export type VerticalPackId = 'PAYMENT_RAILS' | 'SRE_NIGHT_WATCH' | 'AI_WORKER_FLEET';

export type CapsuleKind =
  | 'admin_estop'
  | 'ripple_field'
  | 'frequency_manifold'
  | 'stability_shape'
  | 'sovereign_perimeter'
  | 'zerocopy_bus'
  | 'follow_the_sun'
  | 'safety_board';

export interface CapsuleInstance {
  id: string;
  kind: CapsuleKind;
  title: string;
  subtitle: string;
  zone: AuthorityZone;
  x: number;
  y: number;
  width: number;
  height: number;
  slotView: 'A' | 'B';
  minimized: boolean;
  /** Shared zero-copy binary channel slot index; clones share the exact same slot */
  busChannelSlot: number;
  isClone?: boolean;
}

export interface OrthogonalBusLink {
  id: string;
  fromId: string;
  toId: string;
  color: string;
  label: string;
}

export interface InkStroke {
  id: string;
  color: string;
  points: Array<{ x: number; y: number }>;
}

export interface AuditLogEntry {
  id: string;
  epoch: number;
  timestamp: number;
  action: string;
  detail: string;
  outcome: 'ALLOWED' | 'BLOCKED' | 'ESTOP' | 'UNDO' | 'RELAY';
  provenance: string;
}

export interface FactoryBlueprintJSON {
  version: 'veklom-command-factory/1.0';
  exportedAt: string;
  theme: DraftingThemeId;
  ink: InkColorId;
  mode: WorkspaceMode;
  roleTier: RoleTier;
  verticalPack: VerticalPackId;
  capsules: CapsuleInstance[];
  links: OrthogonalBusLink[];
  strokes: InkStroke[];
}

export const DRAFTING_THEMES: Record<
  DraftingThemeId,
  {
    id: DraftingThemeId;
    label: string;
    className: string;
    swatch: string;
    accent: string;
    gridHint: string;
  }
> = {
  'clean-obsidian': {
    id: 'clean-obsidian',
    label: 'Clean Obsidian',
    className: 'stage-clean-obsidian',
    swatch: '#181a1f',
    accent: '#f8fafc',
    gridHint: 'Monochrome Ripple Surface',
  },
  'drafting-green': {
    id: 'drafting-green',
    label: 'Drafting Green',
    className: 'stage-drafting-green',
    swatch: '#0b2b22',
    accent: '#34d399',
    gridHint: 'Architectural Mat',
  },
  'midnight-slate': {
    id: 'midnight-slate',
    label: 'Midnight Slate',
    className: 'stage-midnight-slate',
    swatch: '#111b31',
    accent: '#38bdf8',
    gridHint: 'High-Contrast Operations',
  },
  'blueprint-steel': {
    id: 'blueprint-steel',
    label: 'Blueprint Steel',
    className: 'stage-blueprint-steel',
    swatch: '#0c2342',
    accent: '#7dd3fc',
    gridHint: 'Engineering Schematic',
  },
};

export const INK_PALETTE: Record<
  InkColorId,
  { id: InkColorId; label: string; hex: string }
> = {
  'chalk-white': { id: 'chalk-white', label: 'Chalk White', hex: '#F8FAFC' },
  'ocean-blue': { id: 'ocean-blue', label: 'Ocean Blue', hex: '#38BDF8' },
  'warm-gold': { id: 'warm-gold', label: 'Warm Gold', hex: '#FBBF24' },
  'mint-green': { id: 'mint-green', label: 'Mint Green', hex: '#34D399' },
  'bright-pink': { id: 'bright-pink', label: 'Bright Pink', hex: '#F472B6' },
};

export const ROLE_TIERS: Record<
  RoleTier,
  {
    id: RoleTier;
    label: string;
    shortLabel: string;
    shiftHours: string;
    authoritySummary: string;
  }
> = {
  TIER_1_TRIAGE: {
    id: 'TIER_1_TRIAGE',
    label: 'Tier 1 Triage Operator',
    shortLabel: 'Tier 1 Triage',
    shiftHours: '4h Shift',
    authoritySummary: 'Observe ripples, annotate incidents, and trigger ESTOP.',
  },
  TIER_2_SPECIALIST: {
    id: 'TIER_2_SPECIALIST',
    label: 'Tier 2 Cross-System Specialist',
    shortLabel: 'Tier 2 Specialist',
    shiftHours: '5h Shift',
    authoritySummary: 'Rewire orthogonal buses, replay ripple windows, and clone telemetry slots.',
  },
  TIER_3_SIGNOFF: {
    id: 'TIER_3_SIGNOFF',
    label: 'Tier 3 Critical Sign-Off',
    shortLabel: 'Tier 3 Sign-Off',
    shiftHours: '6h Max Shift',
    authoritySummary: 'Full Studio mode, JSON blueprint authority, and spend-clamp overrides.',
  },
};

export const VERTICAL_PACKS: Record<
  VerticalPackId,
  {
    id: VerticalPackId;
    label: string;
    description: string;
    recommendedTheme: DraftingThemeId;
    defaultCapsules: CapsuleKind[];
  }
> = {
  PAYMENT_RAILS: {
    id: 'PAYMENT_RAILS',
    label: 'Payment Rails Control',
    description: 'Live ripple money-flow tracking, spend headroom clamp, and public Zero-Loss Safety Board.',
    recommendedTheme: 'clean-obsidian',
    defaultCapsules: [
      'ripple_field',
      'admin_estop',
      'frequency_manifold',
      'zerocopy_bus',
      'follow_the_sun',
      'safety_board',
    ],
  },
  SRE_NIGHT_WATCH: {
    id: 'SRE_NIGHT_WATCH',
    label: 'SRE Over-Night Watch',
    description: 'High-frequency contention manifold, 5-axis stability shape, and 4-hour Follow-the-Sun relay.',
    recommendedTheme: 'midnight-slate',
    defaultCapsules: [
      'frequency_manifold',
      'stability_shape',
      'admin_estop',
      'ripple_field',
      'follow_the_sun',
      'safety_board',
    ],
  },
  AI_WORKER_FLEET: {
    id: 'AI_WORKER_FLEET',
    label: 'AI Worker Fleet Command',
    description: 'Autonomous agent consequence footprints, IEEE 2874 sovereign perimeter, and Law 0 Safety Board.',
    recommendedTheme: 'drafting-green',
    defaultCapsules: [
      'ripple_field',
      'sovereign_perimeter',
      'admin_estop',
      'safety_board',
      'zerocopy_bus',
      'follow_the_sun',
    ],
  },
};

export interface CapsuleCatalogEntry {
  kind: CapsuleKind;
  title: string;
  subtitle: string;
  zone: AuthorityZone;
  defaultWidth: number;
  defaultHeight: number;
  defaultChannel: number;
  description: string;
}

export const CAPSULE_CATALOG: Record<CapsuleKind, CapsuleCatalogEntry> = {
  ripple_field: {
    kind: 'ripple_field',
    title: 'Ripple Consequence Field',
    subtitle: 'Real-Time Footprint & Replay Surface',
    zone: 'ZONE_2_BOUNDED',
    defaultWidth: 420,
    defaultHeight: 320,
    defaultChannel: 16,
    description: 'Monochrome spatial ripple canvas showing real-time event footprints and scrubbable replay waves.',
  },
  admin_estop: {
    kind: 'admin_estop',
    title: 'Consequence Clamp & ESTOP',
    subtitle: 'Zone 1 Hard-Locked Authority',
    zone: 'ZONE_1_LOCKED',
    defaultWidth: 350,
    defaultHeight: 320,
    defaultChannel: 6,
    description: 'Admin-pinned spend headroom, confidence provenance (Art. 14), 1-tap ESTOP, and 0.04 ms VirtualDB Undo.',
  },
  frequency_manifold: {
    kind: 'frequency_manifold',
    title: 'Frequency & Contention Manifold',
    subtitle: 'LTTB Zero-Copy Telemetry Scope',
    zone: 'ZONE_2_BOUNDED',
    defaultWidth: 380,
    defaultHeight: 320,
    defaultChannel: 0,
    description: 'Direct Float32Array double-buffered waveform reader with Largest-Triangle-Three-Buckets downsampling.',
  },
  stability_shape: {
    kind: 'stability_shape',
    title: '5-Axis Stability Manifold',
    subtitle: 'Throughput · P99 · 94.4% Cache · Law 0',
    zone: 'ZONE_2_BOUNDED',
    defaultWidth: 360,
    defaultHeight: 268,
    defaultChannel: 2,
    description: 'Live 5-axis geometric equilibrium radar continuously reading binary memory slots.',
  },
  sovereign_perimeter: {
    kind: 'sovereign_perimeter',
    title: 'Sovereign Perimeter & 8T SRAM',
    subtitle: 'IEEE 2874 · ML-KEM-1024 · 2.4 ns CIM',
    zone: 'ZONE_2_BOUNDED',
    defaultWidth: 370,
    defaultHeight: 268,
    defaultChannel: 5,
    description: 'Cryptographic silicon envelope and on-chain settlement gate status (VeklomAuthorityGate.sol).',
  },
  zerocopy_bus: {
    kind: 'zerocopy_bus',
    title: 'Zero-Copy SAB Bus (RCPT-1410)',
    subtitle: 'Double-Buffered SPSC & /metrics',
    zone: 'ZONE_3_STUDIO',
    defaultWidth: 375,
    defaultHeight: 268,
    defaultChannel: 8,
    description: 'Audit Recording RCPT-1410 telemetry: atomic sequence counter, 0% tearing, and live Prometheus metrics.',
  },
  follow_the_sun: {
    kind: 'follow_the_sun',
    title: 'Follow-the-Sun Relay & Tiers',
    subtitle: '4–6h APAC · EMEA · AMER Handover',
    zone: 'ZONE_3_STUDIO',
    defaultWidth: 380,
    defaultHeight: 268,
    defaultChannel: 18,
    description: '4–6 hour cognitive-safe shift relay countdown, instant handover digest, and simulator tier credentials.',
  },
  safety_board: {
    kind: 'safety_board',
    title: 'Law 0 Zero-Loss Safety Board',
    subtitle: 'Public Proof · 54/54 Tests · Base L2',
    zone: 'ZONE_2_BOUNDED',
    defaultWidth: 380,
    defaultHeight: 268,
    defaultChannel: 4,
    description: 'Transparent jobsite-style safety counter recording consecutive zero-loss days, live capital protected, 20-vector proofs, and signed on-chain receipts.',
  },
};

export function buildPackLayout(
  packId: VerticalPackId,
  stageWidth: number
): { capsules: CapsuleInstance[]; links: OrthogonalBusLink[] } {
  const pack = VERTICAL_PACKS[packId];
  const usableW = Math.max(1180, stageWidth);
  const gap = 28;

  const capsules: CapsuleInstance[] = [];
  const topKinds = pack.defaultCapsules.slice(0, 3);
  const bottomKinds = pack.defaultCapsules.slice(3, 6);

  let cursorX = 28;
  const topY = 24;
  for (let i = 0; i < topKinds.length; i++) {
    const spec = CAPSULE_CATALOG[topKinds[i]];
    const w = Math.min(spec.defaultWidth, Math.floor((usableW - 56 - gap * 2) / 3));
    const width = Math.max(330, w);
    capsules.push({
      id: `cap_${spec.kind}_main`,
      kind: spec.kind,
      title: spec.title,
      subtitle: spec.subtitle,
      zone: spec.zone,
      x: cursorX,
      y: topY,
      width,
      height: spec.defaultHeight,
      slotView: 'A',
      minimized: false,
      busChannelSlot: spec.defaultChannel,
    });
    cursorX += width + gap;
  }

  let bottomX = 28;
  const bottomY = topY + 348;
  for (let i = 0; i < bottomKinds.length; i++) {
    const spec = CAPSULE_CATALOG[bottomKinds[i]];
    const w = Math.min(spec.defaultWidth, Math.floor((usableW - 56 - gap * 2) / 3));
    const width = Math.max(330, w);
    capsules.push({
      id: `cap_${spec.kind}_main`,
      kind: spec.kind,
      title: spec.title,
      subtitle: spec.subtitle,
      zone: spec.zone,
      x: bottomX,
      y: bottomY,
      width,
      height: spec.defaultHeight,
      slotView: 'A',
      minimized: false,
      busChannelSlot: spec.defaultChannel,
    });
    bottomX += width + gap;
  }

  const links: OrthogonalBusLink[] = [];
  if (capsules.length >= 2) {
    links.push({
      id: `bus_${capsules[0].id}_${capsules[1].id}`,
      fromId: capsules[0].id,
      toId: capsules[1].id,
      color: '#f8fafc',
      label: 'ZERO-COPY BUS',
    });
  }
  if (capsules.length >= 3) {
    links.push({
      id: `bus_${capsules[1].id}_${capsules[2].id}`,
      fromId: capsules[1].id,
      toId: capsules[2].id,
      color: '#38bdf8',
      label: 'LTTB TELEMETRY',
    });
  }
  if (capsules.length >= 5) {
    links.push({
      id: `bus_${capsules[3].id}_${capsules[4].id}`,
      fromId: capsules[3].id,
      toId: capsules[4].id,
      color: '#34d399',
      label: 'RCPT-1410 SYNC',
    });
  }

  return { capsules, links };
}

export function validateBlueprintJSON(raw: unknown): FactoryBlueprintJSON | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 'veklom-command-factory/1.0') return null;
  if (!Array.isArray(obj.capsules) || !Array.isArray(obj.links)) return null;

  const validThemes = new Set<string>(Object.keys(DRAFTING_THEMES));
  const validInks = new Set<string>(Object.keys(INK_PALETTE));
  const validKinds = new Set<string>(Object.keys(CAPSULE_CATALOG));

  if (typeof obj.theme !== 'string' || !validThemes.has(obj.theme)) return null;
  if (typeof obj.ink !== 'string' || !validInks.has(obj.ink)) return null;

  const capsules: CapsuleInstance[] = [];
  for (const item of obj.capsules) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    if (
      typeof c.id === 'string' &&
      typeof c.kind === 'string' &&
      validKinds.has(c.kind) &&
      typeof c.x === 'number' &&
      typeof c.y === 'number'
    ) {
      const spec = CAPSULE_CATALOG[c.kind as CapsuleKind];
      capsules.push({
        id: c.id.slice(0, 64),
        kind: c.kind as CapsuleKind,
        title: typeof c.title === 'string' ? c.title.slice(0, 80) : spec.title,
        subtitle: typeof c.subtitle === 'string' ? c.subtitle.slice(0, 96) : spec.subtitle,
        zone: spec.zone, // Always enforce canonical Zone 1 lock from catalog
        x: Math.max(0, Math.min(2400, c.x)),
        y: Math.max(0, Math.min(1800, c.y)),
        width: typeof c.width === 'number' ? Math.max(260, Math.min(680, c.width)) : spec.defaultWidth,
        height: typeof c.height === 'number' ? Math.max(180, Math.min(540, c.height)) : spec.defaultHeight,
        slotView: c.slotView === 'B' ? 'B' : 'A',
        minimized: spec.zone === 'ZONE_1_LOCKED' ? false : Boolean(c.minimized),
        busChannelSlot:
          typeof c.busChannelSlot === 'number'
            ? Math.max(0, Math.min(18, Math.floor(c.busChannelSlot)))
            : spec.defaultChannel,
        isClone: Boolean(c.isClone),
      });
    }
  }

  // Enforce Zone 1 Admin-Pinned capsule invariant even on imported JSON blueprints
  if (!capsules.some((c) => c.kind === 'admin_estop')) {
    const spec = CAPSULE_CATALOG.admin_estop;
    capsules.push({
      id: 'cap_admin_estop_locked',
      kind: 'admin_estop',
      title: spec.title,
      subtitle: spec.subtitle,
      zone: 'ZONE_1_LOCKED',
      x: 460,
      y: 24,
      width: spec.defaultWidth,
      height: spec.defaultHeight,
      slotView: 'A',
      minimized: false,
      busChannelSlot: spec.defaultChannel,
    });
  }

  const validIds = new Set(capsules.map((c) => c.id));
  const links: OrthogonalBusLink[] = [];
  for (const item of obj.links) {
    if (!item || typeof item !== 'object') continue;
    const l = item as Record<string, unknown>;
    if (
      typeof l.id === 'string' &&
      typeof l.fromId === 'string' &&
      typeof l.toId === 'string' &&
      validIds.has(l.fromId) &&
      validIds.has(l.toId) &&
      l.fromId !== l.toId
    ) {
      links.push({
        id: l.id.slice(0, 64),
        fromId: l.fromId,
        toId: l.toId,
        color: typeof l.color === 'string' ? l.color.slice(0, 24) : '#f8fafc',
        label: typeof l.label === 'string' ? l.label.slice(0, 32) : 'BUS LINK',
      });
    }
  }

  const strokes: InkStroke[] = [];
  if (Array.isArray(obj.strokes)) {
    for (const s of obj.strokes.slice(0, 80)) {
      if (!s || typeof s !== 'object') continue;
      const st = s as Record<string, unknown>;
      if (typeof st.id === 'string' && typeof st.color === 'string' && Array.isArray(st.points)) {
        const pts = st.points
          .filter(
            (p): p is { x: number; y: number } =>
              Boolean(p && typeof p === 'object' && typeof (p as { x?: unknown }).x === 'number' && typeof (p as { y?: unknown }).y === 'number')
          )
          .slice(0, 400);
        if (pts.length >= 2) {
          strokes.push({ id: st.id.slice(0, 48), color: st.color.slice(0, 24), points: pts });
        }
      }
    }
  }

  return {
    version: 'veklom-command-factory/1.0',
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    theme: obj.theme as DraftingThemeId,
    ink: obj.ink as InkColorId,
    mode: obj.mode === 'STUDIO' ? 'STUDIO' : 'WATCH',
    roleTier:
      obj.roleTier === 'TIER_1_TRIAGE' ||
      obj.roleTier === 'TIER_2_SPECIALIST' ||
      obj.roleTier === 'TIER_3_SIGNOFF'
        ? obj.roleTier
        : 'TIER_2_SPECIALIST',
    verticalPack:
      obj.verticalPack === 'SRE_NIGHT_WATCH' ||
      obj.verticalPack === 'AI_WORKER_FLEET' ||
      obj.verticalPack === 'PAYMENT_RAILS'
        ? obj.verticalPack
        : 'PAYMENT_RAILS',
    capsules,
    links,
    strokes,
  };
}

export function autoArrangeCapsules(
  capsules: CapsuleInstance[],
  stageWidth: number
): CapsuleInstance[] {
  const cols = stageWidth >= 1150 ? 3 : 2;
  const gap = 24;
  const colWidth = Math.max(330, Math.floor((Math.max(1080, stageWidth) - 56 - gap * (cols - 1)) / cols));
  const rowHeights: number[] = [];

  capsules.forEach((cap, idx) => {
    const row = Math.floor(idx / cols);
    const h = cap.minimized ? 56 : cap.height;
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, h);
  });

  return capsules.map((cap, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    let y = 24;
    for (let r = 0; r < row; r++) {
      y += (rowHeights[r] ?? 300) + gap;
    }
    const x = 28 + col * (colWidth + gap);
    return {
      ...cap,
      x: Math.round(x / 20) * 20,
      y: Math.round(y / 20) * 20,
      width: colWidth,
    };
  });
}

export function encodeBlueprintToHash(blueprint: FactoryBlueprintJSON): string {
  // Omit strokes if huge so URL stays compact and fast
  const compact: FactoryBlueprintJSON = {
    ...blueprint,
    strokes: blueprint.strokes.slice(0, 12),
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const b64url = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#bp=${b64url}`;
}

export function decodeBlueprintFromHash(hash: string): FactoryBlueprintJSON | null {
  try {
    if (!hash.startsWith('#bp=')) return null;
    const raw = hash.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
    const bin = atob(raw + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return validateBlueprintJSON(JSON.parse(json));
  } catch {
    return null;
  }
}

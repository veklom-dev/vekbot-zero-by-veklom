import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CopyPlus,
  Download,
  Eraser,
  FlipHorizontal2,
  Grid2x2,
  LayoutGrid,
  Lock,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  CAPSULE_CATALOG,
  CapsuleInstance,
  CapsuleKind,
  DRAFTING_THEMES,
  DraftingThemeId,
  INK_PALETTE,
  InkColorId,
  InkStroke,
  OrthogonalBusLink,
  StageTool,
  WorkspaceMode,
} from './types.ts';
import { buildPencilCursorCss } from './pencilCursor.ts';
import { CapsuleCard } from './CapsuleCard.tsx';
import { CapsuleActionContext } from './CapsuleVisuals.tsx';

interface CommandFactoryStageProps {
  theme: DraftingThemeId;
  ink: InkColorId;
  mode: WorkspaceMode;
  zoom: number;
  capsules: CapsuleInstance[];
  links: OrthogonalBusLink[];
  strokes: InkStroke[];
  ctx: CapsuleActionContext;
  onChangeTheme: (theme: DraftingThemeId) => void;
  onChangeInk: (ink: InkColorId) => void;
  onChangeMode: (mode: WorkspaceMode) => void;
  onChangeZoom: (zoom: number) => void;
  onUpdateCapsules: React.Dispatch<React.SetStateAction<CapsuleInstance[]>>;
  onUpdateLinks: React.Dispatch<React.SetStateAction<OrthogonalBusLink[]>>;
  onUpdateStrokes: React.Dispatch<React.SetStateAction<InkStroke[]>>;
  onAutoAlign: () => void;
  onResetLayout: () => void;
  onOpenBlueprints: () => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  targetCapsuleId: string | null;
}

const GRID_SNAP = 20;

function getCapsuleRect(c: CapsuleInstance) {
  const h = c.minimized ? 48 : c.height;
  return {
    left: c.x,
    top: c.y,
    right: c.x + c.width,
    bottom: c.y + h,
    cx: c.x + c.width / 2,
    cy: c.y + h / 2,
    width: c.width,
    height: h,
  };
}

function computeEdgeDistance(a: CapsuleInstance, b: CapsuleInstance): number {
  const ra = getCapsuleRect(a);
  const rb = getCapsuleRect(b);
  const dx = Math.max(0, rb.left - ra.right, ra.left - rb.right);
  const dy = Math.max(0, rb.top - ra.bottom, ra.top - rb.bottom);
  return Math.hypot(dx, dy);
}

function computeOrthogonalPath(
  from: CapsuleInstance,
  to: CapsuleInstance
): { d: string; midX: number; midY: number } {
  const a = getCapsuleRect(from);
  const b = getCapsuleRect(to);

  const aIsLeft = a.cx <= b.cx;
  const startX = aIsLeft ? a.right : a.left;
  const startY = a.cy;
  const endX = aIsLeft ? b.left : b.right;
  const endY = b.cy;

  const horizontalGap = Math.abs(endX - startX);
  let midX = (startX + endX) / 2;
  if (horizontalGap < 28) {
    midX = aIsLeft ? Math.max(a.right, b.right) + 28 : Math.min(a.left, b.left) - 28;
  }

  const d = `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${endY} L ${endX} ${endY}`;
  return { d, midX, midY: (startY + endY) / 2 };
}

function pointsToSvgPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(1)} ${points[i].y.toFixed(1)}`;
  }
  return d;
}

export const CommandFactoryStage: React.FC<CommandFactoryStageProps> = ({
  theme,
  ink,
  mode,
  zoom,
  capsules,
  links,
  strokes,
  ctx,
  onChangeTheme,
  onChangeInk,
  onChangeMode,
  onChangeZoom,
  onUpdateCapsules,
  onUpdateLinks,
  onUpdateStrokes,
  onAutoAlign,
  onResetLayout,
  onOpenBlueprints,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stageTool, setStageTool] = useState<StageTool>('SELECT');
  const [selectedCapsuleId, setSelectedCapsuleId] = useState<string | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState<boolean>(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Move, Resize, Snap Guides, Proximity Wire, Manual Wire, Active Ink
  const [draggingMove, setDraggingMove] = useState<{
    capsuleId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [draggingResize, setDraggingResize] = useState<{
    capsuleId: string;
    startClientX: number;
    startClientY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const [alignGuides, setAlignGuides] = useState<{ x: number | null; y: number | null }>({
    x: null,
    y: null,
  });
  const [proximityTargetId, setProximityTargetId] = useState<string | null>(null);

  const [wiringDrag, setWiringDrag] = useState<{
    fromId: string;
    currX: number;
    currY: number;
    snappedTargetId: string | null;
  } | null>(null);

  const [activeStroke, setActiveStroke] = useState<InkStroke | null>(null);

  const inkHex = INK_PALETTE[ink].hex;
  const themeConfig = DRAFTING_THEMES[theme];
  const pencilCursorCss = useMemo(() => buildPencilCursorCss(inkHex), [inkHex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setAddMenuOpen(false);
        setWiringDrag(null);
      }
    };
    const onGlobalPointer = () => {
      setContextMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onGlobalPointer);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onGlobalPointer);
    };
  }, []);

  // Ctrl/Cmd + Wheel zoom support
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        onChangeZoom(Math.max(0.65, Math.min(1.35, Number((zoom + delta).toFixed(2)))));
      }
    },
    [zoom, onChangeZoom]
  );

  const toStageCoords = useCallback(
    (clientX: number, clientY: number) => {
      const el = stageRef.current;
      if (!el) return { x: clientX, y: clientY };
      const rect = el.getBoundingClientRect();
      return {
        x: (clientX - rect.left + el.scrollLeft) / zoom,
        y: (clientY - rect.top + el.scrollTop) / zoom,
      };
    },
    [zoom]
  );

  const handleAddCapsule = useCallback(
    (kind: CapsuleKind, dropAt?: { x: number; y: number }) => {
      const spec = CAPSULE_CATALOG[kind];
      const offset = (capsules.length % 5) * 28;
      const newCapsule: CapsuleInstance = {
        id: `cap_${kind}_${Date.now().toString(36)}`,
        kind,
        title: spec.title,
        subtitle: spec.subtitle,
        zone: spec.zone,
        x: dropAt ? Math.max(20, Math.round((dropAt.x - 140) / GRID_SNAP) * GRID_SNAP) : 60 + offset,
        y: dropAt ? Math.max(20, Math.round((dropAt.y - 24) / GRID_SNAP) * GRID_SNAP) : 40 + offset,
        width: spec.defaultWidth,
        height: spec.defaultHeight,
        slotView: 'A',
        minimized: false,
        busChannelSlot: spec.defaultChannel,
      };
      onUpdateCapsules((prev) => [...prev, newCapsule]);
      setSelectedCapsuleId(newCapsule.id);
      setAddMenuOpen(false);
      setContextMenu(null);
    },
    [capsules.length, onUpdateCapsules]
  );

  const handleCloneCapsule = useCallback(
    (capsuleId: string) => {
      const source = capsules.find((c) => c.id === capsuleId);
      if (!source) return;
      const clone: CapsuleInstance = {
        ...source,
        id: `cap_${source.kind}_clone_${Date.now().toString(36)}`,
        x: source.x + 40,
        y: source.y + 40,
        zone: source.zone === 'ZONE_1_LOCKED' ? 'ZONE_2_BOUNDED' : source.zone,
        isClone: true,
        busChannelSlot: source.busChannelSlot,
      };
      onUpdateCapsules((prev) => [...prev, clone]);
      setSelectedCapsuleId(clone.id);
      setContextMenu(null);
    },
    [capsules, onUpdateCapsules]
  );

  const handleFlipSlot = useCallback(
    (capsuleId: string) => {
      onUpdateCapsules((prev) =>
        prev.map((c) =>
          c.id === capsuleId ? { ...c, slotView: c.slotView === 'A' ? 'B' : 'A' } : c
        )
      );
      setContextMenu(null);
    },
    [onUpdateCapsules]
  );

  const handleToggleMinimize = useCallback(
    (capsuleId: string) => {
      onUpdateCapsules((prev) =>
        prev.map((c) => {
          if (c.id !== capsuleId) return c;
          if (c.zone === 'ZONE_1_LOCKED') return c;
          return { ...c, minimized: !c.minimized };
        })
      );
      setContextMenu(null);
    },
    [onUpdateCapsules]
  );

  const handleRemoveCapsule = useCallback(
    (capsuleId: string) => {
      const target = capsules.find((c) => c.id === capsuleId);
      if (!target || target.zone === 'ZONE_1_LOCKED') return;
      onUpdateCapsules((prev) => prev.filter((c) => c.id !== capsuleId));
      onUpdateLinks((prev) =>
        prev.filter((l) => l.fromId !== capsuleId && l.toId !== capsuleId)
      );
      setContextMenu(null);
    },
    [capsules, onUpdateCapsules, onUpdateLinks]
  );

  const handleUnwireCapsule = useCallback(
    (capsuleId: string) => {
      onUpdateLinks((prev) =>
        prev.filter((l) => l.fromId !== capsuleId && l.toId !== capsuleId)
      );
      setContextMenu(null);
    },
    [onUpdateLinks]
  );

  const handleStartMove = useCallback(
    (capsuleId: string, clientX: number, clientY: number) => {
      const cap = capsules.find((c) => c.id === capsuleId);
      if (!cap) return;
      setSelectedCapsuleId(capsuleId);
      setDraggingMove({
        capsuleId,
        startClientX: clientX,
        startClientY: clientY,
        origX: cap.x,
        origY: cap.y,
      });
    },
    [capsules]
  );

  const handleStartResize = useCallback(
    (capsuleId: string, clientX: number, clientY: number) => {
      const cap = capsules.find((c) => c.id === capsuleId);
      if (!cap) return;
      setDraggingResize({
        capsuleId,
        startClientX: clientX,
        startClientY: clientY,
        origW: cap.width,
        origH: cap.height,
      });
    },
    [capsules]
  );

  const handleStartWire = useCallback(
    (capsuleId: string, clientX: number, clientY: number) => {
      const pt = toStageCoords(clientX, clientY);
      setWiringDrag({
        fromId: capsuleId,
        currX: pt.x,
        currY: pt.y,
        snappedTargetId: null,
      });
    },
    [toStageCoords]
  );

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-capsule-id], [data-command-dock], [data-context-menu]')) {
      return;
    }

    setSelectedCapsuleId(null);
    setAddMenuOpen(false);
    setContextMenu(null);

    if (stageTool === 'DRAW') {
      const pt = toStageCoords(e.clientX, e.clientY);
      setActiveStroke({
        id: `ink_${Date.now().toString(36)}`,
        color: inkHex,
        points: [pt],
      });
    }
  };

  useEffect(() => {
    if (!draggingMove && !draggingResize && !wiringDrag && !activeStroke) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (draggingMove) {
        const dx = (e.clientX - draggingMove.startClientX) / zoom;
        const dy = (e.clientY - draggingMove.startClientY) / zoom;
        let nextX = Math.max(20, Math.round((draggingMove.origX + dx) / GRID_SNAP) * GRID_SNAP);
        let nextY = Math.max(20, Math.round((draggingMove.origY + dy) / GRID_SNAP) * GRID_SNAP);

        // Live Alignment Snap Guides against other capsules (within 10px tolerance)
        let guideX: number | null = null;
        let guideY: number | null = null;
        for (const other of capsules) {
          if (other.id === draggingMove.capsuleId) continue;
          if (Math.abs(other.x - nextX) <= 10) {
            nextX = other.x;
            guideX = other.x;
          }
          if (Math.abs(other.y - nextY) <= 10) {
            nextY = other.y;
            guideY = other.y;
          }
        }
        setAlignGuides({ x: guideX, y: guideY });

        onUpdateCapsules((prev) =>
          prev.map((c) =>
            c.id === draggingMove.capsuleId ? { ...c, x: nextX, y: nextY } : c
          )
        );

        // 195px magnetic proximity snap in Select & Move mode
        if (stageTool === 'SELECT') {
          const moving = capsules.find((c) => c.id === draggingMove.capsuleId);
          if (moving) {
            const virtualMoved = { ...moving, x: nextX, y: nextY };
            let nearestId: string | null = null;
            let nearestDist = 195;
            for (const other of capsules) {
              if (other.id === virtualMoved.id) continue;
              const dist = computeEdgeDistance(virtualMoved, other);
              if (dist <= nearestDist) {
                nearestDist = dist;
                nearestId = other.id;
              }
            }
            setProximityTargetId(nearestId);
          }
        }
      } else if (draggingResize) {
        const dx = (e.clientX - draggingResize.startClientX) / zoom;
        const dy = (e.clientY - draggingResize.startClientY) / zoom;
        const nextW = Math.max(
          280,
          Math.min(760, Math.round((draggingResize.origW + dx) / GRID_SNAP) * GRID_SNAP)
        );
        const nextH = Math.max(
          200,
          Math.min(580, Math.round((draggingResize.origH + dy) / GRID_SNAP) * GRID_SNAP)
        );
        onUpdateCapsules((prev) =>
          prev.map((c) =>
            c.id === draggingResize.capsuleId
              ? { ...c, width: nextW, height: nextH }
              : c
          )
        );
      } else if (wiringDrag) {
        const pt = toStageCoords(e.clientX, e.clientY);
        let snapped: string | null = null;
        for (const cap of capsules) {
          if (cap.id === wiringDrag.fromId) continue;
          const r = getCapsuleRect(cap);
          const withinX = pt.x >= r.left - 24 && pt.x <= r.right + 24;
          const withinY = pt.y >= r.top - 24 && pt.y <= r.bottom + 24;
          if (withinX && withinY) {
            snapped = cap.id;
            break;
          }
        }
        setWiringDrag((prev) =>
          prev ? { ...prev, currX: pt.x, currY: pt.y, snappedTargetId: snapped } : null
        );
      } else if (activeStroke) {
        const pt = toStageCoords(e.clientX, e.clientY);
        setActiveStroke((prev) => {
          if (!prev) return null;
          const last = prev.points[prev.points.length - 1];
          if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 3) return prev;
          return { ...prev, points: [...prev.points, pt] };
        });
      }
    };

    const handlePointerUp = () => {
      if (draggingMove) {
        if (stageTool === 'SELECT' && proximityTargetId) {
          const fromId = draggingMove.capsuleId;
          const toId = proximityTargetId;
          onUpdateLinks((prev) => {
            const exists = prev.some(
              (l) =>
                (l.fromId === fromId && l.toId === toId) ||
                (l.fromId === toId && l.toId === fromId)
            );
            if (exists) return prev;
            return [
              ...prev,
              {
                id: `bus_${fromId}_${toId}_${Date.now().toString(36)}`,
                fromId,
                toId,
                color: inkHex,
                label: 'MAGNETIC BUS',
              },
            ];
          });
        }
        setDraggingMove(null);
        setProximityTargetId(null);
        setAlignGuides({ x: null, y: null });
      }

      if (draggingResize) {
        setDraggingResize(null);
      }

      if (wiringDrag) {
        if (wiringDrag.snappedTargetId) {
          const fromId = wiringDrag.fromId;
          const toId = wiringDrag.snappedTargetId;
          onUpdateLinks((prev) => {
            const exists = prev.some(
              (l) =>
                (l.fromId === fromId && l.toId === toId) ||
                (l.fromId === toId && l.toId === fromId)
            );
            if (exists) return prev;
            return [
              ...prev,
              {
                id: `bus_${fromId}_${toId}_${Date.now().toString(36)}`,
                fromId,
                toId,
                color: inkHex,
                label: 'ZERO-COPY BUS',
              },
            ];
          });
        }
        setWiringDrag(null);
      }

      if (activeStroke) {
        if (activeStroke.points.length >= 2) {
          onUpdateStrokes((prev) => [...prev, activeStroke]);
        }
        setActiveStroke(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [
    draggingMove,
    draggingResize,
    wiringDrag,
    activeStroke,
    capsules,
    stageTool,
    proximityTargetId,
    inkHex,
    zoom,
    toStageCoords,
    onUpdateCapsules,
    onUpdateLinks,
    onUpdateStrokes,
  ]);

  const wiringPreviewPath = useMemo(() => {
    if (!wiringDrag) return null;
    const fromCap = capsules.find((c) => c.id === wiringDrag.fromId);
    if (!fromCap) return null;

    if (wiringDrag.snappedTargetId) {
      const toCap = capsules.find((c) => c.id === wiringDrag.snappedTargetId);
      if (toCap) return computeOrthogonalPath(fromCap, toCap).d;
    }

    const r = getCapsuleRect(fromCap);
    const startX = wiringDrag.currX >= r.cx ? r.right : r.left;
    const startY = r.cy;
    const midX = (startX + wiringDrag.currX) / 2;
    return `M ${startX} ${startY} L ${midX} ${startY} L ${midX} ${wiringDrag.currY} L ${wiringDrag.currX} ${wiringDrag.currY}`;
  }, [wiringDrag, capsules]);

  const proximityPreviewPath = useMemo(() => {
    if (!draggingMove || !proximityTargetId) return null;
    const fromCap = capsules.find((c) => c.id === draggingMove.capsuleId);
    const toCap = capsules.find((c) => c.id === proximityTargetId);
    if (!fromCap || !toCap) return null;
    return computeOrthogonalPath(fromCap, toCap).d;
  }, [draggingMove, proximityTargetId, capsules]);

  const contextCapsule = contextMenu?.targetCapsuleId
    ? capsules.find((c) => c.id === contextMenu.targetCapsuleId) ?? null
    : null;

  return (
    <main
      ref={stageRef}
      onWheel={handleWheel}
      onPointerDown={handleStagePointerDown}
      onContextMenu={(e) => {
        e.preventDefault();
        setContextMenu({ x: e.clientX, y: e.clientY, targetCapsuleId: null });
      }}
      style={{
        cursor: stageTool === 'DRAW' ? pencilCursorCss : 'default',
      }}
      className={`relative flex-1 w-full min-h-[calc(100vh-3.5rem)] overflow-auto ${themeConfig.className}`}
    >
      {/* Zoom-Scaled Spatial Canvas Plane */}
      <div
        style={{
          transform: `scale(${zoom})`,
          transformOrigin: 'top left',
        }}
        className="relative min-w-[1340px] min-h-[780px] w-full h-full"
      >
        {/* Layer 1: Orthogonal SVG Telemetry Bus Connectors + Live Alignment Guides */}
        <svg className="pointer-events-none absolute inset-0 w-full h-full z-0 overflow-visible">
          {alignGuides.x !== null && (
            <line
              x1={alignGuides.x}
              y1={0}
              x2={alignGuides.x}
              y2={1400}
              stroke="#38bdf8"
              strokeOpacity={0.55}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          )}
          {alignGuides.y !== null && (
            <line
              x1={0}
              y1={alignGuides.y}
              x2={2000}
              y2={alignGuides.y}
              stroke="#38bdf8"
              strokeOpacity={0.55}
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          )}

          {links.map((link) => {
            const fromCap = capsules.find((c) => c.id === link.fromId);
            const toCap = capsules.find((c) => c.id === link.toId);
            if (!fromCap || !toCap) return null;
            const { d } = computeOrthogonalPath(fromCap, toCap);

            return (
              <g key={link.id}>
                <path
                  d={d}
                  fill="none"
                  stroke={link.color}
                  strokeOpacity={0.22}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                />
                <path
                  d={d}
                  fill="none"
                  stroke={link.color}
                  strokeOpacity={0.85}
                  strokeWidth={1.5}
                  strokeDasharray="6 6"
                  strokeLinejoin="round"
                  className="animate-bus-flow"
                />
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateLinks((prev) => prev.filter((l) => l.id !== link.id));
                  }}
                >
                  <title>Click to unwire orthogonal bus</title>
                </path>
              </g>
            );
          })}

          {proximityPreviewPath && (
            <path
              d={proximityPreviewPath}
              fill="none"
              stroke={inkHex}
              strokeOpacity={0.7}
              strokeWidth={1.75}
              strokeDasharray="4 4"
              strokeLinejoin="round"
            />
          )}

          {wiringPreviewPath && (
            <path
              d={wiringPreviewPath}
              fill="none"
              stroke={wiringDrag?.snappedTargetId ? '#38bdf8' : inkHex}
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
          )}
        </svg>

        {/* Layer 2: Modular Capsules */}
        {capsules.map((capsule) => (
          <CapsuleCard
            key={capsule.id}
            capsule={capsule}
            stageTool={stageTool}
            isSelected={selectedCapsuleId === capsule.id}
            isWiringTarget={
              wiringDrag?.snappedTargetId === capsule.id ||
              proximityTargetId === capsule.id
            }
            ctx={ctx}
            onStartMove={handleStartMove}
            onStartResize={handleStartResize}
            onStartWire={handleStartWire}
            onSelect={setSelectedCapsuleId}
            onFlipSlot={handleFlipSlot}
            onClone={handleCloneCapsule}
            onToggleMinimize={handleToggleMinimize}
            onRemove={handleRemoveCapsule}
            onContextMenu={(e, capId) => {
              setContextMenu({ x: e.clientX, y: e.clientY, targetCapsuleId: capId });
            }}
          />
        ))}

        {/* Layer 3: Freehand Dashed SVG Annotations */}
        <svg className="pointer-events-none absolute inset-0 w-full h-full z-30 overflow-visible">
          {strokes.map((stroke) => (
            <path
              key={stroke.id}
              d={pointsToSvgPath(stroke.points)}
              fill="none"
              stroke={stroke.color}
              strokeWidth={2.2}
              strokeDasharray="6 5"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity={0.9}
            />
          ))}
          {activeStroke && (
            <path
              d={pointsToSvgPath(activeStroke.points)}
              fill="none"
              stroke={activeStroke.color}
              strokeWidth={2.2}
              strokeDasharray="6 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>

      {/* Compact Floating Bottom Command Dock */}
      <div
        data-command-dock="true"
        data-interactive="true"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0b0e14]/94 border border-white/14 shadow-[0_14px_38px_rgba(0,0,0,0.62)] backdrop-blur-md"
      >
        <div className="relative">
          <button
            type="button"
            onClick={() => setAddMenuOpen((o) => !o)}
            className="h-8 px-2.5 rounded-lg bg-white text-slate-950 hover:bg-slate-200 font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Add modular capsule to spatial stage"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>

          {addMenuOpen && (
            <div className="absolute bottom-11 left-0 w-72 rounded-xl bg-[#0b0e14]/98 border border-white/15 shadow-2xl p-1.5 space-y-0.5 backdrop-blur-xl">
              <div className="px-2.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-white/10">
                Modular Capsule Factory
              </div>
              {(Object.keys(CAPSULE_CATALOG) as CapsuleKind[]).map((kind) => {
                const spec = CAPSULE_CATALOG[kind];
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleAddCapsule(kind)}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100">
                        {spec.title}
                      </span>
                      {spec.zone === 'ZONE_1_LOCKED' && (
                        <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {spec.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="w-px h-5 bg-white/12 mx-0.5" />

        <div className="flex items-center rounded-lg bg-white/5 p-0.5 border border-white/10">
          <button
            type="button"
            onClick={() => setStageTool('SELECT')}
            className={`h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              stageTool === 'SELECT'
                ? 'bg-white/16 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Select, snap-move capsules, and magnetic bus snap (195px)"
          >
            <MousePointer2 className="w-3.5 h-3.5" />
            <span>Move</span>
          </button>
          <button
            type="button"
            onClick={() => setStageTool('DRAW')}
            className={`h-7 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              stageTool === 'DRAW'
                ? 'bg-white/16 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            title="Freehand dashed ink annotations (3D pencil cursor)"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Draw</span>
          </button>
        </div>

        <div className="w-px h-5 bg-white/12 mx-0.5" />

        {/* 5 Ink Swatches */}
        <div className="flex items-center gap-1.5 px-1" aria-label="Ink palette">
          {(Object.keys(INK_PALETTE) as InkColorId[]).map((id) => {
            const swatch = INK_PALETTE[id];
            const active = ink === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeInk(id)}
                title={`Ink: ${swatch.label}`}
                aria-label={`Select ${swatch.label} ink`}
                className={`w-4 h-4 rounded-full cursor-pointer transition-transform ${
                  active
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0b0e14] scale-110'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            );
          })}
        </div>

        <div className="w-px h-5 bg-white/12 mx-0.5" />

        {/* 4 Pure-CSS Drafting Grid Themes */}
        <div className="flex items-center gap-1 px-1" aria-label="Drafting grid themes">
          {(Object.keys(DRAFTING_THEMES) as DraftingThemeId[]).map((id) => {
            const t = DRAFTING_THEMES[id];
            const active = theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTheme(id)}
                title={`Grid Theme: ${t.label}`}
                aria-label={`Switch to ${t.label} theme`}
                className={`h-6 w-6 rounded-md border flex items-center justify-center cursor-pointer transition-all ${
                  active
                    ? 'border-white scale-105'
                    : 'border-white/20 opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: t.swatch }}
              >
                <Grid2x2 className="w-3 h-3" style={{ color: t.accent }} />
              </button>
            );
          })}
        </div>

        <div className="w-px h-5 bg-white/12 mx-0.5" />

        {/* Zoom & Snap Auto-Align Controls */}
        <div className="flex items-center gap-0.5 font-mono text-[10.5px] tabular-nums">
          <button
            type="button"
            onClick={() => onChangeZoom(Math.max(0.65, Number((zoom - 0.1).toFixed(2))))}
            title="Zoom out"
            aria-label="Zoom out"
            className="h-7 w-6 rounded hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(1)}
            title="Reset zoom to 100%"
            className="h-7 px-1.5 rounded hover:bg-white/10 text-slate-200 cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onChangeZoom(Math.min(1.35, Number((zoom + 0.1).toFixed(2))))}
            title="Zoom in"
            aria-label="Zoom in"
            className="h-7 w-6 rounded hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onAutoAlign}
            title="Snap & auto-align all capsules to 20px drafting grid"
            aria-label="Auto align capsules"
            className="h-7 w-7 rounded hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
        </div>

        {strokes.length > 0 && (
          <>
            <div className="w-px h-5 bg-white/12 mx-0.5" />
            <button
              type="button"
              onClick={() => onUpdateStrokes([])}
              className="h-7 px-2 rounded-md text-xs text-slate-300 hover:bg-white/10 flex items-center gap-1 cursor-pointer transition-colors"
              title="Clear dashed ink annotations"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </>
        )}

        <div className="w-px h-5 bg-white/12 mx-0.5" />

        <button
          type="button"
          onClick={() => onChangeMode(mode === 'WATCH' ? 'STUDIO' : 'WATCH')}
          className="h-7 px-2.5 rounded-md border border-white/12 bg-white/5 hover:bg-white/12 font-mono text-[11px] font-medium text-slate-200 cursor-pointer transition-colors whitespace-nowrap"
          title="Toggle between Watch Mode (live operations) and Studio Mode (drills & layout)"
        >
          {mode === 'WATCH' ? 'Watch' : 'Studio'}
        </button>
      </div>

      {/* Global & Capsule Right-Click Context Menu */}
      {contextMenu && (
        <div
          data-context-menu="true"
          data-interactive="true"
          role="menu"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            left: Math.min(window.innerWidth - 240, contextMenu.x),
            top: Math.min(window.innerHeight - 310, contextMenu.y),
          }}
          className="fixed z-50 w-56 rounded-xl bg-[#0b0e14]/98 border border-white/16 shadow-2xl p-1.5 text-xs text-slate-200 backdrop-blur-xl"
        >
          {contextCapsule ? (
            <>
              <div className="px-2.5 py-1.5 border-b border-white/10 mb-1">
                <div className="font-semibold text-slate-100 truncate">
                  {contextCapsule.title}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {contextCapsule.zone === 'ZONE_1_LOCKED'
                    ? 'Zone 1 Admin-Pinned'
                    : `Slot #${contextCapsule.busChannelSlot + 1} · View ${contextCapsule.slotView}`}
                </div>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleFlipSlot(contextCapsule.id)}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Flip to Slot {contextCapsule.slotView === 'A' ? 'B (Calm)' : 'A (Telemetry)'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleCloneCapsule(contextCapsule.id)}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <CopyPlus className="w-3.5 h-3.5 text-slate-400" />
                <span>Clone (Zero-Copy Slot)</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleUnwireCapsule(contextCapsule.id)}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5 text-slate-400" />
                <span>Unwire Bus Links</span>
              </button>

              {contextCapsule.zone !== 'ZONE_1_LOCKED' ? (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleToggleMinimize(contextCapsule.id)}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                  >
                    <Minimize2 className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {contextCapsule.minimized ? 'Resume Loop' : 'Minimize (0 CPU)'}
                    </span>
                  </button>
                  <div className="my-1 border-t border-white/10" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleRemoveCapsule(contextCapsule.id)}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-rose-500/20 text-rose-300 flex items-center gap-2 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Capsule</span>
                  </button>
                </>
              ) : (
                <div className="mt-1 px-2.5 py-1.5 rounded-lg bg-amber-500/10 text-[10px] font-mono text-amber-300 flex items-center gap-1.5">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Pinned by Zone 1 policy</span>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-400 border-b border-white/10 mb-1">
                Spatial Stage Menu
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const pt = toStageCoords(contextMenu.x, contextMenu.y);
                  handleAddCapsule('ripple_field', pt);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <span>Add Ripple Consequence Field</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const pt = toStageCoords(contextMenu.x, contextMenu.y);
                  handleAddCapsule('sovereign_perimeter', pt);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-slate-400" />
                <span>Add Sovereign Perimeter</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onAutoAlign();
                  setContextMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
                <span>Snap & Auto-Align Grid</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setStageTool((t) => (t === 'DRAW' ? 'SELECT' : 'DRAW'));
                  setContextMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                {stageTool === 'DRAW' ? (
                  <MousePointer2 className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <Pencil className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  Switch to {stageTool === 'DRAW' ? 'Select & Move' : '3D Pencil Draw'}
                </span>
              </button>

              {strokes.length > 0 && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onUpdateStrokes([]);
                    setContextMenu(null);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                >
                  <Eraser className="w-3.5 h-3.5 text-slate-400" />
                  <span>Clear Ink Annotations</span>
                </button>
              )}

              <div className="my-1 border-t border-white/10" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setContextMenu(null);
                  onOpenBlueprints();
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>Blueprints & FRE 902 Export</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onResetLayout();
                  setContextMenu(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                <span>Reset Pack Layout</span>
              </button>
            </>
          )}
        </div>
      )}
    </main>
  );
};

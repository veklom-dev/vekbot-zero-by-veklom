import React, { useRef } from 'react';
import {
  CopyPlus,
  GripHorizontal,
  Lock,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import { CapsuleInstance, StageTool } from './types.ts';
import { CapsuleActionContext, CapsuleContent } from './CapsuleVisuals.tsx';

interface CapsuleCardProps {
  capsule: CapsuleInstance;
  stageTool: StageTool;
  isSelected: boolean;
  isWiringTarget: boolean;
  ctx: CapsuleActionContext;
  onStartMove: (capsuleId: string, clientX: number, clientY: number) => void;
  onStartResize: (capsuleId: string, clientX: number, clientY: number) => void;
  onStartWire: (capsuleId: string, clientX: number, clientY: number) => void;
  onSelect: (capsuleId: string) => void;
  onFlipSlot: (capsuleId: string) => void;
  onClone: (capsuleId: string) => void;
  onToggleMinimize: (capsuleId: string) => void;
  onRemove: (capsuleId: string) => void;
  onContextMenu: (e: React.MouseEvent, capsuleId: string) => void;
}

export const CapsuleCard: React.FC<CapsuleCardProps> = ({
  capsule,
  stageTool,
  isSelected,
  isWiringTarget,
  ctx,
  onStartMove,
  onStartResize,
  onStartWire,
  onSelect,
  onFlipSlot,
  onClone,
  onToggleMinimize,
  onRemove,
  onContextMenu,
}) => {
  const longPressTimerRef = useRef<number | null>(null);
  const startCoordRef = useRef<{ x: number; y: number } | null>(null);
  const isLocked = capsule.zone === 'ZONE_1_LOCKED';

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    startCoordRef.current = null;
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const isInteractive = Boolean(
      target.closest('[data-interactive="true"], button, input, select, textarea')
    );
    const isDragHandle = Boolean(target.closest('[data-drag-handle="true"]'));
    const isWirePort = Boolean(target.closest('[data-wire-port="true"]'));
    const isResizeHandle = Boolean(target.closest('[data-resize-handle="true"]'));

    if (isWirePort) {
      e.stopPropagation();
      onStartWire(capsule.id, e.clientX, e.clientY);
      return;
    }

    if (isResizeHandle) {
      e.stopPropagation();
      onSelect(capsule.id);
      onStartResize(capsule.id, e.clientX, e.clientY);
      return;
    }

    onSelect(capsule.id);

    if (isDragHandle || (stageTool === 'SELECT' && !isInteractive)) {
      e.stopPropagation();
      onStartMove(capsule.id, e.clientX, e.clientY);
      return;
    }

    if (!isInteractive) {
      startCoordRef.current = { x: e.clientX, y: e.clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        if (startCoordRef.current) {
          onStartMove(capsule.id, startCoordRef.current.x, startCoordRef.current.y);
          clearLongPress();
        }
      }, 300);
    }
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startCoordRef.current) return;
    const dx = Math.abs(e.clientX - startCoordRef.current.x);
    const dy = Math.abs(e.clientY - startCoordRef.current.y);
    if (dx > 6 || dy > 6) {
      clearLongPress();
    }
  };

  return (
    <section
      data-capsule-id={capsule.id}
      onPointerDown={handleCardPointerDown}
      onPointerMove={handleCardPointerMove}
      onPointerUp={clearLongPress}
      onPointerCancel={clearLongPress}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onContextMenu(e, capsule.id);
      }}
      style={{
        transform: `translate3d(${capsule.x}px, ${capsule.y}px, 0)`,
        width: `${capsule.width}px`,
        height: capsule.minimized ? 'auto' : `${capsule.height}px`,
      }}
      className={`absolute top-0 left-0 flex flex-col rounded-lg bg-[#0b0e14]/92 backdrop-blur-md border transition-shadow select-none ${
        isWiringTarget
          ? 'border-sky-400 shadow-[0_0_0_1px_rgba(56,189,248,0.5),0_18px_40px_rgba(0,0,0,0.55)] z-30'
          : isSelected
            ? 'border-white/30 shadow-[0_18px_44px_rgba(0,0,0,0.58)] z-20'
            : 'border-white/12 shadow-[0_10px_28px_rgba(0,0,0,0.45)] z-10'
      }`}
    >
      {/* Magnetic Orthogonal Bus Ports */}
      <button
        type="button"
        data-wire-port="true"
        data-interactive="true"
        title="Drag to wire orthogonal telemetry bus"
        aria-label={`Wire bus from ${capsule.title} left port`}
        className="absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#0b0e14] border border-white/25 hover:border-white hover:scale-110 transition-transform flex items-center justify-center cursor-crosshair z-20"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
      </button>
      <button
        type="button"
        data-wire-port="true"
        data-interactive="true"
        title="Drag to wire orthogonal telemetry bus"
        aria-label={`Wire bus from ${capsule.title} right port`}
        className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#0b0e14] border border-white/25 hover:border-white hover:scale-110 transition-transform flex items-center justify-center cursor-crosshair z-20"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-white/70" />
      </button>

      {/* Capsule Header */}
      <header
        data-drag-handle="true"
        className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[12.5px] font-semibold tracking-tight text-slate-100 truncate">
                {capsule.title}
              </h2>
              {isLocked && (
                <span title="Zone 1 Admin-Pinned (cannot hide or delete)">
                  <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                </span>
              )}
              {capsule.isClone && (
                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                  clone
                </span>
              )}
            </div>
            {!capsule.minimized && (
              <p className="text-[10px] font-mono text-slate-400 truncate">
                {capsule.subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0" data-interactive="true">
          <button
            type="button"
            onClick={() => onFlipSlot(capsule.id)}
            title="Flip A/B view (A: Telemetry, B: Calm Cue)"
            className="h-6 px-1.5 rounded border border-white/12 bg-white/5 hover:bg-white/14 font-mono text-[10px] font-semibold text-slate-200 cursor-pointer transition-colors"
          >
            {capsule.slotView}
          </button>

          <button
            type="button"
            onClick={() => onClone(capsule.id)}
            title="Clone capsule (shares zero-copy binary slot)"
            className="h-6 w-6 rounded border border-white/10 hover:bg-white/12 text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
          >
            <CopyPlus className="w-3 h-3" />
          </button>

          {!isLocked && (
            <button
              type="button"
              onClick={() => onToggleMinimize(capsule.id)}
              title={
                capsule.minimized ? 'Resume capsule loop' : 'Minimize & suspend loop (0 CPU)'
              }
              className="h-6 w-6 rounded border border-white/10 hover:bg-white/12 text-slate-400 hover:text-slate-100 flex items-center justify-center cursor-pointer transition-colors"
            >
              {capsule.minimized ? (
                <Maximize2 className="w-3 h-3" />
              ) : (
                <Minimize2 className="w-3 h-3" />
              )}
            </button>
          )}

          {!isLocked && (
            <button
              type="button"
              onClick={() => onRemove(capsule.id)}
              title="Remove capsule from stage"
              className="h-6 w-6 rounded border border-white/10 hover:bg-rose-500/20 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </header>

      {/* Body (unmounted when minimized for 0-CPU noLoop guarantee) */}
      {!capsule.minimized ? (
        <div className="flex-1 p-3 min-h-0 overflow-hidden">
          <CapsuleContent capsule={capsule} ctx={ctx} />
        </div>
      ) : (
        <div className="px-3 py-1.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
          <span>Suspended (noLoop · 0 CPU)</span>
          <span>Slot #{capsule.busChannelSlot + 1}</span>
        </div>
      )}

      {/* Corner Resize Handle */}
      {!capsule.minimized && (
        <div
          data-resize-handle="true"
          data-interactive="true"
          title="Drag corner to resize capsule"
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 text-white/25 hover:text-white/75 transition-colors"
        >
          <svg width="9" height="9" viewBox="0 0 9 9" fill="none">
            <path d="M8 1L1 8M8 5L5 8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
        </div>
      )}
    </section>
  );
};

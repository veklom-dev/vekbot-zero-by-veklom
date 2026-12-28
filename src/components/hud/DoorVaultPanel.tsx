/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DoorOpen, Lock, ShieldCheck, Box, Key, Zap, X } from 'lucide-react';
import { ActiveDoor, TelemetryState } from '../../types/telemetry.ts';

interface DoorVaultPanelProps {
  isOpen: boolean;
  onClose: () => void;
  telemetry: TelemetryState;
  onSelectDoor: (door: ActiveDoor) => void;
}

export const DoorVaultPanel: React.FC<DoorVaultPanelProps> = ({ 
  isOpen, 
  onClose, 
  telemetry, 
  onSelectDoor 
}) => {
  if (!isOpen) return null;

  const doors = [
    {
      id: 1 as ActiveDoor,
      title: 'Door 1: Reputation Bouncer',
      subtitle: 'Identity Gate & Policy Check',
      icon: ShieldCheck,
      color: 'border-blue-500 text-blue-400 bg-blue-950/40',
      activeColor: 'ring-2 ring-blue-400 bg-blue-900/50',
      probe: `${telemetry.probes.authorityPlaneProbeMs} ms`,
      status: telemetry.systemStatus === 'NOMINAL' ? 'AUTHENTICATED' : 'FLAGGED_BLOCKED',
      description: 'Intercepts ambient agent calls. Checks caller identity, monotonic CR4 nonce, and spend cap.',
    },
    {
      id: 2 as ActiveDoor,
      title: 'Door 2: Ephemeral Sandbox',
      subtitle: 'VirtualDB Copy-on-Write Delta',
      icon: Box,
      color: 'border-emerald-500 text-emerald-400 bg-emerald-950/40',
      activeColor: 'ring-2 ring-emerald-400 bg-emerald-900/50',
      probe: `${telemetry.probes.virtualDbProbeMs} ms`,
      status: telemetry.systemStatus === 'NOMINAL' ? 'READY_STAGING' : 'QUARANTINE_ACTIVE (ΔC ≡ 0)',
      description: 'Redirects inserts, schema alters, and mutations into isolated delta branch. Base DB stays pristine.',
    },
    {
      id: 3 as ActiveDoor,
      title: 'Door 3: Optical Cold Key',
      subtitle: 'vChip 0 kbps RF Air-Gap',
      icon: Key,
      color: 'border-purple-500 text-purple-400 bg-purple-950/40',
      activeColor: 'ring-2 ring-purple-400 bg-purple-900/50',
      probe: '< 0.035 ms',
      status: 'AIR_GAP_ENGAGED',
      description: '17x17 multi-spectral matrix permit validation at zero radio emissions. M-of-N emergency stop.',
    },
  ];

  return (
    <div className="fixed top-16 left-4 z-40 w-84 max-w-[calc(100vw-2rem)] flex flex-col gap-2.5 select-none pointer-events-auto animate-in slide-in-from-left duration-200">
      {/* Titlebar with Close button */}
      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-slate-950/90 backdrop-blur-xl border border-cyan-500/40 text-xs font-mono text-cyan-300 shadow-2xl">
        <span className="flex items-center gap-1.5 font-bold">
          <DoorOpen className="w-4 h-4 text-cyan-400" />
          <span>THE 3-DOOR VISUAL VAULT</span>
        </span>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400">Door {telemetry.activeDoor} Active</span>
          <button
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
            title="Close Drawer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Door Cards */}
      {doors.map((door) => {
        const Icon = door.icon;
        const isActive = telemetry.activeDoor === door.id;

        return (
          <div
            key={door.id}
            onClick={() => onSelectDoor(door.id)}
            className={`p-3 rounded-xl border backdrop-blur-xl transition-all cursor-pointer ${
              isActive ? door.activeColor : `${door.color} hover:border-slate-400`
            } shadow-xl`}
          >
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <Icon className="w-4 h-4" />
                <span className="font-mono font-bold text-xs">{door.title}</span>
              </div>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700">
                {door.probe}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 mb-1.5">
              <span>{door.subtitle}</span>
              <span
                className={`font-semibold ${
                  door.status.includes('QUARANTINE') || door.status.includes('FLAGGED')
                    ? 'text-rose-400'
                    : 'text-emerald-300'
                }`}
              >
                {door.status}
              </span>
            </div>

            <p className="text-[11px] text-slate-400 font-sans leading-tight">
              {door.description}
            </p>
          </div>
        );
      })}

      {/* Latency Fabric telemetry summary */}
      <div className="p-2.5 rounded-xl bg-slate-950/80 backdrop-blur-xl border border-slate-800 text-[10px] font-mono text-slate-400 shadow-lg">
        <div className="flex items-center justify-between text-cyan-300 font-bold mb-1">
          <span className="flex items-center gap-1">
            <Zap className="w-3 h-3 text-cyan-400" />
            LIVE FABRIC PLANE PROBES
          </span>
          <span className="text-emerald-400">8 ms Latency</span>
        </div>
        <div className="grid grid-cols-2 gap-1 text-[10px]">
          <div>Secrets Locker: {telemetry.probes.secretsLockerProbeMs} ms</div>
          <div>cAPI/VLink Gate: {telemetry.probes.transportVlinkProbeMs} ms</div>
          <div>VirtualDB Overlay: {telemetry.probes.virtualDbProbeMs} ms</div>
          <div>GnomLedger Log: {telemetry.probes.gnomledgerProbeMs} ms</div>
        </div>
      </div>
    </div>
  );
};

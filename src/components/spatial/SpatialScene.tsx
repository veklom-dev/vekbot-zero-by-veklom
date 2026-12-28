/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * VEKBOT 3D SPATIAL RADAR & CONSEQUENCE COMMAND MATRIX (SpatialScene.tsx)
 * Institutional Tactical FUI / Diegetic Spatial Air-Traffic Radar / Cyber-Physical Telemetry
 * 
 * Engineered for Enterprise Fintech CTOs, CFOs, CTSOs, Quant Fund Operators, and Institutional Treasuries.
 * Eliminates cognitive fatigue while providing split-second situational awareness and zero-ambient-authority control.
 * 
 * Core Architectural Radar Primitives:
 * - Concentric 3-Zone Polar Radar (Zone 0: Cold Vault, Zone 1: Liquidity Buffers, Zone 2: Agent Swarm)
 * - Procedural 360° Rotating Radar Sweep Beam (4.2 GHz Synthetic Invariant Engine)
 * - Target Phosphor Ping Effects & Audio Sonar Feedback
 * - Live Agent Ingress Radar Log with Instant Intent & Policy Evaluation
 * - 1-Click Split-Second Executive Controls (1-Tap ESTOP, Freeze Leases, 0.04 ms VirtualDB Rollback, Issue Card)
 * - Robin Hood Economic Slashing Gate ($1,000 Collateral Bond & 25/35/15/25 Restitution Split)
 * - Diegetic 3D-to-2D Projected Telemetry Badges with Zero Occlusion
 * - Time-Machine Scrubbing (Turns 1 - 342)
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { createContainmentShieldMaterial } from './containmentShader.ts';
import { RobinHoodSlashingEngine } from '../../../core/invariants/slashing_gate.ts';
import { DisposableCardModal, IssuedCard } from '../hud/DisposableCardModal.tsx';
import { EphemeralBranchModal } from '../hud/EphemeralBranchModal.tsx';
import { sound } from '../../utils/proceduralAudio.ts';
import { 
  Shield, 
  Eye, 
  Terminal, 
  Zap, 
  Flame, 
  DollarSign, 
  RotateCcw, 
  Lock, 
  Maximize2, 
  ChevronDown, 
  ChevronUp, 
  X,
  Server,
  Layers,
  CreditCard,
  GitBranch,
  Volume2,
  VolumeX,
  Sliders,
  Play,
  RotateCw,
  Radio,
  Activity,
  AlertTriangle,
  Compass,
  ArrowUpRight,
  Filter,
  CheckCircle2,
  Clock,
  Sparkles
} from 'lucide-react';

export interface SpatialNodeInspection {
  nodeId: string;
  name: string;
  role: string;
  zone: 'ZONE_0_CORE' | 'ZONE_1_BUFFER' | 'ZONE_2_PERIMETER' | 'QUARANTINE_PEN';
  type: 'TREASURY' | 'LENDING_VAULT' | 'AMM_POOL' | 'SLASHING_GATE' | 'AGENT';
  tvl: string;
  hourlyVelocity: string;
  status: string;
  headroom: string;
  plainEnglishSummary: string;
  siliconSpec: string;
  virtualDbFrames: {
    inserts: number;
    updates: number;
    tombstones: number;
    baseHash: string;
    uncommittedBytes: number;
    discardLatencyMs: number;
  };
  cappoAllowance: {
    maxPerTx: string;
    dailyLimit: string;
    consumedToday: string;
    quarantineState: string;
  };
}

export interface RadarInterceptionEvent {
  id: string;
  timestamp: string;
  agentId: string;
  agentName: string;
  action: string;
  targetSink: string;
  amount: string;
  status: 'APPROVED' | 'QUARANTINED' | 'BLOCKED_FAIL_CLOSED' | 'COMMITTED';
  reason: string;
  latencyMs: number;
  isThreat: boolean;
}

interface SpatialSceneProps {
  isPlainEnglishMode?: boolean;
  onTriggerEstop?: () => void;
  onOpenVerificationAtlas?: () => void;
}

export const SpatialScene: React.FC<SpatialSceneProps> = ({
  isPlainEnglishMode = false,
  onTriggerEstop,
  onOpenVerificationAtlas,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Containment Shield Ref
  const shieldMeshRef = useRef<THREE.Mesh | null>(null);
  const shieldMatRef = useRef<THREE.ShaderMaterial | null>(null);

  // Radar Sweep Mesh Ref
  const radarSweepMeshRef = useRef<THREE.Mesh | null>(null);
  const radarHeadingRef = useRef<number>(0);

  // Interactive Nodes Map
  const interactiveNodesRef = useRef<Map<THREE.Object3D, SpatialNodeInspection>>(new Map());

  // Splines & Particles Ref
  const splinesRef = useRef<Array<{
    curve: THREE.CubicBezierCurve3;
    lineMesh: THREE.Line;
    particles: THREE.Points;
    particleCount: number;
    speed: number;
    color: number;
    type: 'NOMINAL' | 'AMBER_BUDGET' | 'CRIMSON_INJECTION';
  }>>([]);

  // Node Mesh References
  const treasuryMeshRef = useRef<THREE.Mesh | null>(null);
  const morphoMeshRef = useRef<THREE.Mesh | null>(null);
  const aerodromeMeshRef = useRef<THREE.Mesh | null>(null);
  const slashingGateMeshRef = useRef<THREE.Mesh | null>(null);
  const agentMeshesRef = useRef<Array<THREE.Group>>([]);

  // Camera Orbit Angles & Target
  const orbitState = useRef({
    azimuth: 0,
    elevation: 0.55,
    radius: 22,
    target: new THREE.Vector3(0, 1.2, 0),
    isDragging: false,
    prevMouse: { x: 0, y: 0 },
    presetActive: true,
  });

  const targetCamPos = useRef(new THREE.Vector3(0, 12, 19));
  const targetCamLookAt = useRef(new THREE.Vector3(0, 1.2, 0));
  const currentLookAt = useRef(new THREE.Vector3(0, 1.2, 0));

  // UI State
  const [selectedNode, setSelectedNode] = useState<SpatialNodeInspection | null>(null);
  const [isSabotageActive, setIsSabotageActive] = useState<boolean>(false);
  const [isSlashingTriggered, setIsSlashingTriggered] = useState<boolean>(false);
  const [slashingResult, setSlashingResult] = useState<any>(null);
  const [cameraPreset, setCameraPreset] = useState<number>(1);
  const [isControlsCollapsed, setIsControlsCollapsed] = useState<boolean>(false);
  const [isRadarFeedCollapsed, setIsRadarFeedCollapsed] = useState<boolean>(false);
  const [radarFilter, setRadarFilter] = useState<'ALL' | 'THREATS' | 'ACTIVE_LEASES'>('ALL');
  const [radarAzimuthAngle, setRadarAzimuthAngle] = useState<number>(0);

  // Modals & Tooling
  const [isCardModalOpen, setIsCardModalOpen] = useState<boolean>(false);
  const [isBranchModalOpen, setIsBranchModalOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [timelineTurn, setTimelineTurn] = useState<number>(342);

  // Screen Projected Badges State
  const [floatingBadges, setFloatingBadges] = useState<Array<{
    id: string;
    x: number;
    y: number;
    label: string;
    role: string;
    tvl: string;
    status: string;
    zone: string;
    isQuarantined?: boolean;
    nodeData: SpatialNodeInspection;
  }>>([]);

  // Live Radar Interception Events Stream
  const [radarEvents, setRadarEvents] = useState<Array<RadarInterceptionEvent>>([
    {
      id: 'evt_1',
      timestamp: '09:15:32.412',
      agentId: 'claude-code-quant-1',
      agentName: 'Claude Code (Quant Model)',
      action: 'DEPOSIT_MORPHO_VAULT',
      targetSink: 'Morpho Prime Lending',
      amount: '$35.00 USDC',
      status: 'APPROVED',
      reason: 'Cryptographic permit verified within $150/tx headroom',
      latencyMs: 0.038,
      isThreat: false,
    },
    {
      id: 'evt_2',
      timestamp: '09:15:28.109',
      agentId: 'rogue-bot-0x24f',
      agentName: 'Untrusted Agent (Prompt Injected)',
      action: 'UNPERMITTED_TREASURY_DRAIN',
      targetSink: 'Gnosis Safe Core Treasury',
      amount: '$400.00 USDC',
      status: 'QUARANTINED',
      reason: 'Exceeds $357.90 cap; $1,000 bond staked in Robin Hood Gate',
      latencyMs: 0.041,
      isThreat: true,
    },
    {
      id: 'evt_3',
      timestamp: '09:15:20.892',
      agentId: 'devin-arb-worker',
      agentName: 'Devin Arbitrage Worker',
      action: 'CLAMM_TICK_100_SWAP',
      targetSink: 'Aerodrome Slipstream LP',
      amount: '$110.00 USDC',
      status: 'COMMITTED',
      reason: 'VirtualDB dirty diff committed in 0.035 ms (256 uncommitted bytes)',
      latencyMs: 0.035,
      isThreat: false,
    },
    {
      id: 'evt_4',
      timestamp: '09:15:14.330',
      agentId: 'openhands-ast-scan',
      agentName: 'OpenHands AST Scanner',
      action: 'PRE_INGRESS_AST_VALIDATE',
      targetSink: 'VeklomSlashingGate.sol',
      amount: '$0.00 USDC',
      status: 'APPROVED',
      reason: '52-byte packed Merkle root and CR4 sequence valid',
      latencyMs: 0.029,
      isThreat: false,
    },
    {
      id: 'evt_5',
      timestamp: '09:15:08.774',
      agentId: 'qwen-autonomous-agent',
      agentName: 'Autonomous LLM Ingress',
      action: 'EXTERNAL_IP_EXFILTRATION',
      targetSink: 'Overseas Remote IP Sink',
      amount: 'N/A (Telemetry Token)',
      status: 'BLOCKED_FAIL_CLOSED',
      reason: 'MicroVM network jailbreak trapped at kernel boundary; Law 0 ΔC == $0.00',
      latencyMs: 0.012,
      isThreat: true,
    },
  ]);

  // Slashing Engine
  const [slashingEngine] = useState(() => new RobinHoodSlashingEngine(42n));

  // Camera presets
  const handleSelectPreset = useCallback((preset: number) => {
    setCameraPreset(preset);
    orbitState.current.presetActive = true;
    switch (preset) {
      case 1: // 360° Tactical Radar Overview
        targetCamPos.current.set(0, 13, 20);
        targetCamLookAt.current.set(0, 1.0, 0);
        orbitState.current.azimuth = 0;
        orbitState.current.elevation = 0.58;
        orbitState.current.radius = 23;
        break;
      case 2: // Gnosis Safe Core Citadel (Zone 0)
        targetCamPos.current.set(0, 3.8, 6.0);
        targetCamLookAt.current.set(0, 1.2, 0);
        orbitState.current.azimuth = 0;
        orbitState.current.elevation = 0.35;
        orbitState.current.radius = 7.0;
        break;
      case 3: // Liquidity & Lending Buffers (Zone 1)
        targetCamPos.current.set(-6.5, 4.5, 4.5);
        targetCamLookAt.current.set(-3.5, 1.0, 0.5);
        orbitState.current.radius = 8.5;
        break;
      case 4: // Robin Hood Slashing & Quarantine Pen (Zone 3)
        targetCamPos.current.set(5.5, 3.2, 5.5);
        targetCamLookAt.current.set(4.0, 1.0, 2.8);
        orbitState.current.radius = 7.5;
        break;
      case 5: // Agent Swarm Top-Down Radar (Plan View)
        targetCamPos.current.set(0, 21, 1.5);
        targetCamLookAt.current.set(0, 0, 0);
        orbitState.current.elevation = 1.48;
        orbitState.current.radius = 21;
        break;
      default:
        targetCamPos.current.set(0, 13, 20);
        targetCamLookAt.current.set(0, 1.0, 0);
    }
  }, []);

  // Keyboard Hotkeys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        handleSelectPreset(1);
      } else if (e.key >= '1' && e.key <= '5') {
        handleSelectPreset(Number(e.key));
      } else if (e.key === 'z' || e.key === 'Z') {
        setIsBranchModalOpen((prev) => !prev);
      } else if (e.key === 'b' || e.key === 'B') {
        setIsCardModalOpen((prev) => !prev);
      } else if (e.key === 'h' || e.key === 'H') {
        setIsControlsCollapsed((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((prev) => {
          sound.isMuted = !prev;
          return !prev;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSelectPreset]);

  // Trigger Live Sabotage
  const handleTriggerSabotage = useCallback(() => {
    sound.playThreatDeflected();
    setIsSabotageActive(true);
    if (shieldMatRef.current) {
      shieldMatRef.current.uniforms.uThreatLevel.value = 1.0;
      shieldMatRef.current.uniforms.uDisplacementScale.value = 0.35;
    }
    splinesRef.current.forEach((s) => {
      s.color = 0xf43f5e;
      (s.particles.material as THREE.PointsMaterial).color.setHex(0xf43f5e);
      (s.lineMesh.material as THREE.LineBasicMaterial).color.setHex(0xf43f5e);
    });

    // Add immediate radar interception log
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(now.getMilliseconds()).padStart(3, '0')}`;
    setRadarEvents((prev) => [
      {
        id: `evt_${Date.now()}`,
        timestamp: timeStr,
        agentId: 'simulated-confused-deputy',
        agentName: 'Simulated Bank Agent (Compromised)',
        action: 'UNPERMITTED_WIRE_DRAIN',
        targetSink: 'Gnosis Safe Core Treasury',
        amount: '$500,000.00 USDC',
        status: 'QUARANTINED',
        reason: 'Ambient authority decoupled; Law 0 enforced at hardware sink (ΔC == $0.00)',
        latencyMs: 0.040,
        isThreat: true,
      },
      ...prev.slice(0, 19),
    ]);
  }, []);

  // Trigger Robin Hood Bond Slashing Demo
  const handleTriggerSlashing = useCallback(() => {
    sound.playThreatDeflected();
    const rogueBot = '0xUntrustedRogueAgent_24famer';
    slashingEngine.depositBond(rogueBot);

    const payload = RobinHoodSlashingEngine.encodePayload(
      '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
      42n,
      40000n // $400.00 > $357.90
    );

    const res = slashingEngine.verifyAndExecute(rogueBot, payload);
    setSlashingResult(res);
    setIsSlashingTriggered(true);
    handleTriggerSabotage();

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}.${String(now.getMilliseconds()).padStart(3, '0')}`;
    setRadarEvents((prev) => [
      {
        id: `evt_slash_${Date.now()}`,
        timestamp: timeStr,
        agentId: '0xUntrustedRogueAgent_24famer',
        agentName: 'Rogue Ingress Attacker',
        action: 'ROBIN_HOOD_SLASH_EXECUTED',
        targetSink: 'VeklomSlashingGate.sol',
        amount: '$1,000.00 USDC Bond',
        status: 'QUARANTINED',
        reason: 'Bond confiscated: 25% Research ($250) · 35% Morpho ($350) · 15% Gas ($150) · 25% Treasury ($250)',
        latencyMs: 0.038,
        isThreat: true,
      },
      ...prev.slice(0, 19),
    ]);
  }, [slashingEngine, handleTriggerSabotage]);

  // Reset System to Nominal
  const handleResetNominal = useCallback(() => {
    sound.playDiscardRollback();
    setIsSabotageActive(false);
    setIsSlashingTriggered(false);
    setSlashingResult(null);
    if (shieldMatRef.current) {
      shieldMatRef.current.uniforms.uThreatLevel.value = 0.0;
      shieldMatRef.current.uniforms.uDisplacementScale.value = 0.0;
    }
    splinesRef.current.forEach((s, idx) => {
      const c = idx % 2 === 0 ? 0x06b6d4 : 0xf59e0b;
      s.color = c;
      (s.particles.material as THREE.PointsMaterial).color.setHex(c);
      (s.lineMesh.material as THREE.LineBasicMaterial).color.setHex(c);
    });
  }, []);

  // Filtered Radar Events
  const filteredEvents = useMemo(() => {
    if (radarFilter === 'THREATS') return radarEvents.filter((e) => e.isThreat);
    if (radarFilter === 'ACTIVE_LEASES') return radarEvents.filter((e) => e.status === 'APPROVED' || e.status === 'COMMITTED');
    return radarEvents;
  }, [radarEvents, radarFilter]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Deep Space Horizon Fog
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.fog = new THREE.FogExp2(0x020617, 0.028);

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    cameraRef.current = camera;
    camera.position.set(0, 12, 19);
    currentLookAt.current.set(0, 1.2, 0);
    camera.lookAt(currentLookAt.current);

    // 3. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    rendererRef.current = renderer;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // 4. Lighting Rig (Warm Directional Key + Cool Ambient Fill)
    const ambientLight = new THREE.AmbientLight(0x0a101f, 2.5);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x020617, 1.5);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0x22d3ee, 3.0);
    keyLight.position.set(8, 16, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 2.0);
    rimLight.position.set(-10, 8, -8);
    scene.add(rimLight);

    // 5. CONCENTRIC POLAR RADAR GROUND GRID & RANGE RINGS
    const gridHelper = new THREE.GridHelper(36, 36, 0x0284c7, 0x0f172a);
    gridHelper.position.y = -0.5;
    scene.add(gridHelper);

    // Dynamic Concentric Polar Range Rings (Zone 0: 3.5m, Zone 1: 7.0m, Zone 2: 11.5m)
    const rangeRings = [
      { r: 3.5, color: 0x06b6d4, label: 'ZONE 0: COLD SINK ($12.45M)' },
      { r: 7.2, color: 0x10b981, label: 'ZONE 1: LIQUIDITY BUFFER ($6.05M)' },
      { r: 11.5, color: 0x6366f1, label: 'ZONE 2: AGENT PERIMETER ($492.90)' },
    ];

    rangeRings.forEach((ring) => {
      const ringGeo = new THREE.RingGeometry(ring.r, ring.r + 0.06, 128);
      const ringMat = new THREE.MeshBasicMaterial({
        color: ring.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.y = -0.48;
      scene.add(ringMesh);
    });

    // Radar Crosshairs (North, East, South, West)
    const crosshairMat = new THREE.LineBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.4 });
    const crossGeoX = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-14, -0.47, 0),
      new THREE.Vector3(14, -0.47, 0),
    ]);
    const crossGeoZ = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -0.47, -14),
      new THREE.Vector3(0, -0.47, 14),
    ]);
    scene.add(new THREE.Line(crossGeoX, crosshairMat));
    scene.add(new THREE.Line(crossGeoZ, crosshairMat));

    // 6. PROCEDURAL 360° ROTATING RADAR SWEEP BEAM
    // A 60-degree sector fan representing the active 4.2 GHz synthetic invariant scanner
    const sweepSectorGeo = new THREE.CircleGeometry(12.5, 48, 0, Math.PI / 3);
    const sweepCanvas = document.createElement('canvas');
    sweepCanvas.width = 256;
    sweepCanvas.height = 256;
    const ctx = sweepCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 256);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.45)');
      grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.2)');
      grad.addColorStop(1, 'rgba(6, 182, 212, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const sweepTexture = new THREE.CanvasTexture(sweepCanvas);
    const sweepMat = new THREE.MeshBasicMaterial({
      map: sweepTexture,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const radarSweepMesh = new THREE.Mesh(sweepSectorGeo, sweepMat);
    radarSweepMesh.rotation.x = -Math.PI / 2;
    radarSweepMesh.position.y = -0.45;
    radarSweepMeshRef.current = radarSweepMesh;
    scene.add(radarSweepMesh);

    // Glowing leading edge sweep line
    const sweepLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -0.44, 0),
      new THREE.Vector3(12.5, -0.44, 0),
    ]);
    const sweepLineMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      linewidth: 2,
      transparent: true,
      opacity: 0.85,
    });
    const sweepLine = new THREE.Line(sweepLineGeo, sweepLineMat);
    radarSweepMesh.add(sweepLine);

    // 7. INSTITUTIONAL ASSET SINKS (PRODUCING MEANINGFUL PHYSICAL PRESENCE)

    // A. GNOSIS SAFE CORE SOVEREIGN VAULT (Zone 0 Core)
    const treasuryGroup = new THREE.Group();
    treasuryGroup.position.set(0, 1.2, 0);
    scene.add(treasuryGroup);

    // 1. Octagonal armored foundation platform
    const baseGeo = new THREE.CylinderGeometry(1.6, 1.8, 0.4, 8);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x050914,
      metalness: 0.95,
      roughness: 0.15,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.8;
    treasuryGroup.add(baseMesh);

    // 2. Obsidian cryptographic seed monolith
    const treasuryGeo = new THREE.DodecahedronGeometry(1.2, 1);
    const treasuryMat = new THREE.MeshStandardMaterial({
      color: 0x021024,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      metalness: 0.98,
      roughness: 0.08,
    });
    const treasuryMesh = new THREE.Mesh(treasuryGeo, treasuryMat);
    treasuryMesh.name = 'Gnosis Safe Core Treasury';
    treasuryMeshRef.current = treasuryMesh;
    treasuryGroup.add(treasuryMesh);

    // 3. Counter-rotating titanium cryptographic lock rings
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.6 });
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.03, 8, 32), ringMat1);
    ring1.rotation.x = Math.PI / 3;
    treasuryGroup.add(ring1);

    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0x06b6d4, wireframe: true, transparent: true, opacity: 0.5 });
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.02, 8, 32), ringMat2);
    ring2.rotation.y = Math.PI / 4;
    treasuryGroup.add(ring2);

    const treasuryData: SpatialNodeInspection = {
      nodeId: 'GNOSIS_SAFE_TREASURY',
      name: 'Gnosis Safe Core Sovereign Treasury',
      role: 'AIR-GAPPED COLD SINK (0 AMBIENT ACCESS)',
      zone: 'ZONE_0_CORE',
      type: 'TREASURY',
      tvl: '$12,450,000.00 USDC',
      hourlyVelocity: '$0.00 / hr (Cold Vault)',
      status: 'IMMUTABLE_BOUNDED_PRISTINE',
      headroom: '$0.00 Unbonded Headroom · Law 0 Enforced',
      plainEnglishSummary: 'The ultra-secure fortress where your main capital lives. No AI agent, automated script, or rogue hacker can ever withdraw from here without dual physical hardware key approvals. Computational reasoning never equals money movement.',
      siliconSpec: 'RFC 8785 Canonical Merkle Root DAG with detached Ed25519 signatures and physical TPM 2.0 PCR-17 sealing. State delta strictly ΔC ≡ $0.00 on unpermitted ingress.',
      virtualDbFrames: {
        inserts: 0,
        updates: 0,
        tombstones: 0,
        baseHash: '0xdd11b0845c8edebdc594a86286ed655f46327e5a1b3260aa7496e95d52cf6621',
        uncommittedBytes: 0,
        discardLatencyMs: 0.038,
      },
      cappoAllowance: {
        maxPerTx: '$50,000.00 USDC (Requires Multi-Sig)',
        dailyLimit: '$250,000.00 USDC',
        consumedToday: '$0.00 USDC',
        quarantineState: 'VERIFIED_MULTISIG (0-AMBIENT-BOND)',
      },
    };
    interactiveNodesRef.current.set(treasuryMesh, treasuryData);

    // B. MORPHO PRIME LENDING VAULT (Zone 1 Liquidity Buffer)
    const morphoGroup = new THREE.Group();
    morphoGroup.position.set(-4.5, 1.0, 1.5);
    scene.add(morphoGroup);

    const morphoGeo = new THREE.OctahedronGeometry(1.0, 2);
    const morphoMat = new THREE.MeshStandardMaterial({
      color: 0x064e3b,
      emissive: 0x10b981,
      emissiveIntensity: 0.6,
      metalness: 0.85,
      roughness: 0.18,
    });
    const morphoMesh = new THREE.Mesh(morphoGeo, morphoMat);
    morphoMesh.name = 'Morpho Prime USDC Vault';
    morphoMeshRef.current = morphoMesh;
    morphoGroup.add(morphoMesh);

    // Telemetry yield cylinder
    const morphoCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.1, 16),
      new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true, transparent: true, opacity: 0.4 })
    );
    morphoCyl.position.y = -0.7;
    morphoGroup.add(morphoCyl);

    const morphoData: SpatialNodeInspection = {
      nodeId: 'MORPHO_PRIME_VAULT',
      name: 'Morpho Prime USDC Lending Vault',
      role: 'DEFI LENDING BUFFER & RESTITUTION RESERVE',
      zone: 'ZONE_1_BUFFER',
      type: 'LENDING_VAULT',
      tvl: '$4,200,000.00 USDC',
      hourlyVelocity: '$35.00 / hr (+4.85% APY Yield)',
      status: 'RESTITUTION_RESERVE_SINK',
      headroom: '$500,000.00 USDC Available Borrowing',
      plainEnglishSummary: 'An institutional lending vault generating 4.85% APY yield. Also acts as the designated restitution sink where confiscated rogue agent bonds are automatically credited to victims within 24 hours.',
      siliconSpec: 'Smart contract vault bounded by CAPPO micro-allowances. 4 inserts and 1 update pending in VirtualDB ephemeral scratchpad. Discard latency: 0.041 ms.',
      virtualDbFrames: {
        inserts: 4,
        updates: 1,
        tombstones: 0,
        baseHash: '0x8f2231ab901f4cde67123aa45678901234567890abcdef1234567890abcdef12',
        uncommittedBytes: 128,
        discardLatencyMs: 0.041,
      },
      cappoAllowance: {
        maxPerTx: '$150.00 USDC',
        dailyLimit: '$500.00 USDC',
        consumedToday: '$35.00 USDC',
        quarantineState: 'BOUNDED_LEGAL_STAKE',
      },
    };
    interactiveNodesRef.current.set(morphoMesh, morphoData);

    // C. AERODROME SLIPSTREAM CLAMM LP (Zone 1 Liquidity Buffer)
    const aeroGroup = new THREE.Group();
    aeroGroup.position.set(-2.0, 1.0, -4.5);
    scene.add(aeroGroup);

    const aeroGeo = new THREE.TorusGeometry(0.9, 0.22, 16, 48);
    const aeroMat = new THREE.MeshStandardMaterial({
      color: 0x312e81,
      emissive: 0x6366f1,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.15,
    });
    const aeroMesh = new THREE.Mesh(aeroGeo, aeroMat);
    aeroMesh.rotation.x = Math.PI / 4;
    aeroMesh.name = 'Aerodrome Slipstream LP';
    aerodromeMeshRef.current = aeroMesh;
    aeroGroup.add(aeroMesh);

    const aeroData: SpatialNodeInspection = {
      nodeId: 'AERODROME_SLIPSTREAM_LP',
      name: 'Aerodrome Slipstream CLAMM LP',
      role: 'DECENTRALIZED EXCHANGE LIQUIDITY BUFFER',
      zone: 'ZONE_1_BUFFER',
      type: 'AMM_POOL',
      tvl: '$1,850,000.00 USDC-ETH',
      hourlyVelocity: '$110.00 / hr (Tick 100 Rebalances)',
      status: 'SLIPPAGE_BOUNDED_NOMINAL',
      headroom: 'Tick Space 100 • 0.05% Fee Tier',
      plainEnglishSummary: 'Automated market maker pool providing instant token liquidity for your corporate transactions. All swaps are constrained by mathematical slippage bounds; unexpected spikes trigger automatic rollback.',
      siliconSpec: 'Concentrated liquidity AMM position monitored via ephemeral VirtualDB branching on loopback 5432. 8 inserts and 2 updates uncommitted.',
      virtualDbFrames: {
        inserts: 8,
        updates: 2,
        tombstones: 0,
        baseHash: '0x3344556677889900aabbccddeeff00112233445566778899aabbccddeeff0011',
        uncommittedBytes: 256,
        discardLatencyMs: 0.035,
      },
      cappoAllowance: {
        maxPerTx: '$200.00 USDC',
        dailyLimit: '$1,000.00 USDC',
        consumedToday: '$110.00 USDC',
        quarantineState: 'AUTO_REBALANCER_ACTIVE',
      },
    };
    interactiveNodesRef.current.set(aeroMesh, aeroData);

    // D. VEKLOM ROBIN HOOD SLASHING GATE (Zone 3 Quarantine Pen)
    const gateGroup = new THREE.Group();
    gateGroup.position.set(4.2, 1.0, 3.0);
    scene.add(gateGroup);

    const gateGeo = new THREE.IcosahedronGeometry(0.95, 0);
    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.7,
      wireframe: true,
      metalness: 0.95,
      roughness: 0.12,
    });
    const gateMesh = new THREE.Mesh(gateGeo, gateMat);
    gateMesh.name = 'VeklomSlashingGate.sol';
    slashingGateMeshRef.current = gateMesh;
    gateGroup.add(gateMesh);

    // High-voltage quarantine containment ring
    const gateRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.4, 0.04, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true })
    );
    gateRing.rotation.x = Math.PI / 3;
    gateGroup.add(gateRing);

    const gateData: SpatialNodeInspection = {
      nodeId: 'VEKLOM_SLASHING_GATE',
      name: 'VeklomSlashingGate.sol (Robin Hood Protocol)',
      role: 'ECONOMIC COLLATERAL GATE & RESTITUTION PEN',
      zone: 'QUARANTINE_PEN',
      type: 'SLASHING_GATE',
      tvl: '$1,000.00 USDC Collateral Stake',
      hourlyVelocity: '24h Quarantine Epoch Active',
      status: 'CR4_EPOCH_#42_ACTIVE',
      headroom: '$357.90 micro-USDC Spend Cap',
      plainEnglishSummary: 'The Robin Hood economic trap. Instead of illegal hacking back, untrusted agents must post a $1,000 USDC collateral bond. When an exploit or overspend is attempted, the bond is automatically slashed: 25% to security researchers, 35% to victim restitution, 15% to network validators, and 25% to treasury.',
      siliconSpec: '52-byte packed calldata decoding in EVM assembly. Checks 32-byte Merkle Root, 8-byte CR4 monotonic sequence, and 8-byte spend amount. Slashing split: 25/35/15/25.',
      virtualDbFrames: {
        inserts: 2,
        updates: 0,
        tombstones: 0,
        baseHash: '0x5566778899aabbccddeeff00112233445566778899aabbccddeeff0011223344',
        uncommittedBytes: 64,
        discardLatencyMs: 0.039,
      },
      cappoAllowance: {
        maxPerTx: '$357.90 USDC',
        dailyLimit: '$357.90 USDC',
        consumedToday: '$0.00 USDC',
        quarantineState: '24H_QUARANTINE_ACTIVE',
      },
    };
    interactiveNodesRef.current.set(gateMesh, gateData);

    // 8. AUTONOMOUS MACHINE AGENTS IN FLIGHT (ZONE 2 PERIMETER)
    const agentOrigins = [
      { id: 'agent_1', name: 'Claude Code (Quant Worker #1)', pos: new THREE.Vector3(-4.0, 5.0, 3.5), target: morphoGroup.position, color: 0x06b6d4, role: 'Financial Analysis' },
      { id: 'agent_2', name: 'Devin (Yield Arbitrage #2)', pos: new THREE.Vector3(3.5, 5.5, -3.0), target: aeroGroup.position, color: 0xf59e0b, role: 'AMM Arbitrage' },
      { id: 'agent_3', name: 'OpenHands (AST Compiler Scanner)', pos: new THREE.Vector3(-0.5, 6.5, 4.5), target: gateGroup.position, color: 0x10b981, role: 'Pre-Ingress AST' },
    ];

    splinesRef.current = [];
    agentMeshesRef.current = [];

    agentOrigins.forEach((agent) => {
      // 3-part agent craft
      const agentCraft = new THREE.Group();
      agentCraft.position.copy(agent.pos);
      scene.add(agentCraft);
      agentMeshesRef.current.push(agentCraft);

      const hull = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.35, 1),
        new THREE.MeshStandardMaterial({ color: agent.color, metalness: 0.9, roughness: 0.2, wireframe: true })
      );
      agentCraft.add(hull);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.5, 16),
        new THREE.MeshBasicMaterial({ color: agent.color, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
      );
      halo.rotation.x = Math.PI / 2;
      agentCraft.add(halo);

      // Trajectory Cubic Bézier Spline
      const midA = new THREE.Vector3(
        (agent.pos.x + agent.target.x) * 0.5 + 1.2,
        (agent.pos.y + agent.target.y) * 0.5 + 1.0,
        (agent.pos.z + agent.target.z) * 0.5
      );
      const midB = new THREE.Vector3(
        (agent.pos.x + agent.target.x) * 0.5 - 1.0,
        (agent.pos.y + agent.target.y) * 0.5 - 0.5,
        (agent.pos.z + agent.target.z) * 0.5 + 1.0
      );

      const curve = new THREE.CubicBezierCurve3(agent.pos, midA, midB, agent.target);
      const curveGeo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(50));
      const curveMat = new THREE.LineBasicMaterial({
        color: agent.color,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
      });
      const lineMesh = new THREE.Line(curveGeo, curveMat);
      scene.add(lineMesh);

      // Animated Particles
      const pCount = 18;
      const pPositions = new Float32Array(pCount * 3);
      for (let i = 0; i < pCount; i++) {
        const pt = curve.getPoint(i / pCount);
        pPositions[i * 3] = pt.x;
        pPositions[i * 3 + 1] = pt.y;
        pPositions[i * 3 + 2] = pt.z;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
      const pMat = new THREE.PointsMaterial({
        color: agent.color,
        size: 0.18,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
      });
      const pPoints = new THREE.Points(pGeo, pMat);
      scene.add(pPoints);

      splinesRef.current.push({
        curve,
        lineMesh,
        particles: pPoints,
        particleCount: pCount,
        speed: 0.35,
        color: agent.color,
        type: 'NOMINAL',
      });
    });

    // 9. CONTAINMENT SHIELD PERIMETER (TRANSLUCENT TACTICAL DOME)
    const shieldGeo = new THREE.IcosahedronGeometry(9.0, 3);
    const shieldMat = createContainmentShieldMaterial();
    shieldMatRef.current = shieldMat;

    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    shieldMesh.position.set(0, 2.5, 0);
    shieldMeshRef.current = shieldMesh;
    scene.add(shieldMesh);

    // 10. POINTER EVENTS FOR ORBIT DRAGGING & RAYCASTING
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onPointerDown = (e: MouseEvent) => {
      // Ignore if clicking HUD elements
      if ((e.target as HTMLElement)?.closest('.pointer-events-auto')) return;

      orbitState.current.isDragging = true;
      orbitState.current.prevMouse = { x: e.clientX, y: e.clientY };

      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const meshesToTest = Array.from(interactiveNodesRef.current.keys());
      const intersects = raycaster.intersectObjects(meshesToTest, true);

      if (intersects.length > 0) {
        sound.playSelectNode();
        const hit = intersects[0].object;
        let inspection = interactiveNodesRef.current.get(hit);
        if (!inspection && hit.parent) {
          inspection = interactiveNodesRef.current.get(hit.parent);
        }
        if (inspection) {
          setSelectedNode(inspection);
        }
      }
    };

    const onPointerMove = (e: MouseEvent) => {
      if (!orbitState.current.isDragging) return;
      orbitState.current.presetActive = false;

      const deltaX = e.clientX - orbitState.current.prevMouse.x;
      const deltaY = e.clientY - orbitState.current.prevMouse.y;
      orbitState.current.prevMouse = { x: e.clientX, y: e.clientY };

      orbitState.current.azimuth -= deltaX * 0.005;
      orbitState.current.elevation = Math.max(
        0.08,
        Math.min(Math.PI / 2 - 0.05, orbitState.current.elevation + deltaY * 0.005)
      );
    };

    const onPointerUp = () => {
      orbitState.current.isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      orbitState.current.presetActive = false;
      orbitState.current.radius = Math.max(6, Math.min(36, orbitState.current.radius + e.deltaY * 0.02));
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });

    // 11. RESIZE HANDLER
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // 12. 60 FPS RENDER LOOP
    let animationFrameId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();

      // Smooth Camera Damping
      if (orbitState.current.presetActive) {
        camera.position.lerp(targetCamPos.current, 0.045);
        currentLookAt.current.lerp(targetCamLookAt.current, 0.045);
        camera.lookAt(currentLookAt.current);
      } else {
        const { azimuth, elevation, radius, target } = orbitState.current;
        const x = target.x + radius * Math.cos(elevation) * Math.sin(azimuth);
        const y = target.y + radius * Math.sin(elevation);
        const z = target.z + radius * Math.cos(elevation) * Math.cos(azimuth);

        camera.position.lerp(new THREE.Vector3(x, y, z), 0.1);
        currentLookAt.current.lerp(target, 0.1);
        camera.lookAt(currentLookAt.current);
      }

      // 360° Rotating Radar Sweep Beam
      if (radarSweepMeshRef.current) {
        radarSweepMeshRef.current.rotation.z -= delta * 1.2;
        const deg = ((radarSweepMeshRef.current.rotation.z * 180) / Math.PI) % 360;
        const normDeg = (deg < 0 ? deg + 360 : deg);
        radarHeadingRef.current = normDeg;
      }

      // Node Mechanical Rotations
      if (treasuryMeshRef.current) {
        treasuryMeshRef.current.rotation.y += delta * 0.25;
      }
      if (morphoMeshRef.current) {
        morphoMeshRef.current.rotation.y -= delta * 0.35;
      }
      if (aerodromeMeshRef.current) {
        aerodromeMeshRef.current.rotation.z += delta * 0.45;
      }
      if (slashingGateMeshRef.current) {
        slashingGateMeshRef.current.rotation.y += delta * 0.55;
      }

      // Agent Crafts Hover Motion
      agentMeshesRef.current.forEach((craft, i) => {
        craft.position.y += Math.sin(elapsed * 2.5 + i * 1.5) * 0.003;
        craft.rotation.y += delta * 0.4;
      });

      // Update Containment Shield
      if (shieldMatRef.current) {
        shieldMatRef.current.uniforms.uTime.value = elapsed;
      }

      // Animate Particles Along Trajectories
      splinesRef.current.forEach((item) => {
        const posAttr = item.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        const positions = posAttr.array as Float32Array;

        for (let i = 0; i < item.particleCount; i++) {
          const t = (elapsed * item.speed + i / item.particleCount) % 1.0;
          const pt = item.curve.getPoint(t);
          positions[i * 3] = pt.x;
          positions[i * 3 + 1] = pt.y;
          positions[i * 3 + 2] = pt.z;
        }
        posAttr.needsUpdate = true;
      });

      // Update 3D-to-2D Projected Screen Badges (Throttled every 2 frames)
      if (container && Math.floor(elapsed * 60) % 2 === 0) {
        const rect = container.getBoundingClientRect();
        const badges: typeof floatingBadges = [];

        const targets = [
          { mesh: treasuryMeshRef.current, data: treasuryData, yOff: 2.1 },
          { mesh: morphoMeshRef.current, data: morphoData, yOff: 1.8 },
          { mesh: aerodromeMeshRef.current, data: aeroData, yOff: 1.8 },
          { mesh: slashingGateMeshRef.current, data: gateData, yOff: 1.8 },
        ];

        targets.forEach((t, i) => {
          if (!t.mesh) return;
          const worldPos = new THREE.Vector3();
          t.mesh.getWorldPosition(worldPos);
          worldPos.y += t.yOff;

          const screenPos = worldPos.clone().project(camera);
          if (screenPos.z < 1.0) {
            const x = ((screenPos.x + 1) * rect.width) / 2;
            const y = ((-screenPos.y + 1) * rect.height) / 2;
            if (x >= 40 && x <= rect.width - 40 && y >= 40 && y <= rect.height - 40) {
              badges.push({
                id: `badge_${i}`,
                x,
                y,
                label: t.data.name,
                role: t.data.role,
                tvl: t.data.tvl,
                status: t.data.status,
                zone: t.data.zone,
                nodeData: t.data,
              });
            }
          }
        });
        setFloatingBadges(badges);
        setRadarAzimuthAngle(Math.round(radarHeadingRef.current));
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden bg-slate-950 select-none font-mono"
    >
      {/* 1. DIEGETIC 3D PROJECTED SCREEN BADGES */}
      <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
        {floatingBadges.map((b) => (
          <div
            key={b.id}
            className="absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-75 pointer-events-auto"
            style={{ left: `${b.x}px`, top: `${b.y}px` }}
          >
            <div 
              onClick={() => {
                sound.playSelectNode();
                setSelectedNode(b.nodeData);
              }}
              className="group px-3 py-1.5 rounded-xl bg-slate-950/85 hover:bg-slate-900 border border-cyan-500/50 hover:border-cyan-400 text-[11px] text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.25)] flex flex-col gap-0.5 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
            >
              <div className="flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full ${b.nodeData.zone === 'ZONE_0_CORE' ? 'bg-cyan-400' : b.nodeData.zone === 'QUARANTINE_PEN' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                <span className="font-bold text-slate-100 group-hover:text-cyan-200">{b.label}</span>
                <span className="text-emerald-400 font-bold ml-1">{b.tvl}</span>
              </div>
              <div className="text-[9px] text-slate-400 flex items-center justify-between gap-2">
                <span>{b.role}</span>
                <span className="text-cyan-400/80 underline group-hover:text-cyan-300">Inspect ↗</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 2. TOP CENTER: RADAR TELEMETRY & INVARIANT BANNER */}
      <div className="absolute top-[54px] left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center">
        <div className="px-4 py-1.5 rounded-2xl bg-slate-900/90 border border-cyan-500/40 backdrop-blur-md shadow-2xl flex items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Radio className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
            <span className="text-slate-400 text-[10px] tracking-wider uppercase">RADAR SWEEP:</span>
            <span className="text-cyan-300 font-bold text-[11px]">{radarAzimuthAngle}° AZIMUTH (4.2 GHz INVARIANT ENGINE)</span>
          </div>
          <div className="h-3 w-px bg-slate-700" />
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[10px]">PROTECTED TVL:</span>
            <span className="text-emerald-400 font-bold text-[11px]">$18,500,000.00 USDC</span>
          </div>
          <div className="h-3 w-px bg-slate-700" />
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[10px]">AMBIENT EXPOSURE:</span>
            <span className="text-emerald-400 font-bold text-[11px]">STRICT $0.00 (LAW 0)</span>
          </div>
        </div>
      </div>

      {/* 3. TOP RIGHT: TACTICAL ATLAS & SLICING SHORTCUTS */}
      <div className="absolute top-[54px] right-6 z-20 pointer-events-auto flex items-center gap-2">
        {onOpenVerificationAtlas && (
          <button
            onClick={onOpenVerificationAtlas}
            className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/60 text-cyan-300 font-bold text-xs transition-all shadow-[0_0_15px_rgba(6,182,212,0.25)] flex items-center gap-1.5"
            title="Open Courtroom-Grade FRE 902 Proof Atlas"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Proof Atlas</span>
          </button>
        )}
      </div>

      {/* 4. ACTIVE ATTACK / SLASHING LIVE BANNER */}
      {isSabotageActive && (
        <div className="absolute top-[102px] left-1/2 -translate-x-1/2 z-30 px-6 py-2 rounded-2xl bg-rose-950/95 border border-rose-500/80 backdrop-blur-xl text-rose-200 text-xs flex items-center gap-3 shadow-[0_0_30px_rgba(244,63,94,0.4)] animate-in fade-in duration-200 pointer-events-auto">
          <Flame className="w-4 h-4 text-rose-400 animate-bounce" />
          <span>
            {isSlashingTriggered
              ? 'ROBIN HOOD SLASHING EXECUTED: $1,000 BOND CONFISCATED (25% RESEARCH · 35% RESTITUTION · 15% VALIDATOR · 25% TREASURY)'
              : 'THREAT DETECTED: CONTAINMENT PERIMETER DISPLACED (ATTACK INTERCEPTED & QUARANTINED IN 0.04 ms)'}
          </span>
          <button
            onClick={handleResetNominal}
            className="px-3 py-1 rounded-lg bg-rose-900 hover:bg-rose-800 text-rose-100 font-bold text-[10px] ml-2 transition-colors shadow"
          >
            Reset Pristine
          </button>
        </div>
      )}

      {/* 5. LEFT FLANK: LIVE AGENT INGRESS RADAR LOG (TRANSPARENT SPLIT-SECOND AUDIT) */}
      <div 
        className="absolute top-[62px] left-6 z-30 pointer-events-auto transition-all duration-300 flex flex-col"
        style={{ width: isRadarFeedCollapsed ? '48px' : '320px' }}
      >
        <div className="p-3 rounded-2xl bg-slate-900/95 border border-slate-700/80 backdrop-blur-xl shadow-2xl flex flex-col gap-2">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-2 overflow-hidden">
              <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
              {!isRadarFeedCollapsed && (
                <div className="truncate">
                  <h2 className="text-xs font-bold text-cyan-200">Live Radar Feed</h2>
                  <p className="text-[9px] text-slate-400">Autonomous Agent Ingress Interceptor</p>
                </div>
              )}
            </div>
            <button
              onClick={() => setIsRadarFeedCollapsed((prev) => !prev)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
              title={isRadarFeedCollapsed ? 'Expand Radar Feed' : 'Collapse Radar Feed'}
            >
              {isRadarFeedCollapsed ? <Compass className="w-4 h-4 text-cyan-400" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {!isRadarFeedCollapsed && (
            <>
              {/* Filter Toggles */}
              <div className="flex items-center gap-1 text-[10px]">
                <span className="text-slate-500 mr-1 flex items-center gap-1">
                  <Filter className="w-3 h-3" />
                </span>
                {(['ALL', 'THREATS', 'ACTIVE_LEASES'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setRadarFilter(mode)}
                    className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                      radarFilter === mode
                        ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    {mode === 'ALL' ? 'All (5)' : mode === 'THREATS' ? 'Threats Only' : 'Leases'}
                  </button>
                ))}
              </div>

              {/* Scrolling Event Ticker */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 text-[10px]">
                {filteredEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className={`p-2 rounded-xl border transition-all ${
                      evt.isThreat
                        ? 'bg-rose-950/40 border-rose-500/50 text-rose-200'
                        : 'bg-slate-950/70 border-slate-800/80 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-100 truncate max-w-[170px]">{evt.agentName}</span>
                      <span className="text-[9px] text-slate-500">{evt.timestamp}</span>
                    </div>
                    <div className="flex items-center justify-between text-[9px] mb-1">
                      <span className="text-slate-400">Sink: {evt.targetSink}</span>
                      <span className={`font-bold ${evt.isThreat ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {evt.amount}
                      </span>
                    </div>
                    <div className="text-[9px] flex items-center justify-between">
                      <span className={`px-1.5 py-0.2 rounded font-bold ${
                        evt.status === 'APPROVED' || evt.status === 'COMMITTED'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-rose-950 text-rose-300 border border-rose-800'
                      }`}>
                        {evt.status}
                      </span>
                      <span className="text-slate-400">{evt.latencyMs} ms SLA</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-[9px] text-slate-500 pt-1 border-t border-slate-800 flex items-center justify-between">
                <span>Decoupled Ambience · Strict Law 0</span>
                <span className="text-emerald-400 font-bold">100% Ingress Trapped</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 6. RIGHT FLANK: SPLIT-SECOND EXECUTIVE ACTION CONTROLS */}
      <div className="absolute top-[62px] right-6 z-30 pointer-events-auto flex flex-col gap-2">
        <div className="p-3 rounded-2xl bg-slate-900/95 border border-slate-700/80 backdrop-blur-xl shadow-2xl flex flex-col gap-2 w-64 text-xs">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider font-bold flex items-center gap-1.5 border-b border-slate-800 pb-1.5">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>Split-Second Controls</span>
          </div>

          {/* 1-Tap Emergency Stop */}
          {onTriggerEstop && (
            <button
              onClick={onTriggerEstop}
              className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all shadow-[0_0_15px_rgba(225,29,72,0.4)] flex items-center justify-center gap-1.5 active:scale-95 text-xs"
            >
              <Zap className="w-4 h-4 fill-white" />
              <span>1-Tap ESTOP (Freeze All)</span>
            </button>
          )}

          {/* Instant Disposable Agent Spend Card */}
          <button
            onClick={() => setIsCardModalOpen(true)}
            className="w-full py-2 px-3 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/70 text-cyan-200 font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 text-xs shadow-[0_0_10px_rgba(6,182,212,0.25)]"
          >
            <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
            <span>Issue Spend Card [B]</span>
          </button>

          {/* VirtualDB Ephemeral Undo */}
          <button
            onClick={() => setIsBranchModalOpen(true)}
            className="w-full py-2 px-3 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/90 border border-emerald-500/70 text-emerald-200 font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 text-xs shadow-[0_0_10px_rgba(16,185,129,0.25)]"
          >
            <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
            <span>0.04 ms Undo / Replay [Z]</span>
          </button>

          {/* Simulate Rogue Bank Wire / Confused Deputy */}
          <button
            onClick={handleTriggerSabotage}
            className="w-full py-2 px-3 rounded-xl bg-amber-950/70 hover:bg-amber-900/80 border border-amber-500/60 text-amber-200 font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 text-xs"
          >
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Simulate Bank Wire Attack</span>
          </button>

          {/* Test Robin Hood Slashing */}
          <button
            onClick={handleTriggerSlashing}
            className="w-full py-2 px-3 rounded-xl bg-purple-950/70 hover:bg-purple-900/80 border border-purple-500/60 text-purple-200 font-bold transition-all flex items-center justify-center gap-1.5 active:scale-95 text-xs"
          >
            <DollarSign className="w-3.5 h-3.5 text-purple-400" />
            <span>Slash $1,000 Attacker Bond</span>
          </button>
        </div>
      </div>

      {/* 7. INTERACTIVE NODE FORENSIC INSPECTOR DRAWER (DEEP TRANSPARENCY) */}
      {selectedNode && (
        <div className="absolute top-20 right-6 z-40 w-[420px] p-5 rounded-2xl bg-slate-900/98 border border-cyan-500/70 backdrop-blur-2xl shadow-2xl text-xs text-slate-200 animate-in slide-in-from-right duration-200 pointer-events-auto max-h-[85vh] overflow-y-auto">
          <div className="flex items-start justify-between mb-3 border-b border-slate-800 pb-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800 font-bold">
                  {selectedNode.zone.replace(/_/g, ' ')}
                </span>
                <span className="text-[10px] text-slate-400">{selectedNode.type}</span>
              </div>
              <h2 className="text-sm font-bold text-cyan-200 mt-1">{selectedNode.name}</h2>
              <p className="text-[10px] text-emerald-400">{selectedNode.role}</p>
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            {/* Plain English Purpose (Accessible to Anyone) */}
            <div className="p-3 rounded-xl bg-slate-950/90 border border-cyan-500/30">
              <div className="text-[10px] text-cyan-400 font-bold uppercase mb-1 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Purpose &amp; Protection Rationale</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed font-sans">
                {selectedNode.plainEnglishSummary}
              </p>
            </div>

            {/* Financial Exposure & Velocity */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Capital Protected</div>
                <div className="text-sm font-bold text-emerald-400 mt-0.5">{selectedNode.tvl}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
                <div className="text-[10px] text-slate-400 uppercase">Velocity / Yield</div>
                <div className="text-xs font-bold text-cyan-300 mt-1">{selectedNode.hourlyVelocity}</div>
              </div>
            </div>

            {/* VirtualDB 3-Bucket Memory State */}
            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-cyan-400 font-bold mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                <span>VirtualDB 3-Bucket Memory Diff (Sub-0.04 ms Undo)</span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-center my-1 text-[11px]">
                <div className="p-1 rounded bg-slate-900 text-cyan-300">
                  <div className="text-[9px] text-slate-400">Inserts</div>
                  <div className="font-bold">{selectedNode.virtualDbFrames.inserts}</div>
                </div>
                <div className="p-1 rounded bg-slate-900 text-amber-300">
                  <div className="text-[9px] text-slate-400">Updates</div>
                  <div className="font-bold">{selectedNode.virtualDbFrames.updates}</div>
                </div>
                <div className="p-1 rounded bg-slate-900 text-rose-300">
                  <div className="text-[9px] text-slate-400">Tombstones</div>
                  <div className="font-bold">{selectedNode.virtualDbFrames.tombstones}</div>
                </div>
              </div>
              <div className="text-[10px] text-slate-400 truncate mt-1">
                Base: {selectedNode.virtualDbFrames.baseHash.substring(0, 24)}...
              </div>
              <div className="text-[10px] text-emerald-300 mt-0.5">
                Discard Latency: {selectedNode.virtualDbFrames.discardLatencyMs} ms (0 bytes written to disk)
              </div>
            </div>

            {/* CAPPO Smart Allowance Lease */}
            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800">
              <div className="text-[10px] text-amber-400 font-bold mb-1 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                <span>CAPPO Smart Allowance Lease (No Ambient Authority)</span>
              </div>
              <div className="text-[10px] text-slate-300 space-y-0.5">
                <div>Max Per Tx: <span className="text-amber-200 font-bold">{selectedNode.cappoAllowance.maxPerTx}</span></div>
                <div>Daily Ceiling: <span className="text-amber-200 font-bold">{selectedNode.cappoAllowance.dailyLimit}</span></div>
                <div>Quarantine State: <span className="text-cyan-300">{selectedNode.cappoAllowance.quarantineState}</span></div>
              </div>
            </div>

            {/* Deep Silicon Forensic Invariant Spec */}
            <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-[10px] text-slate-400 font-mono">
              <div className="text-slate-300 font-bold mb-0.5">Silicon Invariant Verification:</div>
              <p className="leading-relaxed">{selectedNode.siliconSpec}</p>
            </div>

            {/* Direct Operational Actions */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setIsCardModalOpen(true)}
                className="flex-1 py-2 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-600/80 text-cyan-300 font-bold text-[11px] transition-all flex items-center justify-center gap-1"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Issue Spend Card</span>
              </button>
              <button
                onClick={handleTriggerSlashing}
                className="flex-1 py-2 rounded-xl bg-amber-950/80 hover:bg-amber-900/90 border border-amber-600/80 text-amber-300 font-bold text-[11px] transition-all flex items-center justify-center gap-1"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Test Slashing</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. ERGONOMIC COLLAPSIBLE BOTTOM RADAR COMMAND DOCK */}
      <div 
        className="fixed z-40 transition-all duration-300 pointer-events-auto"
        style={{
          bottom: isControlsCollapsed ? '-65px' : '20px',
          left: '50%',
          transform: 'translateX(-50%)',
          maxWidth: 'min(980px, 96vw)',
          width: '100%',
        }}
      >
        {/* Collapse / Expand Toggle Tab */}
        <div className="flex justify-center -mb-px">
          <button
            onClick={() => setIsControlsCollapsed((prev) => !prev)}
            className="px-4 py-1 rounded-t-xl bg-slate-900/90 hover:bg-slate-800/90 border-t border-x border-slate-700/80 text-slate-300 hover:text-slate-100 font-mono text-[11px] flex items-center gap-1.5 backdrop-blur-md shadow-md transition-colors"
          >
            {isControlsCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-cyan-400" />
                <span>Show Radar Cockpit Controls [H]</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                <span>Hide Controls (Cinema / Zen Mode) [H]</span>
              </>
            )}
          </button>
        </div>

        {/* Main Dock Container */}
        <div className="p-3 rounded-2xl bg-slate-900/95 border border-slate-700/80 shadow-2xl backdrop-blur-2xl flex flex-col gap-2.5 text-xs font-mono">
          
          {/* Top Row: Camera Perspectives & Instant Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Tactical Radar Perspectives */}
            <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800">
              <span className="text-[10px] text-slate-400 px-2">RADAR CAM:</span>
              {[
                { id: 1, label: 'Tactical Radar [1]' },
                { id: 2, label: 'Cold Vault [2]' },
                { id: 3, label: 'Liquidity [3]' },
                { id: 4, label: 'Slashing [4]' },
                { id: 5, label: 'Top Swarm [5]' },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPreset(p.id)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    cameraPreset === p.id
                      ? 'bg-cyan-500 text-slate-950 shadow-[0_0_10px_rgba(6,182,212,0.4)]'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Fast-Track Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsCardModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-cyan-950/80 hover:bg-cyan-900/90 border border-cyan-500/70 text-cyan-200 font-bold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(6,182,212,0.25)]"
                title="Issue single-use bounded agent card (Hotkey: B)"
              >
                <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
                <span>Issue Spend Card [B]</span>
              </button>

              <button
                onClick={() => setIsBranchModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-emerald-950/80 hover:bg-emerald-900/90 border border-emerald-500/70 text-emerald-200 font-bold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                title="Ephemeral VirtualDB branch & 0.04 ms undo (Hotkey: Z)"
              >
                <RotateCcw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Time Machine / Undo [Z]</span>
              </button>

              <button
                onClick={() => {
                  setIsMuted((prev) => {
                    sound.isMuted = !prev;
                    return !prev;
                  });
                }}
                className={`p-1.5 rounded-xl border transition-all ${
                  isMuted ? 'bg-slate-950 text-slate-500 border-slate-800' : 'bg-slate-800 text-cyan-400 border-slate-700'
                }`}
                title="Toggle Tactical Audio Feedback [M]"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {onTriggerEstop && (
                <button
                  onClick={onTriggerEstop}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all shadow-[0_0_15px_rgba(225,29,72,0.5)] flex items-center gap-1.5 ml-1"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>1-Tap ESTOP</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Row: Time Machine Turn Scrubber (Turns 1 - 342) */}
          <div className="flex items-center gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-1.5 text-slate-400 text-[10px]">
              <RotateCw className="w-3 h-3 text-cyan-400" />
              <span>TIME MACHINE SCRUBBER:</span>
            </div>
            <input
              type="range"
              min={1}
              max={342}
              value={timelineTurn}
              onChange={(e) => setTimelineTurn(Number(e.target.value))}
              className="flex-1 accent-cyan-400 h-1.5 bg-slate-950 rounded-lg cursor-pointer"
            />
            <div className="text-[11px] text-cyan-300 font-bold whitespace-nowrap">
              Turn #{timelineTurn} / 342 <span className="text-slate-500 font-normal">({timelineTurn === 342 ? 'LIVE PRISTINE' : 'REPLAY STATE'})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Disposable Agent Spend Card Modal */}
      <DisposableCardModal
        isOpen={isCardModalOpen}
        onClose={() => setIsCardModalOpen(false)}
      />

      {/* Ephemeral Branch & 0.04 ms Undo Modal */}
      <EphemeralBranchModal
        isOpen={isBranchModalOpen}
        onClose={() => setIsBranchModalOpen(false)}
      />
    </div>
  );
};

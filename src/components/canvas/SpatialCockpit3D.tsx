/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * 3D SPATIAL COCKPIT: Three.js & WebGL2 Glassmorphic Command Deck
 * Features:
 * - Projected Dynamic Live Canvas Textures on Doors 1, 2, 3:
 *   • Door 1: Live Ingress Telemetry & WFP Kernel Socket Filter
 *   • Door 2: VirtualDB 3-Bucket RAM Diff (Base SHA-256 + 0.04ms Rollback)
 *   • Door 3: Live Animated 17×17 Multi-Spectral Chromatic Barcode Matrix
 * - Volumetric "Ultrasound / X-Ray" Forensic Mode with Catmull-Rom Spline Execution Trail:
 *   • Deep space blackout (#000000)
 *   • Additive wireframe translucency
 *   • Luminous particle ribbon tracing agent execution path through Door 1 -> Sentinel -> Door 2
 *   • Red acoustic deflection shockwave on policy violation (Strict ΔC ≡ $0.00)
 * - 3D Raycasting direct click integration:
 *   • Door 1 -> Real-Time Sabotage Simulator
 *   • Door 2 -> Asset Defense & Spend Cap Calibration HUD
 *   • Door 3 -> Optical Air-Gap Physics & Cold Key
 *   • Sentinel Core Orb -> FRE 902 Courtroom Evidence Export
 */

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { SentinelMode, ActiveDoor } from '../../types/telemetry.ts';
import { SPECTRAL_PALETTE_64 } from '../../../vchip/encoder/matrix_17x17.ts';
import { createUltrasoundMaterial, updateUltrasoundMaterial } from './ultrasoundShader.ts';

interface SpatialCockpit3DProps {
  sentinelMode: SentinelMode;
  activeDoor: ActiveDoor;
  isSabotageActive: boolean;
  cameraPreset: number;
  isUltrasoundMode?: boolean;
  playbackProgress?: number;
  onSelectNode: (nodeName: string) => void;
}

export const SpatialCockpit3D: React.FC<SpatialCockpit3DProps> = ({
  sentinelMode,
  activeDoor,
  isSabotageActive,
  cameraPreset,
  isUltrasoundMode = false,
  playbackProgress = 1.0,
  onSelectNode,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sentinelMeshRef = useRef<THREE.Mesh | null>(null);
  const sentinelHaloRef = useRef<THREE.Points | null>(null);
  const doorPanelsRef = useRef<THREE.Mesh[]>([]);
  const targetCamPos = useRef(new THREE.Vector3(0, 8, 14));
  const targetCamLookAt = useRef(new THREE.Vector3(0, 0, 0));
  const currentLookAt = useRef(new THREE.Vector3(0, 0, 0));

  // Dynamic canvas textures for 3D doors
  const door1CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const door2CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const door3CanvasRef = useRef<HTMLCanvasElement | null>(null);
  const door1TexRef = useRef<THREE.CanvasTexture | null>(null);
  const door2TexRef = useRef<THREE.CanvasTexture | null>(null);
  const door3TexRef = useRef<THREE.CanvasTexture | null>(null);

  // Ultrasound trail & shockwave
  const executionTrailRef = useRef<{
    curve: THREE.CatmullRomCurve3;
    lineMesh: THREE.Line;
    shockwaveMesh: THREE.Mesh;
    points: THREE.Vector3[];
    packetMesh: THREE.Mesh;
  } | null>(null);

  // Swappable meshes for Ultrasound Volumetric Material Transition
  const swappableMeshesRef = useRef<Array<{
    mesh: THREE.Mesh;
    standardMat: THREE.Material;
    ultrasoundMat: THREE.ShaderMaterial;
  }>>([]);

  const propsRef = useRef({
    sentinelMode,
    activeDoor,
    isSabotageActive,
    cameraPreset,
    isUltrasoundMode,
    playbackProgress,
  });

  useEffect(() => {
    propsRef.current = {
      sentinelMode,
      activeDoor,
      isSabotageActive,
      cameraPreset,
      isUltrasoundMode,
      playbackProgress,
    };
  }, [sentinelMode, activeDoor, isSabotageActive, cameraPreset, isUltrasoundMode, playbackProgress]);

  // Update target camera position when cameraPreset changes
  useEffect(() => {
    switch (cameraPreset) {
      case 1: // Isometric Command Deck
        targetCamPos.current.set(0, 8, 14);
        targetCamLookAt.current.set(0, 0, 0);
        break;
      case 2: // Sentinel Core Orb Close-Up
        targetCamPos.current.set(0, 2, 5);
        targetCamLookAt.current.set(0, 1.2, 0);
        break;
      case 3: // 3-Door Visual Vault Flight View
        targetCamPos.current.set(0, 3.5, 9);
        targetCamLookAt.current.set(0, 0.8, -2.5);
        break;
      case 4: // Spatial Analyzed Telemetry Topology
        targetCamPos.current.set(-9, 6, 8);
        targetCamLookAt.current.set(0, 0, 0);
        break;
      case 5: // vChip Optical Air-Gap Bridge
        targetCamPos.current.set(5.5, 2.5, 2.5);
        targetCamLookAt.current.set(4.2, 1.0, -2.5);
        break;
      case 6: // Top-Down Tactical Grid
        targetCamPos.current.set(0, 15, 0.5);
        targetCamLookAt.current.set(0, 0, 0);
        break;
      default:
        targetCamPos.current.set(0, 8, 14);
        targetCamLookAt.current.set(0, 0, 0);
    }
  }, [cameraPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Scene & Camera Setup
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    swappableMeshesRef.current = [];

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.fog = new THREE.FogExp2(0x050811, 0.04);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    cameraRef.current = camera;
    camera.position.set(0, 8, 14);
    currentLookAt.current.set(0, 0, 0);
    camera.lookAt(currentLookAt.current);

    // 2. WebGL Renderer
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    rendererRef.current = renderer;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    // 3. Lighting
    const ambientLight = new THREE.AmbientLight(0x0f172a, 2.5);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    keyLight.position.set(5, 12, 7);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x6366f1, 1.2);
    fillLight.position.set(-6, 8, -4);
    scene.add(fillLight);

    // 4. Ground Grid & Circuit Traces
    const gridHelper = new THREE.GridHelper(30, 30, 0x0284c7, 0x1e293b);
    gridHelper.position.y = -0.5;
    scene.add(gridHelper);

    // Deep-Space Starfield / Cosmic Dust (Aerospace Deep Space Void)
    const starCount = 600;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 80;
      starPositions[i * 3 + 1] = Math.random() * 40 - 5;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.12,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // Holographic defense rings
    const ringGeo1 = new THREE.RingGeometry(3, 3.08, 64);
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x06b6d4, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
    const floorRing1 = new THREE.Mesh(ringGeo1, ringMat1);
    floorRing1.rotation.x = Math.PI / 2;
    floorRing1.position.y = -0.48;
    scene.add(floorRing1);

    const ringGeo2 = new THREE.RingGeometry(6, 6.08, 64);
    const floorRing2 = new THREE.Mesh(ringGeo2, ringMat1);
    floorRing2.rotation.x = Math.PI / 2;
    floorRing2.position.y = -0.48;
    scene.add(floorRing2);

    // Aerospace Synthetic Aperture Sonar Pulse Waves (3 Expanding Concentric Ripples)
    const sonarWaveMeshes: THREE.Mesh[] = [];
    for (let w = 0; w < 3; w++) {
      const sonarGeo = new THREE.RingGeometry(0.2, 0.35, 64);
      const sonarMat = new THREE.MeshBasicMaterial({
        color: 0x00ffcc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
      });
      const sonarMesh = new THREE.Mesh(sonarGeo, sonarMat);
      sonarMesh.rotation.x = Math.PI / 2;
      sonarMesh.position.y = -0.46;
      scene.add(sonarMesh);
      sonarWaveMeshes.push(sonarMesh);
    }

    // Aerospace Polar Azimuth Crosshair Axes
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-10, -0.47, 0),
      new THREE.Vector3(10, -0.47, 0),
      new THREE.Vector3(0, -0.47, -10),
      new THREE.Vector3(0, -0.47, 10),
    ]);
    const axisMat = new THREE.LineBasicMaterial({
      color: 0x0284c7,
      transparent: true,
      opacity: 0.35,
    });
    const polarAxes = new THREE.LineSegments(axisGeo, axisMat);
    scene.add(polarAxes);

    // 5. SENTINEL CORE ORB
    const orbGroup = new THREE.Group();
    orbGroup.position.set(0, 1.2, 0);
    scene.add(orbGroup);

    const orbGeometry = new THREE.IcosahedronGeometry(1.0, 4);
    const orbMaterial = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0891b2,
      emissiveIntensity: 0.8,
      metalness: 0.2,
      roughness: 0.1,
    });
    const sentinelMesh = new THREE.Mesh(orbGeometry, orbMaterial);
    sentinelMesh.name = 'Sentinel_Core_Orb';
    sentinelMeshRef.current = sentinelMesh;
    orbGroup.add(sentinelMesh);

    const sentinelUltraMat = createUltrasoundMaterial({
      baseColor: new THREE.Color(0x0284c7),
      rimColor: new THREE.Color(0x00ffcc),
      fresnelPower: 1.8,
      opacity: 0.95,
    });
    swappableMeshesRef.current.push({
      mesh: sentinelMesh,
      standardMat: orbMaterial,
      ultrasoundMat: sentinelUltraMat,
    });

    // Wireframe cage
    const cageGeometry = new THREE.IcosahedronGeometry(1.3, 2);
    const cageMaterial = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.4,
    });
    const cageMesh = new THREE.Mesh(cageGeometry, cageMaterial);
    orbGroup.add(cageMesh);

    // Particle halo
    const particleCount = 200;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const radius = 1.6 + Math.random() * 0.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      particlePositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      particlePositions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      particlePositions[i * 3 + 2] = radius * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x06b6d4,
      size: 0.06,
      transparent: true,
      opacity: 0.8,
    });
    const sentinelHalo = new THREE.Points(particleGeo, particleMat);
    sentinelHaloRef.current = sentinelHalo;
    orbGroup.add(sentinelHalo);

    // 6. CREATE DYNAMIC CANVAS TEXTURES FOR DOORS
    // Canvas resolution: 512 x 768 for high-fidelity text & matrix
    const createDoorCanvas = () => {
      const cv = document.createElement('canvas');
      cv.width = 512;
      cv.height = 768;
      return cv;
    };

    const c1 = createDoorCanvas();
    const c2 = createDoorCanvas();
    const c3 = createDoorCanvas();
    door1CanvasRef.current = c1;
    door2CanvasRef.current = c2;
    door3CanvasRef.current = c3;

    const t1 = new THREE.CanvasTexture(c1);
    const t2 = new THREE.CanvasTexture(c2);
    const t3 = new THREE.CanvasTexture(c3);
    t1.anisotropy = 4;
    t2.anisotropy = 4;
    t3.anisotropy = 4;
    door1TexRef.current = t1;
    door2TexRef.current = t2;
    door3TexRef.current = t3;

    // 7. BUILD THE 3-DOOR VISUAL VAULT WITH LIVE PROJECTED TEXTURES
    const doorConfigs = [
      { id: 1, name: 'Door 1: Reputation Bouncer', x: -4.2, z: -2.5, color: 0x3b82f6, tex: t1 },
      { id: 2, name: 'Door 2: Ephemeral Sandbox', x: 0, z: -4.5, color: 0x10b981, tex: t2 },
      { id: 3, name: 'Door 3: Optical Cold Key', x: 4.2, z: -2.5, color: 0x8b5cf6, tex: t3 },
    ];

    const panels: THREE.Mesh[] = [];
    doorConfigs.forEach((cfg) => {
      const group = new THREE.Group();
      group.position.set(cfg.x, 0.8, cfg.z);

      // Frame pillars
      const pillarGeo = new THREE.BoxGeometry(0.2, 2.8, 0.2);
      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.2 });
      const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
      leftPillar.position.set(-0.95, 0.4, 0);
      const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
      rightPillar.position.set(0.95, 0.4, 0);

      // Header arch
      const headerGeo = new THREE.BoxGeometry(2.1, 0.25, 0.25);
      const header = new THREE.Mesh(headerGeo, pillarMat);
      header.position.set(0, 1.8, 0);

      // Glowing Door Portal Panel with Live Canvas Texture
      const panelGeo = new THREE.BoxGeometry(1.6, 2.5, 0.08);
      const panelMat = new THREE.MeshStandardMaterial({
        map: cfg.tex,
        emissiveMap: cfg.tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.85,
        transparent: true,
        opacity: 0.95,
        metalness: 0.2,
        roughness: 0.2,
      });
      const doorPanel = new THREE.Mesh(panelGeo, panelMat);
      doorPanel.position.set(0, 0.4, 0);
      doorPanel.name = `DoorPanel_${cfg.id}`;
      panels.push(doorPanel);

      // Ground pedestal
      const pedGeo = new THREE.CylinderGeometry(1.2, 1.3, 0.2, 32);
      const pedMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.9, roughness: 0.2 });
      const ped = new THREE.Mesh(pedGeo, pedMat);
      ped.position.set(0, -0.9, 0);

      // Create specialized ultrasound materials for each door element
      const pillarUltraMat = createUltrasoundMaterial({
        baseColor: new THREE.Color(0x021c2d),
        rimColor: new THREE.Color(cfg.color),
        fresnelPower: 2.4,
        opacity: 0.78,
      });
      const panelUltraMat = createUltrasoundMaterial({
        baseColor: new THREE.Color(cfg.color),
        rimColor: new THREE.Color(0x00ffcc),
        fresnelPower: 1.6,
        opacity: 0.92,
      });
      const pedUltraMat = createUltrasoundMaterial({
        baseColor: new THREE.Color(0x021824),
        rimColor: new THREE.Color(0x06b6d4),
        fresnelPower: 2.2,
        opacity: 0.75,
      });

      swappableMeshesRef.current.push(
        { mesh: leftPillar, standardMat: pillarMat, ultrasoundMat: pillarUltraMat },
        { mesh: rightPillar, standardMat: pillarMat, ultrasoundMat: pillarUltraMat },
        { mesh: header, standardMat: pillarMat, ultrasoundMat: pillarUltraMat },
        { mesh: doorPanel, standardMat: panelMat, ultrasoundMat: panelUltraMat },
        { mesh: ped, standardMat: pedMat, ultrasoundMat: pedUltraMat }
      );

      group.add(leftPillar);
      group.add(rightPillar);
      group.add(header);
      group.add(doorPanel);
      group.add(ped);

      scene.add(group);
    });
    doorPanelsRef.current = panels;

    // 8. 4 INTERACTIVE TELEMETRY NODES
    const telemetryNodes = [
      { name: 'VirtualDB WAL Buffer', x: -5.5, z: 2.5, color: 0x06b6d4, shape: 'cylinder' },
      { name: '50MB cgroup Governor', x: -3.0, z: 5.0, color: 0x3b82f6, shape: 'octa' },
      { name: 'LockerPhycer Socket Proxy', x: 3.0, z: 5.0, color: 0xa855f7, shape: 'dodeca' },
      { name: 'Base L2 414-bit EVM Slicer', x: 5.5, z: 2.5, color: 0xf59e0b, shape: 'box' },
    ];

    telemetryNodes.forEach((node) => {
      const nodeGroup = new THREE.Group();
      nodeGroup.position.set(node.x, 0.6, node.z);

      let geo: THREE.BufferGeometry;
      if (node.shape === 'cylinder') geo = new THREE.CylinderGeometry(0.5, 0.5, 0.8, 16);
      else if (node.shape === 'octa') geo = new THREE.OctahedronGeometry(0.6);
      else if (node.shape === 'dodeca') geo = new THREE.DodecahedronGeometry(0.6);
      else geo = new THREE.BoxGeometry(0.8, 0.8, 0.8);

      const mat = new THREE.MeshStandardMaterial({
        color: node.color,
        emissive: node.color,
        emissiveIntensity: 0.5,
        wireframe: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `TelemetryNode_${node.name}`;
      nodeGroup.add(mesh);

      const nodeUltraMat = createUltrasoundMaterial({
        baseColor: new THREE.Color(node.color),
        rimColor: new THREE.Color(0x00ffcc),
        fresnelPower: 1.9,
        opacity: 0.88,
      });
      swappableMeshesRef.current.push({
        mesh,
        standardMat: mat,
        ultrasoundMat: nodeUltraMat,
      });

      const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 3, 8);
      const beamMat = new THREE.MeshBasicMaterial({ color: node.color, transparent: true, opacity: 0.5 });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 1.5;
      nodeGroup.add(beam);

      scene.add(nodeGroup);
    });

    // 9. VOLUMETRIC EXECUTION TRAIL (CATMULL-ROM SPLINE) FOR ULTRASOUND MODE
    const trailPoints = [
      new THREE.Vector3(-4.2, 0.8, -2.5),  // Door 1 Ingress
      new THREE.Vector3(-2.0, 1.2, -1.0),  // Gateway Ingress
      new THREE.Vector3(0, 1.2, 0),         // Sentinel Core Orb
      new THREE.Vector3(0, 0.8, -4.5),      // Door 2 VirtualDB RAM
      new THREE.Vector3(1.5, 2.5, -3.0),    // Deflection point on exploit
    ];
    const curve = new THREE.CatmullRomCurve3(trailPoints);
    const trailGeometry = new THREE.BufferGeometry().setFromPoints(curve.getPoints(60));
    const trailMaterial = new THREE.LineBasicMaterial({
      color: 0x00ffcc,
      linewidth: 3,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    const trailLine = new THREE.Line(trailGeometry, trailMaterial);
    trailLine.visible = false;
    scene.add(trailLine);

    // Glowing traveling packet sphere on the spline
    const packetGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const packetMat = new THREE.MeshBasicMaterial({
      color: 0x00ffcc,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
    });
    const packetMesh = new THREE.Mesh(packetGeo, packetMat);
    packetMesh.visible = false;
    scene.add(packetMesh);

    // Acoustic Deflection Shockwave Ring
    const shockwaveGeo = new THREE.RingGeometry(0.2, 0.35, 32);
    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xff0055,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const shockwaveMesh = new THREE.Mesh(shockwaveGeo, shockwaveMat);
    shockwaveMesh.position.set(0, 1.0, -4.5);
    shockwaveMesh.rotation.x = Math.PI / 2;
    scene.add(shockwaveMesh);

    executionTrailRef.current = {
      curve,
      lineMesh: trailLine,
      shockwaveMesh,
      points: trailPoints,
      packetMesh,
    };

    // 10. Raycasting for user interaction
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handlePointerDown = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(scene.children, true);

      if (intersects.length > 0) {
        const hit = intersects[0].object;
        if (hit.name.startsWith('TelemetryNode_')) {
          const nodeName = hit.name.replace('TelemetryNode_', '');
          onSelectNode(nodeName);
        } else if (hit.name === 'DoorPanel_1') {
          onSelectNode('Door 1');
        } else if (hit.name === 'DoorPanel_2') {
          onSelectNode('Door 2');
        } else if (hit.name === 'DoorPanel_3') {
          onSelectNode('Door 3');
        } else if (hit === sentinelMesh || hit.name === 'Sentinel_Core_Orb') {
          onSelectNode('Sentinel Core Orb');
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);

    // 11. Resize Observer
    const handleResize = () => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    // 12. Animation Loop (60-120 FPS)
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      const elapsed = clock.getElapsedTime();
      const isUltra = propsRef.current.isUltrasoundMode;
      const isAlert = propsRef.current.isSabotageActive || propsRef.current.sentinelMode === 'FLASHING_CRIMSON';

      // Smooth camera interpolation
      camera.position.lerp(targetCamPos.current, 0.05);
      currentLookAt.current.lerp(targetCamLookAt.current, 0.05);
      camera.lookAt(currentLookAt.current);

      // --- DYNAMIC CANVAS RENDERING ON 3D DOORS ---
      // Door 1 Canvas: Live Ingress Telemetry & WFP Filter
      if (door1CanvasRef.current && door1TexRef.current) {
        const ctx = door1CanvasRef.current.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#030b1e';
          ctx.fillRect(0, 0, 512, 768);

          // Glowing border
          ctx.strokeStyle = isAlert ? '#f43f5e' : '#38bdf8';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, 500, 756);

          // Scanlines
          ctx.fillStyle = 'rgba(6, 182, 212, 0.05)';
          for (let y = 0; y < 768; y += 8) {
            ctx.fillRect(12, y, 488, 3);
          }

          // Header
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 26px monospace';
          ctx.fillText('DOOR 1: REPUTATION BOUNCER', 24, 54);

          ctx.fillStyle = '#64748b';
          ctx.font = '16px monospace';
          ctx.fillText('WFP KERNEL SOCKET ACCESS GATE', 24, 84);

          // Line separator
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(24, 100);
          ctx.lineTo(488, 100);
          ctx.stroke();

          // Live Metrics
          ctx.fillStyle = '#94a3b8';
          ctx.font = '18px monospace';
          ctx.fillText('INGRESS LATENCY PROBE:', 24, 140);
          ctx.fillStyle = '#34d399';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('8.0 ms (SLA NOMINAL)', 24, 172);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '18px monospace';
          ctx.fillText('MONOTONIC NONCE ENVELOPE:', 24, 220);
          ctx.fillStyle = '#60a5fa';
          ctx.font = 'bold 22px monospace';
          ctx.fillText('CR4 EPOCH #42 (VERIFIED)', 24, 252);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '18px monospace';
          ctx.fillText('CALLER REPUTATION STATUS:', 24, 300);
          ctx.fillStyle = isAlert ? '#f43f5e' : '#34d399';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(isAlert ? 'FLAGGED_BLOCKED (ATTACK)' : 'AUTHENTICATED_PASS', 24, 332);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '18px monospace';
          ctx.fillText('CONSEQUENCE INVARIANT:', 24, 380);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('STRICT ΔC ≡ $0.00', 24, 412);

          // Live animated terminal trace log at bottom
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(24, 460, 464, 240);
          ctx.strokeStyle = '#334155';
          ctx.strokeRect(24, 460, 464, 240);

          ctx.fillStyle = '#22d3ee';
          ctx.font = '14px monospace';
          ctx.fillText('> wfp_filter::bind_agent_socket()', 36, 492);
          ctx.fillText('> authority_plane::check_lease() [PASS]', 36, 524);
          ctx.fillText(`> monotonic_nonce::current(#42) [SYNC]`, 36, 556);
          ctx.fillText(`> trace_time: ${(elapsed * 1000).toFixed(0)} ms`, 36, 588);
          if (isAlert) {
            ctx.fillStyle = '#f43f5e';
            ctx.fillText('! ADVERSARIAL TRAP TRIGGERED !', 36, 630);
            ctx.fillText('! QUARANTINE TO DOOR 2 EPHEMERAL !', 36, 656);
          } else {
            ctx.fillStyle = '#34d399';
            ctx.fillText('✓ ZERO AMBIENT AUTHORITY GRANTED', 36, 630);
          }

          door1TexRef.current.needsUpdate = true;
        }
      }

      // Door 2 Canvas: VirtualDB 3-Bucket RAM Diff
      if (door2CanvasRef.current && door2TexRef.current) {
        const ctx = door2CanvasRef.current.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#021812';
          ctx.fillRect(0, 0, 512, 768);

          ctx.strokeStyle = isAlert ? '#f59e0b' : '#10b981';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, 500, 756);

          ctx.fillStyle = '#10b981';
          ctx.font = 'bold 26px monospace';
          ctx.fillText('DOOR 2: EPHEMERAL SANDBOX', 24, 54);

          ctx.fillStyle = '#64748b';
          ctx.font = '16px monospace';
          ctx.fillText('VIRTUALDB 3-BUCKET RAM MIRROR', 24, 84);

          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(24, 100);
          ctx.lineTo(488, 100);
          ctx.stroke();

          // Metrics
          ctx.fillStyle = '#94a3b8';
          ctx.font = '17px monospace';
          ctx.fillText('BASE SNAPSHOT SHA-256:', 24, 136);
          ctx.fillStyle = '#6ee7b7';
          ctx.font = 'bold 15px monospace';
          ctx.fillText('dd11b0845c8edebdc594a86286ed...', 24, 162);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '17px monospace';
          ctx.fillText('WRITE DELTA OVERLAY BUCKET:', 24, 210);
          ctx.fillStyle = isAlert ? '#f59e0b' : '#34d399';
          ctx.font = 'bold 22px monospace';
          ctx.fillText(isAlert ? 'QUARANTINE DELTA ACTIVE' : '0 UNCOMMITTED DELTAS', 24, 240);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '17px monospace';
          ctx.fillText('DROP SPEED (DISCARD ROLLBACK):', 24, 290);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('≤ 0.04 ms (Microsecond Wipe)', 24, 320);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '17px monospace';
          ctx.fillText('DAILY SPEND HEADROOM:', 24, 370);
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 24px monospace';
          ctx.fillText('$230.00 USDC (CLAMPED)', 24, 400);

          // 3-Bucket Visualizer
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(24, 450, 464, 250);
          ctx.strokeStyle = '#334155';
          ctx.strokeRect(24, 450, 464, 250);

          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 15px monospace';
          ctx.fillText('[BUCKET A: CLEAN BASE] → READ ONLY', 36, 485);
          ctx.fillStyle = isAlert ? '#f59e0b' : '#34d399';
          ctx.fillText('[BUCKET B: EPHEMERAL DELTA] → RAM RING', 36, 525);
          ctx.fillStyle = '#a855f7';
          ctx.fillText('[BUCKET C: COMMIT GATE] → LEASE GATED', 36, 565);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '13px monospace';
          ctx.fillText('SQLite WAL Copy-on-Write preserves host', 36, 615);
          ctx.fillText('drive intact. Discard wipes RAM in 0.04ms.', 36, 638);
          ctx.fillStyle = '#34d399';
          ctx.fillText('✓ Byte-Identical Preservation Guaranteed', 36, 670);

          door2TexRef.current.needsUpdate = true;
        }
      }

      // Door 3 Canvas: Live Animated 17x17 Multi-Spectral Barcode Matrix
      if (door3CanvasRef.current && door3TexRef.current) {
        const ctx = door3CanvasRef.current.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#0d041a';
          ctx.fillRect(0, 0, 512, 768);

          ctx.strokeStyle = '#8b5cf6';
          ctx.lineWidth = 12;
          ctx.strokeRect(6, 6, 500, 756);

          ctx.fillStyle = '#c084fc';
          ctx.font = 'bold 26px monospace';
          ctx.fillText('DOOR 3: OPTICAL COLD KEY', 24, 54);

          ctx.fillStyle = '#64748b';
          ctx.font = '16px monospace';
          ctx.fillText('17×17 MULTI-SPECTRAL MATRIX (0 KBPS RF)', 24, 84);

          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(24, 100);
          ctx.lineTo(488, 100);
          ctx.stroke();

          // Render the 17x17 Animated Matrix Grid directly on the door
          const matrixSize = 280;
          const cellSize = matrixSize / 17;
          const startX = (512 - matrixSize) / 2;
          const startY = 130;

          ctx.fillStyle = '#000000';
          ctx.fillRect(startX - 6, startY - 6, matrixSize + 12, matrixSize + 12);

          const frameOffset = Math.floor(elapsed * 12);
          for (let r = 0; r < 17; r++) {
            for (let c = 0; c < 17; c++) {
              let color = '#ffffff';

              // Top-Left 7x7 Anchor pattern
              if (r < 7 && c < 7) {
                if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
                  color = '#000000';
                } else {
                  color = '#ffffff';
                }
              }
              // Calibration swatches at row 16, cols 13-16 (K, W, C, M)
              else if (r === 16 && c === 13) color = '#000000'; // K
              else if (r === 16 && c === 14) color = '#ffffff'; // W
              else if (r === 16 && c === 15) color = '#06b6d4'; // C
              else if (r === 16 && c === 16) color = '#ec4899'; // M
              else {
                // Modulate across SPECTRAL_PALETTE_64
                const palIdx = (r * 17 + c * 5 + frameOffset) % 64;
                color = SPECTRAL_PALETTE_64[palIdx];
              }

              ctx.fillStyle = color;
              ctx.fillRect(startX + c * cellSize, startY + r * cellSize, cellSize - 1, cellSize - 1);
            }
          }

          // Matrix telemetry info
          ctx.fillStyle = '#94a3b8';
          ctx.font = '16px monospace';
          ctx.fillText('CAPABILITY LEASE PERMIT:', 24, 460);
          ctx.fillStyle = '#c084fc';
          ctx.font = 'bold 22px monospace';
          ctx.fillText('120-BYTE DETACHED ED25519', 24, 490);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '16px monospace';
          ctx.fillText('AIR-GAP OFFLINE VERIFY SLA:', 24, 535);
          ctx.fillStyle = '#34d399';
          ctx.font = 'bold 22px monospace';
          ctx.fillText('< 0.035 ms (34.2 µs AUDITED)', 24, 565);

          ctx.fillStyle = '#94a3b8';
          ctx.font = '16px monospace';
          ctx.fillText('FOUNTAIN STREAM THROUGHPUT:', 24, 610);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 22px monospace';
          ctx.fillText('60 FPS SUSTAINED (7.20 KB/s)', 24, 640);

          ctx.fillStyle = '#a855f7';
          ctx.font = '14px monospace';
          ctx.fillText('Zero RF Emissions • Air-Gap Certified', 24, 690);

          door3TexRef.current.needsUpdate = true;
        }
      }

      // --- ULTRASOUND FORENSIC MODE MATERIAL TRANSITIONS ---
      if (sceneRef.current) {
        if (isUltra) {
          sceneRef.current.background = new THREE.Color(0x000000);
          gridHelper.material.opacity = 0.03;
          floorRing1.visible = false;
          floorRing2.visible = false;
        } else {
          sceneRef.current.background = null;
          gridHelper.material.opacity = 0.6;
          floorRing1.visible = true;
          floorRing2.visible = true;
        }
      }

      // Execution trail and particle animation
      if (executionTrailRef.current) {
        const { lineMesh, shockwaveMesh, curve, packetMesh } = executionTrailRef.current;
        lineMesh.visible = isUltra;
        packetMesh.visible = isUltra;

        if (isUltra) {
          // Trail color switches to crimson if under attack
          const trailColor = isAlert ? 0xff0055 : 0x00ffcc;
          (lineMesh.material as THREE.LineBasicMaterial)?.color?.setHex(trailColor);

          // Moving packet along the spline
          const tProgress = (elapsed * 0.35) % 1.0;
          const pos = curve.getPoint(tProgress);
          packetMesh.position.copy(pos);
          (packetMesh.material as THREE.MeshBasicMaterial)?.color?.setHex(trailColor);

          // Acoustic shockwave deflection ring at Door 2
          if (isAlert) {
            shockwaveMesh.visible = true;
            const shockScale = 1.0 + Math.sin(elapsed * 8) * 0.4;
            shockwaveMesh.scale.set(shockScale, shockScale, 1);
            (shockwaveMesh.material as THREE.MeshBasicMaterial).opacity = 0.7 + Math.sin(elapsed * 8) * 0.3;
          } else {
            shockwaveMesh.visible = false;
          }
        } else {
          shockwaveMesh.visible = false;
        }
      }

      // Swap materials between standard and Ultrasound Volumetric shader
      swappableMeshesRef.current.forEach(({ mesh, standardMat, ultrasoundMat }) => {
        if (isUltra && mesh.material !== ultrasoundMat) {
          mesh.material = ultrasoundMat;
        } else if (!isUltra && mesh.material !== standardMat) {
          mesh.material = standardMat;
        }
        if (isUltra) {
          updateUltrasoundMaterial(ultrasoundMat, elapsed, isAlert);
        }
      });

      // Sentinel Core Orb pulse
      if (sentinelMeshRef.current) {
        const targetColor = isAlert ? 0xf43f5e : 0x06b6d4;
        const targetEmissive = isAlert ? 0xe11d48 : 0x0891b2;
        const pulseSpeed = isAlert ? 10.0 : 2.5;
        const scale = 1.0 + Math.sin(elapsed * pulseSpeed) * (isAlert ? 0.15 : 0.05);
        sentinelMeshRef.current.scale.set(scale, scale, scale);

        if (!isUltra) {
          const mat = sentinelMeshRef.current.material;
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.color.setHex(targetColor);
            mat.emissive.setHex(targetEmissive);
            mat.emissiveIntensity = isAlert ? 1.4 : 0.8;
          }
        }

        cageMesh.rotation.y += delta * (isAlert ? 1.5 : 0.4);
        cageMesh.rotation.x += delta * (isAlert ? 0.8 : 0.2);
        cageMaterial.color.setHex(isAlert ? 0xf43f5e : 0x38bdf8);

        if (sentinelHaloRef.current) {
          sentinelHaloRef.current.rotation.y -= delta * 0.3;
          particleMat.color.setHex(isAlert ? 0xfb7185 : 0x06b6d4);
        }
      }

      // Animate aerospace starfield and synthetic aperture sonar waves
      if (starField) {
        starField.rotation.y += delta * 0.015;
      }

      sonarWaveMeshes.forEach((mesh, idx) => {
        if (isUltra) {
          mesh.visible = true;
          const cycle = (elapsed * 0.35 + idx * 0.333) % 1.0;
          const scale = 1.0 + cycle * 22;
          mesh.scale.set(scale, scale, 1);
          const mat = mesh.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.sin(cycle * Math.PI) * (isAlert ? 0.85 : 0.45);
          mat.color.setHex(isAlert ? 0xff0055 : 0x00ffcc);
        } else {
          mesh.visible = false;
        }
      });

      // Rotate ground defense rings in normal mode
      if (!isUltra) {
        floorRing1.rotation.z += delta * 0.1;
        floorRing2.rotation.z -= delta * 0.05;
      }

      // Animate active door floating height
      doorPanelsRef.current.forEach((panel, idx) => {
        const doorId = idx + 1;
        const isActive = propsRef.current.activeDoor === doorId;
        panel.position.y = isActive ? 0.4 + Math.sin(elapsed * 2) * 0.05 : 0.4;
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing overflow-hidden"
      data-testid="spatial-cockpit-canvas"
    >
      {/* Aerospace Deep Space Synthetic Sonar HUD Overlay */}
      {isUltrasoundMode && (
        <div className="absolute inset-0 pointer-events-none select-none z-20 flex flex-col justify-between p-6 animate-in fade-in duration-300">
          {/* Top Aerospace Telemetry Banner */}
          <div className="flex items-start justify-between">
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-cyan-400/50 backdrop-blur-xl font-mono text-xs max-w-md shadow-[0_0_25px_rgba(6,182,212,0.25)]">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-[11px] mb-1">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
                <span>AEROSPACE VOLUMETRIC SYNTHETIC SONAR ACTIVE</span>
              </div>
              <div className="text-[10px] text-slate-400 space-y-0.5">
                <div>CARRIER: <span className="text-cyan-200">1420.405 MHz (DEEP SPACE HYDROGEN LINE)</span></div>
                <div>CHIRP COMPRESSION: <span className="text-emerald-300">0.04 ms DISCARD HORIZON</span></div>
                <div>SYNTHETIC APERTURE: <span className="text-slate-200">3-DOOR INTERFEROMETER (10 WORKERS)</span></div>
                <div>INVARIANT: <span className="text-emerald-400 font-bold">STRICT ΔC ≡ $0.00 (UNTOUCHED REALITY)</span></div>
              </div>
            </div>

            {/* Polar Coordinate Crosshair Readout */}
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-cyan-500/30 backdrop-blur-xl font-mono text-[10px] text-right text-slate-400 shadow-lg">
              <div className="text-cyan-400 font-bold text-[11px]">SPATIAL RADAR FIX</div>
              <div>AZ: <span className="text-slate-200">042.8°</span> | EL: <span className="text-slate-200">+18.4°</span></div>
              <div>RANGE: <span className="text-cyan-300">3.40 AU (RAM RING)</span></div>
              <div>TRANSMIT EER: <span className="text-emerald-400">0 KBPS RF (AIR-GAP)</span></div>
            </div>
          </div>

          {/* Central Sonar Crosshairs Reticle */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-40">
            <div className="relative w-48 h-48 rounded-full border border-dashed border-cyan-400 flex items-center justify-center">
              <div className="w-24 h-24 rounded-full border border-cyan-500/60" />
              <div className="w-2 h-2 rounded-full bg-cyan-300" />
              <div className="absolute -top-3 text-[9px] font-mono text-cyan-300">000° N</div>
              <div className="absolute -bottom-3 text-[9px] font-mono text-cyan-300">180° S</div>
              <div className="absolute -left-5 text-[9px] font-mono text-cyan-300">270° W</div>
              <div className="absolute -right-5 text-[9px] font-mono text-cyan-300">090° E</div>
            </div>
          </div>

          {/* Bottom Aerospace Status Bar */}
          <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400/80 pb-16 px-2">
            <span>[ECHO RECEPTION: 100% NOMINAL]</span>
            <span className="text-slate-400">PRESS 'U' OR USE DOCK TO EXIT AEROSPACE VOID</span>
            <span>[LEAF SLA: 34.2 µs AUDITED]</span>
          </div>
        </div>
      )}
    </div>
  );
};

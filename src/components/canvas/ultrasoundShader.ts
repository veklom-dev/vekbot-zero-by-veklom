/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Ultrasound / Aerospace Sonar Volumetric Shader Material
 * Renders Three.js meshes with a translucent, neon wireframe and volumetric
 * Fresnel edge glow, procedural acoustic scanlines, and additive blending.
 */

import * as THREE from 'three';

const ultrasoundVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uDisplacement;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;

    // Subtle acoustic micro-displacement on the surface
    vec3 displaced = position + normal * (sin(position.y * 12.0 + uTime * 4.0) * uDisplacement * 0.015);
    vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);
    vViewDir = normalize(-mvPosition.xyz);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ultrasoundFragmentShader = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uRimColor;
  uniform float uTime;
  uniform float uFresnelPower;
  uniform float uScanlineDensity;
  uniform float uScanlineSpeed;
  uniform float uOpacity;
  uniform float uWireframeThickness;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    // 1. Volumetric Fresnel Rim Detection (brightest at glancing angles)
    float dotNV = abs(dot(vNormal, vViewDir));
    float fresnel = pow(1.0 - max(0.0, dotNV), uFresnelPower);

    // 2. Procedural Acoustic Traveling Sonar Scanlines (vertical sweep)
    float scanline = sin(vWorldPos.y * uScanlineDensity - uTime * uScanlineSpeed);
    scanline = smoothstep(0.4, 0.95, scanline * 0.5 + 0.5);

    // 3. Volumetric Cross-Section Wireframe Grid (procedural UV grid lines)
    vec2 grid = abs(fract(vUv * 16.0 - 0.5) - 0.5) / fwidth(vUv * 16.0);
    float line = min(grid.x, grid.y);
    float wireframe = 1.0 - min(line, 1.0);

    // 4. Acoustic Depth Ripple (simulating sound waves traveling through medium)
    float wave = sin(length(vWorldPos.xz) * 5.0 - uTime * 3.0) * 0.5 + 0.5;

    // 5. Composite Luminescence
    vec3 color = mix(uBaseColor, uRimColor, fresnel * 0.75 + wireframe * 0.5);
    color += uRimColor * (scanline * 0.6 + wave * 0.2);

    // 6. Translucent Depth Attenuation
    float alpha = clamp(
      fresnel * 0.8 + 
      wireframe * 0.5 + 
      scanline * 0.35 + 
      0.12, 
      0.0, 
      0.95
    ) * uOpacity;

    gl_FragColor = vec4(color, alpha);
  }
`;

export interface UltrasoundShaderOptions {
  baseColor?: THREE.Color;
  rimColor?: THREE.Color;
  fresnelPower?: number;
  scanlineDensity?: number;
  scanlineSpeed?: number;
  displacement?: number;
  opacity?: number;
  isAlert?: boolean;
}

/**
 * Creates a configured Three.js ShaderMaterial for Ultrasound Volumetric Inspection
 */
export function createUltrasoundMaterial(options: UltrasoundShaderOptions = {}): THREE.ShaderMaterial {
  const isAlert = options.isAlert ?? false;
  const baseColor = options.baseColor ?? (isAlert ? new THREE.Color(0x990022) : new THREE.Color(0x0284c7));
  const rimColor = options.rimColor ?? (isAlert ? new THREE.Color(0xff0055) : new THREE.Color(0x00ffcc));

  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0.0 },
      uBaseColor: { value: baseColor },
      uRimColor: { value: rimColor },
      uFresnelPower: { value: options.fresnelPower ?? 2.2 },
      uScanlineDensity: { value: options.scanlineDensity ?? 36.0 },
      uScanlineSpeed: { value: options.scanlineSpeed ?? 4.5 },
      uDisplacement: { value: options.displacement ?? 1.0 },
      uOpacity: { value: options.opacity ?? 0.88 },
      uWireframeThickness: { value: 1.0 },
    },
    vertexShader: ultrasoundVertexShader,
    fragmentShader: ultrasoundFragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

/**
 * Updates an ultrasound shader material's uniforms each frame
 */
export function updateUltrasoundMaterial(
  material: THREE.ShaderMaterial, 
  elapsedTime: number, 
  isAlert: boolean = false
) {
  if (!material.uniforms) return;
  material.uniforms.uTime.value = elapsedTime;
  
  if (isAlert) {
    material.uniforms.uBaseColor.value.setHex(0x990022);
    material.uniforms.uRimColor.value.setHex(0xff0055);
    material.uniforms.uScanlineSpeed.value = 8.0;
  } else {
    material.uniforms.uBaseColor.value.setHex(0x0284c7);
    material.uniforms.uRimColor.value.setHex(0x00ffcc);
    material.uniforms.uScanlineSpeed.value = 4.5;
  }
}

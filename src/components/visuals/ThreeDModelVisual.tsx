import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import type { ThreeDModelId, ThreeDModelVisualBlock } from '../../types/visual';

export interface ThreeDModelVisualProps {
  block: ThreeDModelVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onRegisterExporter?: (exporter: (() => string | null) | null) => void;
}

const MODEL_DESCRIPTIONS: Record<ThreeDModelId, { subtitle: string; legend: Array<{ label: string; color: string }> }> = {
  solar_system: {
    subtitle: 'Sun, orbital rings, and inner/outer planets with axial tilts.',
    legend: [
      { label: 'Sun', color: '#F59E0B' },
      { label: 'Earth', color: '#3B82F6' },
      { label: 'Mars', color: '#EF4444' },
      { label: 'Saturn', color: '#EAB308' },
    ],
  },
  atom_bohr: {
    subtitle: 'Nucleus of protons & neutrons surrounded by quantized electron shells.',
    legend: [
      { label: 'Proton (+)', color: '#EF4444' },
      { label: 'Neutron (0)', color: '#94A3B8' },
      { label: 'Electron (-)', color: '#22D3EE' },
    ],
  },
  dna_helix: {
    subtitle: 'Right-handed double helix with antiparallel sugar-phosphate backbones and base pairs.',
    legend: [
      { label: 'Backbone', color: '#8B5CF6' },
      { label: 'A–T pair', color: '#22D3EE' },
      { label: 'G–C pair', color: '#10B981' },
    ],
  },
  molecule_ch4: {
    subtitle: 'Methane (CH4) tetrahedral geometry with 109.5° H–C–H bond angles.',
    legend: [
      { label: 'Carbon (C)', color: '#475569' },
      { label: 'Hydrogen (H)', color: '#E2E8F0' },
    ],
  },
  molecule_h2o: {
    subtitle: 'Water (H2O) bent molecular geometry with 104.5° H–O–H angle and lone pairs.',
    legend: [
      { label: 'Oxygen (O)', color: '#EF4444' },
      { label: 'Hydrogen (H)', color: '#E2E8F0' },
      { label: 'Lone pair', color: '#38BDF8' },
    ],
  },
  molecule_benzene: {
    subtitle: 'Benzene (C6H6) planar hexagonal ring with delocalized π-electron cloud.',
    legend: [
      { label: 'Carbon (C)', color: '#475569' },
      { label: 'Hydrogen (H)', color: '#E2E8F0' },
      { label: 'π-Cloud', color: '#8B5CF6' },
    ],
  },
};

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createCylinderBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, Math.max(len, 0.001), 16);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function buildSolarSystem(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  // Sun with layered corona shell
  const sunGeo = new THREE.SphereGeometry(1.05, 32, 24);
  const sunMat = new THREE.MeshStandardMaterial({
    color: '#FBBF24',
    emissive: '#F59E0B',
    emissiveIntensity: 1.4,
    roughness: 0.45,
    metalness: 0.0,
  });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  root.add(sun);

  const coronaGeo = new THREE.SphereGeometry(1.24, 24, 18);
  const coronaMat = new THREE.MeshBasicMaterial({
    color: '#FDE68A',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  root.add(new THREE.Mesh(coronaGeo, coronaMat));

  const planets = [
    { r: 1.75, size: 0.14, color: '#94A3B8', speed: 1.9, phase: 0.2 },
    { r: 2.3, size: 0.22, color: '#D97706', speed: 1.35, phase: 1.8 },
    { r: 3.0, size: 0.26, color: '#2563EB', speed: 1.0, phase: 3.1, hasMoon: true },
    { r: 3.7, size: 0.2, color: '#DC2626', speed: 0.78, phase: 4.9 },
    { r: 4.65, size: 0.52, color: '#D6A96E', speed: 0.45, phase: 0.9, hasBands: true },
    { r: 5.75, size: 0.42, color: '#EAB308', speed: 0.31, phase: 2.7, hasRing: true },
  ];

  planets.forEach((p) => {
    const orbitGeo = new THREE.TorusGeometry(p.r, 0.015, 8, 96);
    const orbitMat = new THREE.MeshBasicMaterial({
      color: '#64748B',
      transparent: true,
      opacity: 0.4,
    });
    const orbit = new THREE.Mesh(orbitGeo, orbitMat);
    orbit.rotation.x = Math.PI / 2;
    root.add(orbit);

    const pivot = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(p.size, 24, 18),
      new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: p.hasRing ? 0.65 : 0.42,
        metalness: 0.12,
      })
    );
    mesh.position.x = p.r;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    pivot.add(mesh);

    if (p.hasMoon) {
      const moonPivot = new THREE.Group();
      moonPivot.position.copy(mesh.position);
      const moon = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 16, 12),
        new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.85, metalness: 0.05 })
      );
      moon.position.x = 0.46;
      moonPivot.add(moon);
      pivot.add(moonPivot);
      animTargets.push((t) => {
        moonPivot.rotation.y = t * 3.1;
      });
    }

    if (p.hasBands) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(p.size * 0.99, 0.025, 8, 32),
        new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.72, metalness: 0.08 })
      );
      band.position.copy(mesh.position);
      band.rotation.x = Math.PI / 2;
      pivot.add(band);
    }

    if (p.hasRing) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(p.size * 1.35, p.size * 2.15, 48),
        new THREE.MeshStandardMaterial({
          color: '#FDE68A',
          side: THREE.DoubleSide,
          roughness: 0.75,
          metalness: 0.1,
          transparent: true,
          opacity: 0.82,
        })
      );
      ring.position.copy(mesh.position);
      ring.rotation.x = Math.PI / 2.6;
      pivot.add(ring);
    }

    root.add(pivot);
    animTargets.push((t) => {
      pivot.rotation.y = p.phase + t * p.speed * 0.45;
      mesh.rotation.y = t * 0.9;
    });
  });

  // Distant starfield using InstancedMesh
  const starGeo = new THREE.SphereGeometry(0.035, 6, 6);
  const starMat = new THREE.MeshBasicMaterial({ color: '#E2E8F0' });
  const starCount = 120;
  const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < starCount; i += 1) {
    const theta = ((i * 2.39996) % (Math.PI * 2));
    const phi = Math.acos(1 - (2 * (i + 0.5)) / starCount);
    const rad = 11 + (i % 5) * 1.2;
    dummy.position.set(
      rad * Math.sin(phi) * Math.cos(theta),
      rad * Math.cos(phi) * 0.75,
      rad * Math.sin(phi) * Math.sin(theta)
    );
    const s = 0.65 + (i % 4) * 0.25;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    stars.setMatrixAt(i, dummy.matrix);
  }
  stars.computeBoundingSphere();
  root.add(stars);
}

function buildBohrAtom(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  // Composite nucleus (protons + neutrons)
  const protonMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.28, metalness: 0.25 });
  const neutronMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.55, metalness: 0.35 });
  const offsets = [
    [0.2, 0.15, 0.1], [-0.22, -0.1, 0.12], [0.05, -0.22, -0.12], [-0.14, 0.2, -0.16],
    [0.18, -0.12, 0.22], [-0.08, -0.05, -0.24], [0.0, 0.26, 0.08], [0.24, 0.02, -0.18],
    [-0.24, 0.08, 0.06], [0.08, -0.18, 0.12], [-0.12, -0.22, -0.05], [0.12, 0.12, -0.2],
  ];
  offsets.forEach(([x, y, z], i) => {
    const nucleon = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 20, 16),
      i % 2 === 0 ? protonMat : neutronMat
    );
    nucleon.position.set(x, y, z);
    root.add(nucleon);
  });

  const electronMat = new THREE.MeshStandardMaterial({
    color: '#22D3EE',
    emissive: '#06B6D4',
    emissiveIntensity: 0.9,
    roughness: 0.15,
    metalness: 0.5,
  });

  const shells = [
    { r: 1.55, count: 2, tilt: [0.25, 0, 0.15], speed: 1.5 },
    { r: 2.55, count: 4, tilt: [-0.45, 0.3, -0.25], speed: 0.95 },
    { r: 3.45, count: 3, tilt: [0.65, -0.45, 0.4], speed: 0.65 },
  ];

  shells.forEach((shell) => {
    const group = new THREE.Group();
    group.rotation.set(shell.tilt[0], shell.tilt[1], shell.tilt[2]);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(shell.r, 0.022, 10, 80),
      new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.4, metalness: 0.7 })
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const ePivot = new THREE.Group();
    for (let i = 0; i < shell.count; i += 1) {
      const ang = (Math.PI * 2 * i) / shell.count;
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), electronMat);
      e.position.set(Math.cos(ang) * shell.r, 0, Math.sin(ang) * shell.r);
      ePivot.add(e);
    }
    group.add(ePivot);
    root.add(group);
    animTargets.push((t) => {
      ePivot.rotation.y = t * shell.speed;
    });
  });
}

function buildDnaHelix(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  const helixGroup = new THREE.Group();
  const strandAMat = new THREE.MeshStandardMaterial({ color: '#8B5CF6', roughness: 0.25, metalness: 0.45 });
  const strandBMat = new THREE.MeshStandardMaterial({ color: '#6366F1', roughness: 0.25, metalness: 0.45 });
  const basePairColors = [
    ['#22D3EE', '#F43F5E'], // A-T
    ['#10B981', '#F59E0B'], // G-C
  ];

  const turns = 16;
  const radius = 1.25;
  const stepY = 0.36;
  const startY = -((turns - 1) * stepY) / 2;

  const ptsA: THREE.Vector3[] = [];
  const ptsB: THREE.Vector3[] = [];

  for (let i = 0; i < turns; i += 1) {
    const angle = i * 0.56;
    const y = startY + i * stepY;
    const a = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    const b = new THREE.Vector3(Math.cos(angle + Math.PI) * radius, y, Math.sin(angle + Math.PI) * radius);
    ptsA.push(a);
    ptsB.push(b);

    const sphereA = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), strandAMat);
    sphereA.position.copy(a);
    helixGroup.add(sphereA);

    const sphereB = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), strandBMat);
    sphereB.position.copy(b);
    helixGroup.add(sphereB);

    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const pair = basePairColors[i % 2];
    const matL = new THREE.MeshStandardMaterial({ color: pair[0], roughness: 0.55, metalness: 0.1 });
    const matR = new THREE.MeshStandardMaterial({ color: pair[1], roughness: 0.55, metalness: 0.1 });
    helixGroup.add(createCylinderBetween(a, mid, 0.065, matL));
    helixGroup.add(createCylinderBetween(mid, b, 0.065, matR));
  }

  const tubeA = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsA), 72, 0.08, 10, false), strandAMat);
  const tubeB = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsB), 72, 0.08, 10, false), strandBMat);
  helixGroup.add(tubeA, tubeB);
  helixGroup.rotation.z = 0.18;
  root.add(helixGroup);

  animTargets.push((t) => {
    helixGroup.rotation.y = t * 0.45;
  });
}

function buildMethane(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  const g = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.25, metalness: 0.55 });
  const hMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.5, metalness: 0.12 });
  const bondMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.65 });

  const carbon = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 22), cMat);
  g.add(carbon);

  const dirs = [
    new THREE.Vector3(1, 1, 1),
    new THREE.Vector3(1, -1, -1),
    new THREE.Vector3(-1, 1, -1),
    new THREE.Vector3(-1, -1, 1),
  ];
  dirs.forEach((d) => {
    const pos = d.clone().normalize().multiplyScalar(1.95);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), hMat);
    h.position.copy(pos);
    g.add(h);
    g.add(createCylinderBetween(new THREE.Vector3(0, 0, 0), pos, 0.095, bondMat));
  });
  root.add(g);
  animTargets.push((t) => {
    g.rotation.y = t * 0.35;
  });
}

function buildWater(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  const g = new THREE.Group();
  const oMat = new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.25, metalness: 0.35 });
  const hMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.52, metalness: 0.1 });
  const bondMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.65 });
  const loneMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    roughness: 0.3,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });

  const o = new THREE.Mesh(new THREE.SphereGeometry(0.76, 28, 22), oMat);
  g.add(o);

  const halfAngle = (104.5 / 2) * (Math.PI / 180);
  const h1Pos = new THREE.Vector3(Math.sin(halfAngle) * 1.9, -Math.cos(halfAngle) * 1.9, 0);
  const h2Pos = new THREE.Vector3(-Math.sin(halfAngle) * 1.9, -Math.cos(halfAngle) * 1.9, 0);

  [h1Pos, h2Pos].forEach((pos) => {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 18), hMat);
    h.position.copy(pos);
    g.add(h);
    g.add(createCylinderBetween(new THREE.Vector3(0, 0, 0), pos, 0.11, bondMat));
  });

  // Translucent lone-pair orbital lobes
  const lobeGeo = new THREE.SphereGeometry(0.46, 18, 14);
  lobeGeo.scale(0.85, 1.35, 0.85);
  [-0.55, 0.55].forEach((z) => {
    const lobe = new THREE.Mesh(lobeGeo, loneMat);
    lobe.position.set(0, 0.95, z);
    lobe.rotation.x = z > 0 ? 0.45 : -0.45;
    g.add(lobe);
  });

  root.add(g);
  animTargets.push((t) => {
    g.rotation.y = t * 0.32;
  });
}

function buildBenzene(root: THREE.Group, animTargets: Array<(t: number) => void>) {
  const g = new THREE.Group();
  const cMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.25, metalness: 0.58 });
  const hMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.55, metalness: 0.12 });
  const bondMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.35, metalness: 0.65 });
  const piMat = new THREE.MeshStandardMaterial({
    color: '#8B5CF6',
    emissive: '#6D28D9',
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });

  const rC = 1.5;
  const rH = 2.65;
  const carbons: THREE.Vector3[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i;
    const cPos = new THREE.Vector3(Math.cos(a) * rC, 0, Math.sin(a) * rC);
    const hPos = new THREE.Vector3(Math.cos(a) * rH, 0, Math.sin(a) * rH);
    carbons.push(cPos);

    const c = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), cMat);
    c.position.copy(cPos);
    g.add(c);

    const h = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 14), hMat);
    h.position.copy(hPos);
    g.add(h);

    g.add(createCylinderBetween(cPos, hPos, 0.065, bondMat));
  }

  for (let i = 0; i < 6; i += 1) {
    g.add(createCylinderBetween(carbons[i], carbons[(i + 1) % 6], 0.09, bondMat));
  }

  // Delocalized π-electron rings above and below ring plane
  [-0.58, 0.58].forEach((y) => {
    const torus = new THREE.Mesh(new THREE.TorusGeometry(rC, 0.24, 14, 60), piMat);
    torus.rotation.x = Math.PI / 2;
    torus.position.y = y;
    g.add(torus);
  });

  g.rotation.x = 0.32;
  root.add(g);
  animTargets.push((t) => {
    g.rotation.y = t * 0.38;
  });
}

function disposeScene(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh || child instanceof THREE.InstancedMesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => m.dispose());
    }
  });
}

export const ThreeDModelVisual: React.FC<ThreeDModelVisualProps> = ({
  block,
  isDark,
  showLabels,
  onCanvasReady,
  onRegisterExporter,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [rotating, setRotating] = useState(true);
  const [controlsOpen, setControlsOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const rotatingRef = useRef(rotating);
  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rotatingRef.current = rotating;
  }, [rotating]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    setWebglError(null);

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(container.clientWidth || 560, 260);
    const height = Math.max(container.clientHeight || 340, 240);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
      });
    } catch {
      setWebglError('3D WebGL view is unavailable on this browser.');
      onCanvasReady?.(null);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);
    renderer.domElement.className = 'block w-full h-full rounded-xl';
    renderer.domElement.setAttribute('aria-label', block.altText);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    onCanvasReady?.(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = isDark ? 0x0b1020 : 0xf1f5f9;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.024);

    // Mandatory procedural studio environment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const defaultCamPos =
      block.modelId === 'solar_system'
        ? new THREE.Vector3(0, 6.2, 10.5)
        : block.modelId === 'dna_helix'
          ? new THREE.Vector3(0, 0.2, 10.4)
          : new THREE.Vector3(0, 2.2, 6.6);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.6;
    controls.maxDistance = 18;
    controls.target.set(0, 0, 0);
    controls.update();

    resetCamRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    // Warm/cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xdbeafe, isDark ? 0x1e293b : 0x94a3b8, 0.85);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1d6, 2.1);
    key.position.set(6, 8, 5);
    key.castShadow = !isSoftwareGl;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x818cf8, 0.9);
    rim.position.set(-5, 3, -6);
    scene.add(rim);

    // Subtle grounding shadow plane for non-space models
    if (block.modelId !== 'solar_system') {
      const floor = new THREE.Mesh(
        new THREE.CircleGeometry(4.5, 40),
        new THREE.MeshBasicMaterial({
          color: isDark ? 0x050812 : 0xcbd5e1,
          transparent: true,
          opacity: isDark ? 0.35 : 0.25,
          depthWrite: false,
        })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = block.modelId === 'dna_helix' ? -3.1 : -2.25;
      scene.add(floor);
    }

    const modelRoot = new THREE.Group();
    const animTargets: Array<(t: number) => void> = [];
    if (block.modelId === 'solar_system') buildSolarSystem(modelRoot, animTargets);
    else if (block.modelId === 'atom_bohr') buildBohrAtom(modelRoot, animTargets);
    else if (block.modelId === 'dna_helix') buildDnaHelix(modelRoot, animTargets);
    else if (block.modelId === 'molecule_ch4') buildMethane(modelRoot, animTargets);
    else if (block.modelId === 'molecule_h2o') buildWater(modelRoot, animTargets);
    else buildBenzene(modelRoot, animTargets);
    scene.add(modelRoot);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    onRegisterExporter?.(() => {
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    });

    let frameId = 0;
    let disposed = false;
    let simTime = 0;
    let lastTs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let renderBusy = false;
    let renderDirty = false;
    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        controls.update();
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlChange = () => {
      if (isSoftwareGl || !rotatingRef.current) requestRender();
    };
    controls.addEventListener('change', onControlChange);

    // Apply initial pose
    animTargets.forEach((fn) => fn(0));

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;
      if (rotatingRef.current) {
        simTime += dt;
        animTargets.forEach((fn) => fn(simTime));
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      // Draw initial crisp frame immediately, then pace softly
      renderer.render(scene, camera);
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    const ro = new ResizeObserver(() => {
      if (disposed || !mountRef.current) return;
      const w = Math.max(mountRef.current.clientWidth || 560, 260);
      const h = Math.max(mountRef.current.clientHeight || 340, 240);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    return () => {
      disposed = true;
      ro.disconnect();
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      onRegisterExporter?.(null);
      onCanvasReady?.(null);
      resetCamRef.current = null;
      disposeScene(scene);
      envTarget.dispose();
      renderer.dispose();
    };
  }, [block.altText, block.modelId, isDark, onCanvasReady, onRegisterExporter]);

  const meta = MODEL_DESCRIPTIONS[block.modelId];

  if (webglError) {
    return (
      <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        {webglError}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[340px] sm:h-[380px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B1020]">
      {/* Dedicated isolated WebGL canvas container (no backdrop-filter over WebGL) */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal top-left legend badge */}
      {showLabels && (
        <div
          className="pointer-events-none absolute top-2.5 left-2.5 max-w-[78%] rounded-lg border px-2.5 py-1.5 text-[11px]"
          style={{
            backgroundColor: isDark ? 'rgba(11, 16, 32, 0.86)' : 'rgba(255, 255, 255, 0.92)',
            borderColor: isDark ? 'rgba(71, 85, 105, 0.6)' : 'rgba(203, 213, 225, 0.9)',
            color: isDark ? '#E2E8F0' : '#0F172A',
          }}
        >
          <p className="text-[10px] opacity-80 leading-snug">{meta.subtitle}</p>
          <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5">
            {meta.legend.map((item) => (
              <span key={item.label} className="inline-flex items-center gap-1 text-[10px] font-medium">
                <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                {item.label}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible bottom control dock (solid rgba surface, no backdrop-filter) */}
      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 max-w-[94%]">
        <button
          type="button"
          onClick={() => setControlsOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium transition-colors"
          style={{
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.9)' : 'rgba(255, 255, 255, 0.94)',
            borderColor: isDark ? 'rgba(71, 85, 105, 0.65)' : 'rgba(203, 213, 225, 0.9)',
            color: isDark ? '#CBD5E1' : '#334155',
          }}
        >
          {controlsOpen ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          <span>{controlsOpen ? 'Hide 3D Controls' : 'Show 3D Controls'}</span>
        </button>

        {controlsOpen && (
          <div
            className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px]"
            style={{
              backgroundColor: isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)',
              borderColor: isDark ? 'rgba(71, 85, 105, 0.65)' : 'rgba(203, 213, 225, 0.9)',
              color: isDark ? '#F8FAFC' : '#0F172A',
            }}
          >
            <button
              type="button"
              onClick={() => setRotating((v) => !v)}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium bg-violet-600 text-white hover:bg-violet-500"
            >
              {rotating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{rotating ? 'Pause' : 'Play'}</span>
            </button>
            <button
              type="button"
              onClick={() => resetCamRef.current?.()}
              className="inline-flex items-center gap-1 rounded border border-slate-300 dark:border-slate-600 px-2 py-1 text-[11px] hover:bg-slate-200/60 dark:hover:bg-slate-700"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset View</span>
            </button>
            <span className="hidden sm:inline text-[10px] opacity-70 pl-1">Drag to orbit · Scroll to zoom</span>
          </div>
        )}
      </div>
    </div>
  );
};

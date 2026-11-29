import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { AirportCode, TransparentHubScore } from '../../types/intelligence';

interface V3ThreeHubSceneProps {
  scoredHubs: TransparentHubScore[];
  selectedHub: AirportCode | 'ALL';
  onSelectHub: (hub: AirportCode) => void;
}

type MetricMode = 'score' | 'volume';

interface HubAnchor {
  code: AirportCode;
  label: string;
  position: [number, number, number];
  accentHex: number;
}

const HUB_ANCHORS: HubAnchor[] = [
  { code: 'DXB', label: 'Dubai Int’l', position: [-2.7, 0, -0.4], accentHex: 0xb18a4a },
  { code: 'AUH', label: 'Abu Dhabi', position: [-0.9, 0, 0.7], accentHex: 0x526f68 },
  { code: 'SHJ', label: 'Sharjah', position: [0.95, 0, -0.3], accentHex: 0x49364d },
  { code: 'RKT', label: 'Ras Al Khaimah', position: [2.75, 0, 0.55], accentHex: 0x8a7962 },
];

function createTravertineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#EAE2D3';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle radial architectural grain & compass rings
    const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
    grad.addColorStop(0, '#F5EFE3');
    grad.addColorStop(0.65, '#EAE2D3');
    grad.addColorStop(1, '#DDD2BF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(14, 27, 46, 0.08)';
    ctx.lineWidth = 1;
    for (let r = 56; r <= 224; r += 56) {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Fine stone stipple
    for (let i = 0; i < 1800; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (Math.sin(i * 78.233) * 24634.6345) % 1;
      const px = Math.abs(x) * 512;
      const py = Math.abs(y) * 512;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(200, 164, 93, 0.10)' : 'rgba(14, 27, 46, 0.04)';
      ctx.fillRect(px, py, 2, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(14, 27, 46, 0.42)');
    grad.addColorStop(0.55, 'rgba(14, 27, 46, 0.16)');
    grad.addColorStop(1, 'rgba(14, 27, 46, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createOctagonPlinthGeometry(radius: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y, 0);
  }
  return geo;
}

function createSpireLatheGeometry(height: number): THREE.LatheGeometry {
  const h = Math.max(0.45, height);
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.44, 0.0),
    new THREE.Vector2(0.40, 0.14),
    new THREE.Vector2(0.32, h * 0.45),
    new THREE.Vector2(0.28, h * 0.85),
    new THREE.Vector2(0.34, h * 0.92),
    new THREE.Vector2(0.18, h),
    new THREE.Vector2(0.0, h),
  ];
  return new THREE.LatheGeometry(pts, 24);
}

export function V3ThreeHubScene({
  scoredHubs,
  selectedHub,
  onSelectHub,
}: V3ThreeHubSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [metricMode, setMetricMode] = useState<MetricMode>('score');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const sceneStateRef = useRef<{
    camera?: THREE.PerspectiveCamera;
    controls?: OrbitControls;
    hubGroups: Map<AirportCode, THREE.Group>;
    bezelRings: Map<AirportCode, THREE.Mesh>;
    targetCamPos: THREE.Vector3;
    targetLookAt: THREE.Vector3;
    isTransitioning: boolean;
    needsRender: boolean;
    dispose?: () => void;
  }>({
    hubGroups: new Map(),
    bezelRings: new Map(),
    targetCamPos: new THREE.Vector3(0.4, 4.6, 7.6),
    targetLookAt: new THREE.Vector3(0, 1.0, 0),
    isTransitioning: false,
    needsRender: true,
  });

  // Compute target heights cleanly from real metrics
  const computeHeights = (mode: MetricMode): Record<AirportCode, number> => {
    const out: Record<AirportCode, number> = { DXB: 1.0, AUH: 0.7, SHJ: 0.7, RKT: 0.4 };
    for (const anchor of HUB_ANCHORS) {
      const hub = scoredHubs.find((h) => h.airportCode === anchor.code);
      if (!hub) continue;
      if (mode === 'score') {
        const s = hub.compositeScore ?? 15;
        out[anchor.code] = 0.55 + (s / 100) * 2.55;
      } else {
        const v = hub.rawMetrics.latestVolumeMillions ?? 1.0;
        out[anchor.code] = 0.45 + (Math.min(v, 100) / 95) * 2.65;
      }
    }
    return out;
  };

  // Focus camera preset helper
  const focusPreset = (target: AirportCode | 'ALL') => {
    const st = sceneStateRef.current;
    if (target === 'ALL') {
      st.targetCamPos.set(0.35, 4.5, 7.5);
      st.targetLookAt.set(0, 1.0, 0.1);
    } else {
      const anchor = HUB_ANCHORS.find((a) => a.code === target);
      if (anchor) {
        st.targetCamPos.set(anchor.position[0] + 1.15, 2.75, anchor.position[2] + 3.45);
        st.targetLookAt.set(anchor.position[0], 1.15, anchor.position[2]);
      }
    }
    st.isTransitioning = true;
    st.needsRender = true;
  };

  useEffect(() => {
    focusPreset(selectedHub);
  }, [selectedHub]);

  // Rebuild interactive heights when weights/mode change
  useEffect(() => {
    const st = sceneStateRef.current;
    const heights = computeHeights(metricMode);
    for (const anchor of HUB_ANCHORS) {
      const group = st.hubGroups.get(anchor.code);
      if (!group) continue;
      const targetHeight = heights[anchor.code];
      const spire = group.getObjectByName('spireMesh') as THREE.Mesh | undefined;
      const collar = group.getObjectByName('collarMesh') as THREE.Mesh | undefined;
      const crown = group.getObjectByName('crownMesh') as THREE.Mesh | undefined;
      if (spire) {
        const oldGeo = spire.geometry;
        spire.geometry = createSpireLatheGeometry(targetHeight);
        oldGeo.dispose();
      }
      if (collar) {
        collar.position.y = 0.24 + targetHeight * 0.92;
      }
      if (crown) {
        crown.position.y = 0.24 + targetHeight + 0.18;
      }
      const bezel = st.bezelRings.get(anchor.code);
      if (bezel) {
        bezel.position.y = 0.24 + targetHeight * 0.56;
      }
    }
    st.needsRender = true;
  }, [scoredHubs, metricMode]);

  // Initialize Three.js WebGL stage once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setContextLost(true);
      return;
    }

    const gl = renderer.getContext();
    let isSoftwareGl = false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
      isSoftwareGl = /swiftshader|llvmpipe|softpipe|mesa/i.test(rendererStr);
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#F7F3EC');
    scene.fog = new THREE.Fog('#F7F3EC', 14, 30);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0.35, 4.5, 7.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.2;
    controls.maxDistance = 13.5;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.target.set(0, 1.0, 0.1);

    // Studio PBR Lighting: Cool Hemisphere + Warm Key + Soft Rim
    const hemiLight = new THREE.HemisphereLight(0xeef4fa, 0xd8cbb8, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.75);
    keyLight.position.set(5.5, 8.5, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 24;
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9fb8d8, 0.65);
    rimLight.position.set(-5.0, 4.5, -5.0);
    scene.add(rimLight);

    // Architectural exhibition stage floor
    const travertineTex = createTravertineTexture();
    const shadowTex = createContactShadowTexture();
    const disposables: Array<{ dispose: () => void }> = [travertineTex, shadowTex, envTarget];

    const stageGeo = new THREE.CylinderGeometry(5.6, 5.85, 0.24, 64);
    const stageMat = new THREE.MeshStandardMaterial({
      map: travertineTex,
      roughness: 0.78,
      metalness: 0.04,
    });
    const stageMesh = new THREE.Mesh(stageGeo, stageMat);
    stageMesh.position.y = -0.12;
    stageMesh.receiveShadow = true;
    scene.add(stageMesh);
    disposables.push(stageGeo, stageMat);

    // Recessed antique gold inlay perimeter bezel
    const stageRimGeo = new THREE.TorusGeometry(5.58, 0.032, 12, 96);
    stageRimGeo.rotateX(Math.PI / 2);
    const goldMetalMat = new THREE.MeshStandardMaterial({
      color: 0xb18a4a,
      metalness: 0.86,
      roughness: 0.24,
    });
    const stageRim = new THREE.Mesh(stageRimGeo, goldMetalMat);
    stageRim.position.y = 0.006;
    scene.add(stageRim);
    disposables.push(stageRimGeo, goldMetalMat);

    // Corridor arc connecting hubs (procedural TubeGeometry)
    const corridorCurve = new THREE.CatmullRomCurve3(
      HUB_ANCHORS.map((a) => new THREE.Vector3(a.position[0], 0.06, a.position[2]))
    );
    const corridorGeo = new THREE.TubeGeometry(corridorCurve, 48, 0.022, 8, false);
    const corridorMat = new THREE.MeshStandardMaterial({
      color: 0x172638,
      metalness: 0.35,
      roughness: 0.45,
    });
    const corridorMesh = new THREE.Mesh(corridorGeo, corridorMat);
    scene.add(corridorMesh);
    disposables.push(corridorGeo, corridorMat);

    // Composite 5-part THREE.Group pavilion per UAE airport hub
    const st = sceneStateRef.current;
    st.camera = camera;
    st.controls = controls;
    st.hubGroups.clear();
    st.bezelRings.clear();

    const clickables: THREE.Object3D[] = [];
    const initialHeights = computeHeights(metricMode);

    HUB_ANCHORS.forEach((anchor) => {
      const hubGroup = new THREE.Group();
      hubGroup.position.set(...anchor.position);
      hubGroup.userData.hubCode = anchor.code;

      // 1. Contact shadow
      const contactGeo = new THREE.PlaneGeometry(1.7, 1.7);
      contactGeo.rotateX(-Math.PI / 2);
      const contactMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      });
      const contact = new THREE.Mesh(contactGeo, contactMat);
      contact.position.y = 0.005;
      hubGroup.add(contact);
      disposables.push(contactGeo, contactMat);

      // 2. Stepped octagonal deep petrol navy plinth (ExtrudeGeometry)
      const plinthGeo = createOctagonPlinthGeometry(0.62, 0.16);
      const plinthMat = new THREE.MeshStandardMaterial({
        color: 0x172638,
        roughness: 0.38,
        metalness: 0.25,
      });
      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      plinth.userData.hubCode = anchor.code;
      hubGroup.add(plinth);
      clickables.push(plinth);
      disposables.push(plinthGeo, plinthMat);

      // 3. Fluted champagne-accent spire (LatheGeometry)
      const h = initialHeights[anchor.code];
      const spireGeo = createSpireLatheGeometry(h);
      const spireMat = new THREE.MeshPhysicalMaterial({
        color: anchor.accentHex,
        roughness: 0.22,
        metalness: 0.55,
        clearcoat: 0.6,
        clearcoatRoughness: 0.15,
      });
      const spire = new THREE.Mesh(spireGeo, spireMat);
      spire.name = 'spireMesh';
      spire.position.y = 0.24;
      spire.castShadow = true;
      spire.receiveShadow = true;
      spire.userData.hubCode = anchor.code;
      hubGroup.add(spire);
      clickables.push(spire);
      disposables.push(spireGeo, spireMat);

      // 4. Horological bezel collar
      const collarGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.08, 24);
      const collar = new THREE.Mesh(collarGeo, goldMetalMat);
      collar.name = 'collarMesh';
      collar.position.y = 0.24 + h * 0.92;
      hubGroup.add(collar);
      disposables.push(collarGeo);

      // 5. Faceted watch-crown finial
      const crownGeo = new THREE.OctahedronGeometry(0.14, 0);
      const crownMat = new THREE.MeshPhysicalMaterial({
        color: 0xfff8ec,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1.0,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.name = 'crownMesh';
      crown.position.y = 0.24 + h + 0.18;
      crown.userData.hubCode = anchor.code;
      hubGroup.add(crown);
      clickables.push(crown);
      disposables.push(crownGeo, crownMat);

      // 6. Floating horological gimbal ring (TubeGeometry circle)
      const ringPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 32; i++) {
        const theta = (i / 32) * Math.PI * 2;
        ringPts.push(new THREE.Vector3(Math.cos(theta) * 0.52, 0, Math.sin(theta) * 0.52));
      }
      const ringGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(ringPts, true),
        40,
        0.014,
        8,
        true
      );
      const bezel = new THREE.Mesh(ringGeo, goldMetalMat);
      bezel.position.y = 0.24 + h * 0.56;
      bezel.rotation.z = 0.16;
      hubGroup.add(bezel);
      st.bezelRings.set(anchor.code, bezel);
      disposables.push(ringGeo);

      scene.add(hubGroup);
      st.hubGroups.set(anchor.code, hubGroup);
    });

    // Click Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };
    const onPointerUp = (ev: PointerEvent) => {
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore drags
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickables, false);
      if (hits.length > 0) {
        const code = hits[0].object.userData.hubCode as AirportCode | undefined;
        if (code) onSelectHub(code);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onControlChange = () => {
      st.needsRender = true;
    };
    controls.addEventListener('change', onControlChange);

    // ResizeObserver
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 280);
        const h = Math.max(entry.contentRect.height, 240);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        st.needsRender = true;
      }
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      if (st.isTransitioning) {
        camera.position.lerp(st.targetCamPos, 1 - Math.exp(-5.5 * dt));
        controls.target.lerp(st.targetLookAt, 1 - Math.exp(-5.5 * dt));
        if (
          camera.position.distanceTo(st.targetCamPos) < 0.02 &&
          controls.target.distanceTo(st.targetLookAt) < 0.02
        ) {
          st.isTransitioning = false;
        }
        st.needsRender = true;
      }

      // Subtle continuous precision watch-gimbal turn on hardware GL
      if (!isSoftwareGl) {
        for (const [code, bezel] of st.bezelRings.entries()) {
          bezel.rotation.y += dt * (code === 'DXB' ? 0.45 : 0.25);
        }
        st.needsRender = true;
      }

      if (controls.update() || st.needsRender) {
        renderer.render(scene, camera);
        st.needsRender = false;
      }
    };
    animate();

    st.dispose = () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      for (const d of disposables) d.dispose();
      st.hubGroups.forEach((g) => {
        g.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            (obj as THREE.Mesh).geometry.dispose();
          }
        });
      });
      renderer.dispose();
    };

    return () => {
      st.dispose?.();
    };
  }, []);

  return (
    <div className="relative w-full h-[280px] rounded-xl border border-[#E5DEC9] bg-[#F7F3EC] overflow-hidden">
      {contextLost ? (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#F7F3EC] text-[#172638]">
          <p className="font-heading text-base font-semibold">
            3D Hub Pavilion Unavailable
          </p>
          <p className="mt-1 text-xs text-[#172638]/75 max-w-sm leading-relaxed">
            WebGL rendering is unavailable in this browser session. Use Sensitivity Curves for full scoring analysis.
          </p>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full" />
      )}

      {/* Top-Left Compact Telemetry Badge */}
      <div
        className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-lg border border-[#B18A4A]/35"
        style={{ backgroundColor: 'rgba(23, 38, 56, 0.90)' }}
      >
        <p className="font-heading text-xs font-medium text-[#F7F3EC]">
          Interactive 3D view · Drag to orbit · Click spire
        </p>
        <p className="text-xs text-[#F7F3EC]/80">
          Height shows{' '}
          <span className="font-medium text-[#B18A4A]">
            {metricMode === 'score' ? 'weighted score' : 'comparable volume'}
          </span>
        </p>
      </div>

      {/* Collapsible Bottom Control Dock (<= 14% viewport height, no backdrop-filter) */}
      <div className="absolute bottom-3 left-3 right-3 flex justify-center pointer-events-none">
        <div
          className="pointer-events-auto rounded-lg border border-[#B18A4A]/40 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs shadow-md"
          style={{ backgroundColor: 'rgba(23, 38, 56, 0.94)', color: '#F2EBDD' }}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#B18A4A] hover:text-[#FFFFFF] cursor-pointer pr-1"
            title={dockCollapsed ? 'Expand 3D controls' : 'Collapse 3D controls'}
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>Stage Controls</span>
          </button>

          {!dockCollapsed && (
            <>
              <div className="flex items-center gap-1 border-l border-[#B18A4A]/30 pl-2">
                {(
                  [
                    { id: 'score', label: 'Score Height' },
                    { id: 'volume', label: 'Pax Scale' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetricMode(m.id)}
                    className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                      metricMode === m.id
                        ? 'bg-[#B18A4A] text-[#172638] font-semibold'
                        : 'text-[#F2EBDD]/80 hover:text-[#FFFFFF]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 border-l border-[#B18A4A]/30 pl-2">
                <button
                  type="button"
                  onClick={() => focusPreset('ALL')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                    selectedHub === 'ALL'
                      ? 'bg-[#526F68] text-[#FFFFFF]'
                      : 'text-[#F2EBDD]/80 hover:text-[#FFFFFF]'
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Overview</span>
                </button>
                {(['DXB', 'AUH', 'SHJ', 'RKT'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onSelectHub(code)}
                    className={`px-2 py-0.5 rounded text-xs font-medium cursor-pointer ${
                      selectedHub === code
                        ? 'bg-[#B18A4A] text-[#172638] font-semibold'
                        : 'text-[#F2EBDD]/80 hover:text-[#FFFFFF]'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

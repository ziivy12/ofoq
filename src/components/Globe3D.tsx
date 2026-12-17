import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { AIRPORTS, AIRPORT_MAP } from '../data/airports';
import type { CurrencyCode, Language } from '../types/travel';
import { formatMoney, haversineKm } from '../utils/currency';

interface ExplorePriceMap {
  [destCode: string]: number;
}

interface Globe3DProps {
  originCode: string;
  destinationCode: string;
  onSelectDestination: (code: string) => void;
  lang: Language;
  currency: CurrencyCode;
  explorePrices?: ExplorePriceMap;
  maxBudgetSar?: number;
  mode?: 'hero' | 'explorer';
  className?: string;
}

interface ScreenLabel {
  code: string;
  city: string;
  x: number;
  y: number;
  visible: boolean;
  isOrigin: boolean;
  isDest: boolean;
  priceSar?: number;
  withinBudget: boolean;
}

const GLOBE_RADIUS = 2.05;

function latLngToVector3(lat: number, lng: number, radius = GLOBE_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

// Compute globe rotation euler so that a given lat/lng faces directly toward the +Z camera
function targetRotationForLatLng(lat: number, lng: number): { rotX: number; rotY: number } {
  const radLat = (lat * Math.PI) / 180;
  // On Three.js SphereGeometry with our latLngToVector3 formula:
  // A point at (lat=0, lng) sits at angle theta = (lng+180) deg; to bring it to +Z (0,0,R):
  const rotY = -((lng + 90) * Math.PI) / 180;
  const rotX = Math.max(-0.85, Math.min(0.85, radLat * 0.78));
  return { rotX, rotY };
}

function buildEarthTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#040d21');
  oceanGrad.addColorStop(0.5, '#071733');
  oceanGrad.addColorStop(1, '#040b1b');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle holographic aviation lat/lng grid
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let lat = -75; lat <= 75; lat += 15) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let lng = -180; lng <= 180; lng += 15) {
    const x = ((lng + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Decode real world geography from world-atlas TopoJSON
  const topo = countriesAtlas as unknown as Topology<{ countries: GeometryCollection }>;
  const geo = feature(topo, topo.objects.countries);

  const drawRing = (ring: number[][]) => {
    ring.forEach((coord, idx) => {
      const [lng, lat] = coord;
      const x = ((lng + 180) / 360) * width;
      const y = ((90 - lat) / 180) * height;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  };

  // Fill landmasses with sleek dark-emerald slate topography
  const landGrad = ctx.createLinearGradient(0, 0, width, height);
  landGrad.addColorStop(0, '#0f2b3f');
  landGrad.addColorStop(0.5, '#133a4c');
  landGrad.addColorStop(1, '#0c2738');

  ctx.fillStyle = landGrad;
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
  ctx.lineWidth = 1.4;

  geo.features.forEach((f) => {
    const geom = f.geometry;
    ctx.beginPath();
    if (geom.type === 'Polygon') {
      geom.coordinates.forEach(drawRing);
    } else if (geom.type === 'MultiPolygon') {
      geom.coordinates.forEach((poly) => poly.forEach(drawRing));
    }
    ctx.fill();
    ctx.stroke();
  });

  // Render glowing golden city lights at our airport hubs + major world cities
  const cityHubs: Array<[number, number, number]> = [
    ...AIRPORTS.map((a): [number, number, number] => [a.lat, a.lng, 1.35]),
    [35.7, 51.4, 0.8],
    [28.6, 77.2, 1.0],
    [31.2, 121.5, 1.1],
    [37.56, 126.97, 1.0],
    [52.52, 13.4, 0.9],
    [40.41, -3.7, 0.9],
    [34.05, -118.24, 1.0],
    [-33.86, 151.2, 0.9],
    [22.3, 114.2, 1.0],
    [29.37, 47.98, 1.0],
    [26.22, 50.58, 0.9],
    [23.58, 58.4, 0.9],
    [33.89, 35.5, 0.85],
    [31.95, 35.91, 0.85],
    [33.57, -7.59, 0.85],
  ];

  cityHubs.forEach(([lat, lng, intensity]) => {
    const x = ((lng + 180) / 360) * width;
    const y = ((90 - lat) / 180) * height;
    const r = 16 * intensity;
    const glow = ctx.createRadialGradient(x, y, 0.5, x, y, r);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
    glow.addColorStop(0.35, 'rgba(52, 211, 153, 0.45)');
    glow.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildAirplaneMesh(): THREE.Group {
  const plane = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x34d399,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.6,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Fuselage aligned along +Z (forward)
  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 8), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);

  // Swept main wings
  const wingGeo = new THREE.BoxGeometry(0.165, 0.006, 0.036);
  const wings = new THREE.Mesh(wingGeo, accentMat);
  wings.position.set(0, 0, -0.005);
  plane.add(wings);

  // Tail horizontal stabilizer
  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.005, 0.022), accentMat);
  tailWing.position.set(0, 0.004, -0.062);
  plane.add(tailWing);

  // Tail vertical fin
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.036, 0.028), accentMat);
  tailFin.position.set(0, 0.018, -0.062);
  plane.add(tailFin);

  // Glowing navigation beacon on nose/belly
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  beacon.position.set(0, 0, 0.04);
  plane.add(beacon);

  return plane;
}

function buildFlightArcCurve(from: THREE.Vector3, to: THREE.Vector3): THREE.CubicBezierCurve3 {
  const distance = from.distanceTo(to);
  const arcAltitude = GLOBE_RADIUS + Math.min(1.15, Math.max(0.24, distance * 0.34));
  const mid1 = from.clone().lerp(to, 0.28).normalize().multiplyScalar(arcAltitude);
  const mid2 = from.clone().lerp(to, 0.72).normalize().multiplyScalar(arcAltitude);
  return new THREE.CubicBezierCurve3(from, mid1, mid2, to);
}

export const Globe3D: React.FC<Globe3DProps> = ({
  originCode,
  destinationCode,
  onSelectDestination,
  lang,
  currency,
  explorePrices,
  maxBudgetSar,
  mode = 'hero',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<ScreenLabel[]>([]);
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [webglError, setWebglError] = useState(false);

  // Keep fresh props in refs for the 60fps animation loop (synced inside effect)
  const propsRef = useRef({
    originCode,
    destinationCode,
    explorePrices,
    maxBudgetSar,
    lang,
    mode,
    onSelectDestination,
  });

  // Trigger camera refocus when route changes
  const targetRotRef = useRef<{ rotX: number; rotY: number } | null>(null);
  const rebuildArcsRef = useRef<(() => void) | null>(null);

  const routeStats = useMemo(() => {
    const o = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
    const d = AIRPORT_MAP[destinationCode] ?? AIRPORTS[4];
    const km = haversineKm(o.lat, o.lng, d.lat, d.lng);
    const estHours = (km / 815 + 0.55).toFixed(1);
    return { o, d, km, estHours };
  }, [originCode, destinationCode]);

  useEffect(() => {
    propsRef.current = {
      originCode,
      destinationCode,
      explorePrices,
      maxBudgetSar,
      lang,
      mode,
      onSelectDestination,
    };
    const o = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
    const d = AIRPORT_MAP[destinationCode] ?? AIRPORTS[4];
    const midLat = (o.lat + d.lat) / 2;
    // Handle antimeridian wrap smoothly
    let dLng = d.lng - o.lng;
    if (dLng > 180) dLng -= 360;
    if (dLng < -180) dLng += 360;
    const midLng = o.lng + dLng / 2;
    targetRotRef.current = targetRotationForLatLng(midLat, midLng);
    rebuildArcsRef.current?.();
  }, [originCode, destinationCode, maxBudgetSar, explorePrices, lang, mode, onSelectDestination]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      queueMicrotask(() => setWebglError(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 0.25, mode === 'explorer' ? 5.6 : 5.35);
    camera.lookAt(0, 0, 0);

    // Lighting
    scene.add(new THREE.AmbientLight(0xdbeafe, 1.35));
    const dirLight = new THREE.DirectionalLight(0x99f6e4, 1.8);
    dirLight.position.set(5, 4, 6);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(-6, -2, -4);
    scene.add(rimLight);

    // Deep space starfield
    const starCount = 1200;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 14 + Math.random() * 24;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.055,
      transparent: true,
      opacity: 0.72,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Main rotating globe group
    const globeGroup = new THREE.Group();
    const initTarget = targetRotationForLatLng(32, 42);
    globeGroup.rotation.x = initTarget.rotX;
    globeGroup.rotation.y = initTarget.rotY;
    scene.add(globeGroup);

    // Earth Sphere with real TopoJSON world map texture
    const earthTexture = buildEarthTexture();
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 72);
    const earthMat = new THREE.MeshPhongMaterial({
      map: earthTexture,
      specular: new THREE.Color(0x0ea5e9),
      shininess: 18,
      emissive: new THREE.Color(0x031120),
      emissiveIntensity: 0.45,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    globeGroup.add(earthMesh);

    // Fresnel Atmospheric Glow Shader
    const atmosphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.13, 64, 64);
    const atmosphereMat = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.08, 0.85, 0.72, 1.0) * intensity * 1.25;
        }
      `,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    const atmosphereMesh = new THREE.Mesh(atmosphereGeo, atmosphereMat);
    globeGroup.add(atmosphereMesh);

    // Sleek tilted orbital telemetry rings
    const ringGeo = new THREE.RingGeometry(GLOBE_RADIUS * 1.24, GLOBE_RADIUS * 1.247, 128);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.16,
    });
    const orbitalRing = new THREE.Mesh(ringGeo, ringMat);
    orbitalRing.rotation.x = Math.PI / 2.25;
    orbitalRing.rotation.y = 0.25;
    scene.add(orbitalRing);

    // Airport Pins Group
    const pinsGroup = new THREE.Group();
    globeGroup.add(pinsGroup);

    const pinMeshes: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; code: string; pos: THREE.Vector3 }> = [];
    const pinGeo = new THREE.SphereGeometry(0.042, 16, 16);
    const pulseRingGeo = new THREE.RingGeometry(0.055, 0.08, 24);

    AIRPORTS.forEach((ap) => {
      const pos = latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.025);
      const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const mesh = new THREE.Mesh(pinGeo, mat);
      mesh.position.copy(pos);
      mesh.userData = { code: ap.code };
      pinsGroup.add(mesh);

      const rMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
      });
      const ring = new THREE.Mesh(pulseRingGeo, rMat);
      ring.position.copy(latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.028));
      ring.lookAt(pos.clone().multiplyScalar(2));
      pinsGroup.add(ring);

      pinMeshes.push({ mesh, ring, code: ap.code, pos });
    });

    // Dynamic Flight Routes Group
    const routesGroup = new THREE.Group();
    globeGroup.add(routesGroup);

    // Animated 3D Airplane + glowing trail particles
    const airplane = buildAirplaneMesh();
    globeGroup.add(airplane);

    let activeCurve: THREE.CubicBezierCurve3 | null = null;
    const trailDots: THREE.Mesh[] = [];
    const trailDotGeo = new THREE.SphereGeometry(0.017, 10, 10);
    for (let i = 0; i < 6; i++) {
      const dot = new THREE.Mesh(
        trailDotGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xfef08a : 0x34d399,
          transparent: true,
          opacity: 0.9,
        })
      );
      globeGroup.add(dot);
      trailDots.push(dot);
    }

    const rebuildArcs = () => {
      // Clear previous arc meshes safely
      while (routesGroup.children.length > 0) {
        const child = routesGroup.children[0] as THREE.Mesh;
        routesGroup.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      }

      const { originCode: oCode, destinationCode: dCode, explorePrices: prices, maxBudgetSar: budget } =
        propsRef.current;
      const origin = AIRPORT_MAP[oCode] ?? AIRPORTS[0];
      const dest = AIRPORT_MAP[dCode] ?? AIRPORTS[4];
      const oPos = latLngToVector3(origin.lat, origin.lng, GLOBE_RADIUS + 0.02);
      const dPos = latLngToVector3(dest.lat, dest.lng, GLOBE_RADIUS + 0.02);

      // Update pin colors & sizes
      pinMeshes.forEach(({ mesh, ring, code }) => {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const rMat = ring.material as THREE.MeshBasicMaterial;
        const price = prices?.[code];
        const withinBudget = !budget || !price || price <= budget;

        if (code === oCode) {
          mat.color.setHex(0xfbbf24); // Warm Gold origin
          rMat.color.setHex(0xfbbf24);
          mesh.scale.setScalar(1.45);
          ring.visible = true;
        } else if (code === dCode) {
          mat.color.setHex(0x10b981); // Radiant Emerald active destination
          rMat.color.setHex(0x34d399);
          mesh.scale.setScalar(1.55);
          ring.visible = true;
        } else if (withinBudget) {
          mat.color.setHex(0x38bdf8);
          rMat.color.setHex(0x38bdf8);
          mesh.scale.setScalar(0.92);
          ring.visible = false;
        } else {
          mat.color.setHex(0x475569);
          mesh.scale.setScalar(0.65);
          ring.visible = false;
        }
      });

      // Ambient network arcs from origin to nearby/budget destinations
      AIRPORTS.forEach((ap) => {
        if (ap.code === oCode || ap.code === dCode) return;
        const price = prices?.[ap.code];
        if (budget && price && price > budget) return;

        const targetPos = latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.02);
        const curve = buildFlightArcCurve(oPos, targetPos);
        const pts = curve.getPoints(44);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.22,
        });
        routesGroup.add(new THREE.Line(geo, mat));
      });

      // Primary Hero Active Route Tube (glowing emerald-cyan)
      activeCurve = buildFlightArcCurve(oPos, dPos);
      const tubeGeo = new THREE.TubeGeometry(activeCurve, 64, 0.015, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.92,
      });
      routesGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      // Soft outer halo around active flight tube
      const haloGeo = new THREE.TubeGeometry(activeCurve, 64, 0.032, 8, false);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0x00e5c4,
        transparent: true,
        opacity: 0.24,
      });
      routesGroup.add(new THREE.Mesh(haloGeo, haloMat));
    };

    rebuildArcsRef.current = rebuildArcs;
    rebuildArcs();

    // Pointer interaction (Drag to rotate + Raycast click/hover on pins)
    let isDragging = false;
    let pointerMoved = false;
    let prevX = 0;
    let prevY = 0;
    let velX = 0;
    let velY = 0;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const getPinHit = (clientX: number, clientY: number): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        pinMeshes.map((p) => p.mesh),
        false
      );
      if (hits.length > 0) {
        return (hits[0].object.userData as { code?: string }).code ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      pointerMoved = false;
      prevX = e.clientX;
      prevY = e.clientY;
      targetRotRef.current = null; // User took manual control
      velX = 0;
      velY = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (isDragging) {
        const dx = e.clientX - prevX;
        const dy = e.clientY - prevY;
        if (Math.abs(dx) > 3 || Math.abs(dy) > 3) pointerMoved = true;
        velY = dx * 0.0055;
        velX = dy * 0.0045;
        globeGroup.rotation.y += velY;
        globeGroup.rotation.x = Math.max(-1.05, Math.min(1.05, globeGroup.rotation.x + velX));
        prevX = e.clientX;
        prevY = e.clientY;
      } else {
        const hit = getPinHit(e.clientX, e.clientY);
        setHoveredCode(hit);
        renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!pointerMoved) {
        const hit = getPinHit(e.clientX, e.clientY);
        if (hit && hit !== propsRef.current.originCode) {
          propsRef.current.onSelectDestination(hit);
        }
      }
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive rendering
    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    // Animation Loop
    let animId = 0;
    let clock = 0;
    let frameCounter = 0;
    const tempVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      clock += 0.012;
      frameCounter++;

      // Smooth camera fly-to target route midpoint OR gentle idle rotation
      if (!isDragging) {
        if (targetRotRef.current) {
          // Shortest angular delta for Y
          let dy = targetRotRef.current.rotY - globeGroup.rotation.y;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          const dx = targetRotRef.current.rotX - globeGroup.rotation.x;

          globeGroup.rotation.y += dy * 0.055;
          globeGroup.rotation.x += dx * 0.055;

          if (Math.abs(dy) < 0.005 && Math.abs(dx) < 0.005) {
            targetRotRef.current = null;
          }
        } else {
          globeGroup.rotation.y += velY + 0.0014;
          globeGroup.rotation.x = Math.max(-1.05, Math.min(1.05, globeGroup.rotation.x + velX));
          velX *= 0.92;
          velY *= 0.92;
        }
      }

      // Subtle orbital ring & stars motion
      orbitalRing.rotation.z += 0.0012;
      stars.rotation.y -= 0.00025;

      // Pulse active airport rings
      const pulseScale = 1 + 0.45 * Math.sin(clock * 3.5);
      pinMeshes.forEach(({ ring, code }) => {
        if (code === propsRef.current.originCode || code === propsRef.current.destinationCode) {
          ring.scale.setScalar(pulseScale);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.8 - 0.45 * Math.sin(clock * 3.5);
        }
      });

      // Fly the 3D Airplane & light pulses along active route curve
      if (activeCurve) {
        const t = (clock * 0.22) % 1;
        const pos = activeCurve.getPoint(t);
        const nextPos = activeCurve.getPoint(Math.min(1, t + 0.015));
        airplane.position.copy(pos);

        // Align airplane up vector with outward radial normal of Earth
        const normalUp = pos.clone().normalize();
        const forward = nextPos.clone().sub(pos).normalize();
        const right = new THREE.Vector3().crossVectors(normalUp, forward).normalize();
        const orthoUp = new THREE.Vector3().crossVectors(forward, right).normalize();
        const rotMat = new THREE.Matrix4().makeBasis(right, orthoUp, forward);
        airplane.quaternion.setFromRotationMatrix(rotMat);

        trailDots.forEach((dot, idx) => {
          const dt = (t + (idx + 1) * (1 / trailDots.length)) % 1;
          dot.position.copy(activeCurve!.getPoint(dt));
        });
      }

      renderer.render(scene, camera);

      // Update projected 2D HTML labels every 3 frames (~20Hz smooth without React overhead)
      if (frameCounter % 3 === 0) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const {
          originCode: oCode,
          destinationCode: dCode,
          explorePrices: prices,
          maxBudgetSar: budget,
          lang: curLang,
          mode: curMode,
        } = propsRef.current;

        const nextLabels: ScreenLabel[] = [];
        pinMeshes.forEach(({ mesh, code }) => {
          mesh.getWorldPosition(tempVec);
          camDir.copy(camera.position).sub(tempVec).normalize();
          const surfaceNormal = tempVec.clone().normalize();
          const facingCamera = surfaceNormal.dot(camDir) > 0.12;

          const isOrigin = code === oCode;
          const isDest = code === dCode;
          const priceSar = prices?.[code];
          const withinBudget = !budget || !priceSar || priceSar <= budget;

          // Keep HUD clean: show origin, active destination, and in explorer mode show key visible pins
          const showPin =
            isOrigin ||
            isDest ||
            (curMode === 'explorer' && withinBudget) ||
            ['DXB', 'IST', 'LHR', 'TYO', 'MLE', 'CDG', 'ZRH'].includes(code);

          if (!facingCamera || !showPin) return;

          const projected = tempVec.clone().project(camera);
          const x = (projected.x * 0.5 + 0.5) * w;
          const y = (-projected.y * 0.5 + 0.5) * h;

          if (x < 24 || x > w - 24 || y < 24 || y > h - 24) return;

          const ap = AIRPORT_MAP[code];
          nextLabels.push({
            code,
            city: curLang === 'ar' ? ap.cityAr : ap.cityEn,
            x,
            y,
            visible: true,
            isOrigin,
            isDest,
            priceSar,
            withinBudget,
          });
        });

        setLabels(nextLabels);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      earthGeo.dispose();
      earthMat.dispose();
      earthTexture.dispose();
      atmosphereGeo.dispose();
      atmosphereMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      pinGeo.dispose();
      pulseRingGeo.dispose();
      trailDotGeo.dispose();
      pinMeshes.forEach(({ mesh, ring }) => {
        (mesh.material as THREE.Material).dispose();
        (ring.material as THREE.Material).dispose();
      });
      trailDots.forEach((dot) => (dot.material as THREE.Material).dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode]);

  return (
    <div className={`relative w-full h-full select-none ${className}`}>
      {/* Ambient radial glow behind 3D globe */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full opacity-50 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.22), rgba(14, 165, 233, 0.12) 45%, transparent 72%)',
        }}
      />

      {webglError ? (
        <div className="flex items-center justify-center w-full h-full text-slate-400 text-sm">
          {lang === 'ar' ? 'العرض ثلاثي الأبعاد يتطلب WebGL' : '3D view requires WebGL'}
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Projected 3D Interactive Airport & Price Pills */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {labels.map((lbl) => {
          const isHovered = hoveredCode === lbl.code;
          return (
            <button
              key={lbl.code}
              type="button"
              onClick={() => {
                if (!lbl.isOrigin) onSelectDestination(lbl.code);
              }}
              style={{
                transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -125%)`,
              }}
              className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md transition-all duration-200 ${
                lbl.isOrigin
                  ? 'bg-amber-400/20 border border-amber-400/70 text-amber-200 shadow-[0_0_18px_rgba(251,191,36,0.4)] z-30'
                  : lbl.isDest
                  ? 'bg-emerald-500/25 border border-emerald-400/80 text-emerald-100 shadow-[0_0_22px_rgba(16,185,129,0.5)] z-30 scale-105'
                  : isHovered
                  ? 'bg-sky-500/30 border border-sky-300 text-white z-20 scale-105'
                  : 'bg-slate-900/70 border border-slate-500/35 text-slate-200 hover:border-emerald-400/70 hover:bg-slate-900/90 z-10'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  lbl.isOrigin
                    ? 'bg-amber-400'
                    : lbl.isDest
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
                }`}
              />
              <span className="font-latin font-bold tracking-wider">{lbl.code}</span>
              <span className="hidden sm:inline opacity-90">{lbl.city}</span>
              {lbl.priceSar && !lbl.isOrigin && (
                <span className="font-latin rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                  {formatMoney(lbl.priceSar, currency, lang)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Live 3D Route Telemetry HUD Badge (Bottom Center) */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 rounded-full glass-card px-4 py-1.5 text-xs border-emerald-500/30 whitespace-nowrap">
        <span className="flex items-center gap-1.5 text-amber-300 font-bold font-latin">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          {routeStats.o.code}
        </span>
        <span className="text-emerald-400">✈</span>
        <span className="flex items-center gap-1.5 text-emerald-300 font-bold font-latin">
          {routeStats.d.code}
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        </span>
        <span className="h-3 w-px bg-slate-700" />
        <span className="text-slate-300 font-latin">
          {routeStats.km.toLocaleString('en-US')} {lang === 'ar' ? 'كم' : 'km'}
        </span>
        <span className="hidden sm:inline text-slate-400">•</span>
        <span className="hidden sm:inline text-sky-300 font-latin">
          ~{routeStats.estHours} {lang === 'ar' ? 'ساعة طيران' : 'h flight'}
        </span>
      </div>

        {/* Interactive Drag Hint */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-full bg-slate-950/65 border border-slate-700/50 px-3 py-1 text-[11px] text-slate-300 backdrop-blur-md">
        {lang === 'ar' ? 'اسحب لتدوير الخريطة • اضغط على أي وجهة' : 'Drag to rotate • Click any city'}
      </div>
    </div>
  );
};

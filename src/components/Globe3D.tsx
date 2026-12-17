import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Minus, Pause, Play, Plus } from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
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
  isOrigin: boolean;
  isDest: boolean;
  priceSar?: number;
  withinBudget: boolean;
}

const GLOBE_RADIUS = 2.05;
const MIN_CAM_DIST = 3.55;
const MAX_CAM_DIST = 6.9;

function latLngToVector3(lat: number, lng: number, radius = GLOBE_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function routeMidpointDirection(originCode: string, destCode: string): THREE.Vector3 {
  const o = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
  const d = AIRPORT_MAP[destCode] ?? AIRPORTS[5];
  const oVec = latLngToVector3(o.lat, o.lng, 1);
  const dVec = latLngToVector3(d.lat, d.lng, 1);
  const mid = oVec.add(dVec);
  if (mid.lengthSq() < 0.001) {
    return latLngToVector3(o.lat, o.lng, 1).normalize();
  }
  return mid.normalize();
}

function buildEarthTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Soft light-teal ocean with gentle shading
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#d6ecee');
  oceanGrad.addColorStop(0.5, '#c4e3e6');
  oceanGrad.addColorStop(1, '#d6ecee');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Very faint teal graticule
  ctx.strokeStyle = 'rgba(21, 127, 131, 0.07)';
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

  // Decode TopoJSON landmasses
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

  // Light land fill with slate-300 coastlines
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.2;
  ctx.lineJoin = 'round';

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

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function buildAirplaneMesh(): THREE.Group {
  const plane = new THREE.Group();

  // Ink fuselage with coral wings
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0b1f33,
    roughness: 0.5,
    metalness: 0.1,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf25c3b,
    roughness: 0.45,
    metalness: 0.05,
  });

  const fuselage = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 8), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);

  const wings = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.006, 0.036), accentMat);
  wings.position.set(0, 0, -0.005);
  plane.add(wings);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.005, 0.022), accentMat);
  tailWing.position.set(0, 0.004, -0.062);
  plane.add(tailWing);

  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.036, 0.028), accentMat);
  tailFin.position.set(0, 0.018, -0.062);
  plane.add(tailFin);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xf25c3b })
  );
  beacon.position.set(0, 0, 0.04);
  plane.add(beacon);

  return plane;
}

// ---------------------------------------------------------------------------
// Screen-space label collision helpers
// ---------------------------------------------------------------------------
const LABEL_HEIGHT = 28; // py-1 + text-xs line + price chip padding
const LABEL_GAP = 4; // breathing room between pills
const textWidthCache = new Map<string, number>();
let measureCtx: CanvasRenderingContext2D | null = null;

function measureText(text: string, font: string): number {
  const key = `${font}|${text}`;
  const cached = textWidthCache.get(key);
  if (cached !== undefined) return cached;
  if (!measureCtx) {
    measureCtx = document.createElement('canvas').getContext('2d');
  }
  let width = text.length * 7;
  if (measureCtx) {
    measureCtx.font = font;
    width = measureCtx.measureText(text).width;
  }
  textWidthCache.set(key, width);
  return width;
}

const LABEL_FONT_LATIN_BOLD = "700 12px Inter, 'IBM Plex Sans Arabic', system-ui, sans-serif";
const LABEL_FONT_BODY = "600 12px 'IBM Plex Sans Arabic', Inter, system-ui, sans-serif";
const LABEL_FONT_PRICE = "600 12px Inter, 'IBM Plex Sans Arabic', system-ui, sans-serif";

/** Approximate rendered pill width (mirrors the label markup below). */
function estimateLabelWidth(
  code: string,
  city: string,
  priceText: string | null,
  showCity: boolean
): number {
  let w = 20 + 6; // px-2.5 on both sides + dot
  w += 6 + measureText(code, LABEL_FONT_LATIN_BOLD) + code.length * 0.6; // gap + code (tracking)
  if (showCity) w += 6 + measureText(city, LABEL_FONT_BODY);
  if (priceText) w += 6 + 12 + measureText(priceText, LABEL_FONT_PRICE);
  return Math.ceil(w);
}

function buildFlightArcCurve(from: THREE.Vector3, to: THREE.Vector3): THREE.CubicBezierCurve3 {
  const distance = from.distanceTo(to);
  const arcAltitude = GLOBE_RADIUS + Math.min(1.12, Math.max(0.24, distance * 0.34));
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
  const [autoSpin, setAutoSpin] = useState(true);

  const propsRef = useRef({
    originCode,
    destinationCode,
    explorePrices,
    maxBudgetSar,
    lang,
    mode,
    onSelectDestination,
  });

  const targetCamDirRef = useRef<THREE.Vector3 | null>(null);
  const targetZoomDistRef = useRef<number>(mode === 'explorer' ? 5.65 : 5.35);
  const rebuildArcsRef = useRef<(() => void) | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const autoSpinRef = useRef(true);
  const currencyRef = useRef(currency);

  useEffect(() => {
    currencyRef.current = currency;
  }, [currency]);

  const routeStats = useMemo(() => {
    const o = AIRPORT_MAP[originCode] ?? AIRPORTS[0];
    const d = AIRPORT_MAP[destinationCode] ?? AIRPORTS[5];
    const km = haversineKm(o.lat, o.lng, d.lat, d.lng);
    const estHours = (km / 815 + 0.55).toFixed(1);
    return { o, d, km, estHours };
  }, [originCode, destinationCode]);

  const handleRecenter = useCallback(() => {
    targetCamDirRef.current = routeMidpointDirection(
      propsRef.current.originCode,
      propsRef.current.destinationCode
    );
    targetZoomDistRef.current = mode === 'explorer' ? 5.65 : 5.35;
  }, [mode]);

  const handleZoom = useCallback((delta: number) => {
    targetZoomDistRef.current = Math.max(
      MIN_CAM_DIST,
      Math.min(MAX_CAM_DIST, targetZoomDistRef.current + delta)
    );
  }, []);

  const toggleAutoSpin = useCallback(() => {
    setAutoSpin((prev) => {
      const next = !prev;
      autoSpinRef.current = next;
      if (controlsRef.current) {
        controlsRef.current.autoRotate = next;
      }
      return next;
    });
  }, []);

  // Fly smoothly to the new route midpoint whenever origin or destination changes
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
    targetCamDirRef.current = routeMidpointDirection(originCode, destinationCode);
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
    renderer.setClearColor(0x000000, 0); // Transparent: the light page shows through
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const initialDist = mode === 'explorer' ? 5.65 : 5.35;
    targetZoomDistRef.current = initialDist;

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100
    );

    const initialDir = routeMidpointDirection(
      propsRef.current.originCode,
      propsRef.current.destinationCode
    );
    camera.position.copy(initialDir.clone().multiplyScalar(initialDist));
    camera.lookAt(0, 0, 0);

    // Smooth OrbitControls for natural trackball-like camera orbiting
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.6;
    controls.enablePan = false;
    controls.enableZoom = false; // Keep page scrolling unobstructed; zoom via dedicated HUD controls
    controls.minPolarAngle = 0.35;
    controls.maxPolarAngle = Math.PI - 0.35;
    controls.autoRotate = autoSpinRef.current;
    controls.autoRotateSpeed = 0.38;
    controlsRef.current = controls;

    let resumeAutoSpinTimer: ReturnType<typeof setTimeout> | null = null;

    const onControlStart = () => {
      // Immediately yield control to user drag
      targetCamDirRef.current = null;
      controls.autoRotate = false;
      if (resumeAutoSpinTimer) clearTimeout(resumeAutoSpinTimer);
    };

    const onControlEnd = () => {
      if (resumeAutoSpinTimer) clearTimeout(resumeAutoSpinTimer);
      resumeAutoSpinTimer = setTimeout(() => {
        if (autoSpinRef.current) {
          controls.autoRotate = true;
        }
      }, 4500);
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('end', onControlEnd);

    // Soft, neutral daylight
    scene.add(new THREE.AmbientLight(0xffffff, 1.9));
    const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
    keyLight.position.set(6, 5, 6);
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xeaf6f6, 0.35);
    fillLight.position.set(-6, -3, -5);
    scene.add(fillLight);

    // Earth Sphere
    const earthTexture = buildEarthTexture();
    const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 72);
    const earthMat = new THREE.MeshPhongMaterial({
      map: earthTexture,
      specular: new THREE.Color(0x1a2a2c),
      shininess: 12,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.08,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    scene.add(earthMesh);

    // Very soft brand-teal halo (normal blending so it reads on a light page)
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
          float intensity = clamp(pow(0.67 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.1), 0.0, 1.0);
          gl_FragColor = vec4(0.122, 0.624, 0.631, intensity * 0.32);
        }
      `,
      blending: THREE.NormalBlending,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(atmosphereGeo, atmosphereMat));

    // Faint orbital guide ring
    const ringGeo = new THREE.RingGeometry(GLOBE_RADIUS * 1.24, GLOBE_RADIUS * 1.246, 128);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x157f83,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.1,
    });
    const orbitalRing = new THREE.Mesh(ringGeo, ringMat);
    orbitalRing.rotation.x = Math.PI / 2.25;
    orbitalRing.rotation.y = 0.22;
    scene.add(orbitalRing);

    // Airport Pins
    const pinsGroup = new THREE.Group();
    scene.add(pinsGroup);

    const pinMeshes: Array<{ mesh: THREE.Mesh; ring: THREE.Mesh; code: string }> = [];
    const pinGeo = new THREE.SphereGeometry(0.04, 16, 16);
    const pulseRingGeo = new THREE.RingGeometry(0.055, 0.082, 24);

    AIRPORTS.forEach((ap) => {
      const pos = latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.025);
      const mat = new THREE.MeshBasicMaterial({ color: 0x157f83 });
      const mesh = new THREE.Mesh(pinGeo, mat);
      mesh.position.copy(pos);
      mesh.userData = { code: ap.code };
      pinsGroup.add(mesh);

      const rMat = new THREE.MeshBasicMaterial({
        color: 0x157f83,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.5,
      });
      const ring = new THREE.Mesh(pulseRingGeo, rMat);
      ring.position.copy(latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.028));
      ring.lookAt(pos.clone().multiplyScalar(2));
      pinsGroup.add(ring);

      pinMeshes.push({ mesh, ring, code: ap.code });
    });

    // Dynamic Flight Arcs Group
    const routesGroup = new THREE.Group();
    scene.add(routesGroup);

    const airplane = buildAirplaneMesh();
    scene.add(airplane);

    let activeCurve: THREE.CubicBezierCurve3 | null = null;
    const trailDots: THREE.Mesh[] = [];
    const trailDotGeo = new THREE.SphereGeometry(0.016, 10, 10);
    for (let i = 0; i < 6; i++) {
      const dot = new THREE.Mesh(
        trailDotGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xfb7a5b : 0xf25c3b,
          transparent: true,
          opacity: 0.75,
        })
      );
      scene.add(dot);
      trailDots.push(dot);
    }

    const rebuildArcs = () => {
      while (routesGroup.children.length > 0) {
        const child = routesGroup.children[0] as THREE.Mesh;
        routesGroup.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material.dispose();
        }
      }

      const {
        originCode: oCode,
        destinationCode: dCode,
        explorePrices: prices,
        maxBudgetSar: budget,
      } = propsRef.current;
      const origin = AIRPORT_MAP[oCode] ?? AIRPORTS[0];
      const dest = AIRPORT_MAP[dCode] ?? AIRPORTS[5];
      const oPos = latLngToVector3(origin.lat, origin.lng, GLOBE_RADIUS + 0.02);
      const dPos = latLngToVector3(dest.lat, dest.lng, GLOBE_RADIUS + 0.02);

      pinMeshes.forEach(({ mesh, ring, code }) => {
        const mat = mesh.material as THREE.MeshBasicMaterial;
        const rMat = ring.material as THREE.MeshBasicMaterial;
        const price = prices?.[code];
        const withinBudget = !budget || !price || price <= budget;

        if (code === oCode) {
          mat.color.setHex(0x157f83); // Brand teal origin
          rMat.color.setHex(0x157f83);
          mesh.scale.setScalar(1.45);
          ring.visible = true;
        } else if (code === dCode) {
          mat.color.setHex(0x14666b); // Brand-700 destination, coral ring
          rMat.color.setHex(0xf25c3b);
          mesh.scale.setScalar(1.6);
          ring.visible = true;
        } else if (withinBudget) {
          mat.color.setHex(0x1f9fa1);
          rMat.color.setHex(0x157f83);
          mesh.scale.setScalar(0.88);
          ring.visible = false;
        } else {
          mat.color.setHex(0x94a3b8);
          mesh.scale.setScalar(0.6);
          ring.visible = false;
        }
      });

      // Faint teal route network
      AIRPORTS.forEach((ap) => {
        if (ap.code === oCode || ap.code === dCode) return;
        const price = prices?.[ap.code];
        if (budget && price && price > budget) return;

        const targetPos = latLngToVector3(ap.lat, ap.lng, GLOBE_RADIUS + 0.02);
        const curve = buildFlightArcCurve(oPos, targetPos);
        const pts = curve.getPoints(44);
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        const mat = new THREE.LineBasicMaterial({
          color: 0x157f83,
          transparent: true,
          opacity: 0.16,
        });
        routesGroup.add(new THREE.Line(geo, mat));
      });

      // Active route: solid coral arc + faint coral underlay
      activeCurve = buildFlightArcCurve(oPos, dPos);
      const tubeGeo = new THREE.TubeGeometry(activeCurve, 64, 0.014, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: 0xf25c3b,
        transparent: true,
        opacity: 1,
      });
      routesGroup.add(new THREE.Mesh(tubeGeo, tubeMat));

      const haloGeo = new THREE.TubeGeometry(activeCurve, 64, 0.028, 8, false);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xf25c3b,
        transparent: true,
        opacity: 0.14,
      });
      routesGroup.add(new THREE.Mesh(haloGeo, haloMat));
    };

    rebuildArcsRef.current = rebuildArcs;
    rebuildArcs();

    // Clean click-vs-drag detection for pin picking (never interferes with OrbitControls)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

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
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      const hit = getPinHit(e.clientX, e.clientY);
      setHoveredCode(hit);
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist < 6) {
        const hit = getPinHit(e.clientX, e.clientY);
        if (hit && hit !== propsRef.current.originCode) {
          propsRef.current.onSelectDestination(hit);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let animId = 0;
    let clock = 0;
    let frameCounter = 0;
    const tempVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      clock += 0.012;
      frameCounter++;

      // Smooth spherical camera fly-to when route changes or recenter clicked
      const currentDist = camera.position.length();
      const nextDist = currentDist + (targetZoomDistRef.current - currentDist) * 0.08;

      if (targetCamDirRef.current) {
        const curDir = camera.position.clone().normalize();
        const blendedDir = curDir.lerp(targetCamDirRef.current, 0.075).normalize();
        camera.position.copy(blendedDir.multiplyScalar(nextDist));
        if (curDir.distanceTo(targetCamDirRef.current) < 0.008) {
          targetCamDirRef.current = null;
        }
      } else if (Math.abs(targetZoomDistRef.current - currentDist) > 0.004) {
        camera.position.normalize().multiplyScalar(nextDist);
      }

      controls.update();

      orbitalRing.rotation.z += 0.001;

      // Gentle pulse on origin/destination rings
      const pulseScale = 1 + 0.25 * Math.sin(clock * 2.4);
      pinMeshes.forEach(({ ring, code }) => {
        if (code === propsRef.current.originCode || code === propsRef.current.destinationCode) {
          ring.scale.setScalar(pulseScale);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 - 0.25 * Math.sin(clock * 2.4);
        }
      });

      // Animate the plane along the active flight curve
      if (activeCurve) {
        const t = (clock * 0.2) % 1;
        const pos = activeCurve.getPoint(t);
        const nextPos = activeCurve.getPoint(Math.min(1, t + 0.015));
        airplane.position.copy(pos);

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

      // Update projected 2D HTML city labels smoothly
      if (frameCounter % 2 === 0) {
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
          const facingCamera = surfaceNormal.dot(camDir) > 0.14;

          const isOrigin = code === oCode;
          const isDest = code === dCode;
          const priceSar = prices?.[code];
          const withinBudget = !budget || !priceSar || priceSar <= budget;

          const showPin =
            isOrigin ||
            isDest ||
            (curMode === 'explorer' && withinBudget) ||
            ['MCT', 'DXB', 'IST', 'LHR', 'TYO', 'MLE', 'CDG', 'ZRH'].includes(code);

          if (!facingCamera || !showPin) return;

          const projected = tempVec.clone().project(camera);
          const x = (projected.x * 0.5 + 0.5) * w;
          const y = (-projected.y * 0.5 + 0.5) * h;

          if (x < 28 || x > w - 28 || y < 28 || y > h - 28) return;

          const ap = AIRPORT_MAP[code];
          nextLabels.push({
            code,
            city: curLang === 'ar' ? ap.cityAr : ap.cityEn,
            x,
            y,
            isOrigin,
            isDest,
            priceSar,
            withinBudget,
          });
        });

        // Collision avoidance: origin, destination, then cheapest price first.
        // Any pill overlapping an already-placed one is hidden (its globe dot stays).
        nextLabels.sort((a, b) => {
          const rank = (l: ScreenLabel) => (l.isOrigin ? 0 : l.isDest ? 1 : 2);
          const r = rank(a) - rank(b);
          if (r !== 0) return r;
          const pa = a.priceSar ?? Number.POSITIVE_INFINITY;
          const pb = b.priceSar ?? Number.POSITIVE_INFINITY;
          if (pa !== pb) return pa - pb;
          return a.code.localeCompare(b.code);
        });

        const showCity = window.matchMedia('(min-width: 640px)').matches;
        const placed: Array<{ l: number; r: number; t: number; b: number }> = [];
        const visibleLabels: ScreenLabel[] = [];
        for (const lbl of nextLabels) {
          const priceText =
            lbl.priceSar && !lbl.isOrigin ? formatMoney(lbl.priceSar, currencyRef.current, curLang) : null;
          const lw = estimateLabelWidth(lbl.code, lbl.city, priceText, showCity);
          // Matches CSS transform: translate(-50%, -125%)
          const rect = {
            l: lbl.x - lw / 2 - LABEL_GAP / 2,
            r: lbl.x + lw / 2 + LABEL_GAP / 2,
            t: lbl.y - LABEL_HEIGHT * 1.25 - LABEL_GAP / 2,
            b: lbl.y - LABEL_HEIGHT * 0.25 + LABEL_GAP / 2,
          };
          const overlaps = placed.some(
            (p) => rect.l < p.r && rect.r > p.l && rect.t < p.b && rect.b > p.t
          );
          if (overlaps) continue;
          placed.push(rect);
          visibleLabels.push(lbl);
        }

        setLabels(visibleLabels);
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      if (resumeAutoSpinTimer) clearTimeout(resumeAutoSpinTimer);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('end', onControlEnd);
      controls.dispose();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      earthGeo.dispose();
      earthMat.dispose();
      earthTexture.dispose();
      atmosphereGeo.dispose();
      atmosphereMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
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
      {/* Very soft brand-teal wash behind the globe */}
      <div
        className="pointer-events-none absolute inset-0 rounded-full opacity-60 blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(31, 159, 161, 0.12), rgba(31, 159, 161, 0.04) 48%, transparent 70%)',
        }}
      />

      {webglError ? (
        <div className="flex items-center justify-center w-full h-full text-slate-500 text-sm">
          {lang === 'ar' ? 'الخريطة التفاعلية تتطلب WebGL' : 'The interactive globe requires WebGL'}
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Projected city & fare pins */}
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
              className={`pointer-events-auto absolute top-0 left-0 flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-150 ${
                lbl.isDest
                  ? 'bg-brand-700 border-brand-700 text-white shadow-[var(--shadow-raised)] z-30'
                  : lbl.isOrigin
                  ? 'bg-white border-brand-600 text-ink shadow-sm z-30'
                  : isHovered
                  ? 'bg-brand-50 border-brand-300 text-ink shadow-sm z-20'
                  : 'bg-white border-slate-200 text-ink shadow-sm hover:border-brand-300 hover:bg-brand-50 z-10'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  lbl.isDest ? 'bg-white' : lbl.isOrigin ? 'bg-brand-600' : 'bg-brand-500'
                }`}
              />
              <span className="font-latin font-bold tracking-wide">{lbl.code}</span>
              <span
                className={`hidden sm:inline font-medium ${lbl.isDest ? 'text-white/90' : 'text-slate-600'}`}
              >
                {lbl.city}
              </span>
              {lbl.priceSar && !lbl.isOrigin && (
                <span
                  className={`font-latin rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                    lbl.isDest ? 'bg-white/15 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {formatMoney(lbl.priceSar, currency, lang)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Camera controls (zoom, recenter, auto-rotate toggle) */}
      <div className="absolute top-3 end-3 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={() => handleZoom(-0.75)}
          title={lang === 'ar' ? 'تقريب' : 'Zoom in'}
          aria-label={lang === 'ar' ? 'تقريب' : 'Zoom in'}
          className="h-9 w-9 rounded-lg bg-white border border-slate-200 text-ink shadow-sm hover:border-brand-300 hover:text-brand-700 flex items-center justify-center transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(0.75)}
          title={lang === 'ar' ? 'تبعيد' : 'Zoom out'}
          aria-label={lang === 'ar' ? 'تبعيد' : 'Zoom out'}
          className="h-9 w-9 rounded-lg bg-white border border-slate-200 text-ink shadow-sm hover:border-brand-300 hover:text-brand-700 flex items-center justify-center transition-colors"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          title={lang === 'ar' ? 'توسيط المسار' : 'Center route'}
          aria-label={lang === 'ar' ? 'توسيط المسار' : 'Center route'}
          className="h-9 w-9 rounded-lg bg-white border border-slate-200 text-ink shadow-sm hover:border-brand-300 hover:text-brand-700 flex items-center justify-center transition-colors"
        >
          <Crosshair className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleAutoSpin}
          title={
            autoSpin
              ? lang === 'ar'
                ? 'إيقاف الدوران التلقائي'
                : 'Pause rotation'
              : lang === 'ar'
              ? 'تشغيل الدوران التلقائي'
              : 'Resume rotation'
          }
          aria-label={
            autoSpin
              ? lang === 'ar'
                ? 'إيقاف الدوران التلقائي'
                : 'Pause rotation'
              : lang === 'ar'
              ? 'تشغيل الدوران التلقائي'
              : 'Resume rotation'
          }
          className="h-9 w-9 rounded-lg bg-white border border-slate-200 text-ink shadow-sm hover:border-brand-300 hover:text-brand-700 flex items-center justify-center transition-colors"
        >
          {autoSpin ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        </button>
      </div>

      {/* Route info chip */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex max-w-[calc(100%-1.5rem)] items-center gap-2.5 sm:gap-3 rounded-full bg-white border border-slate-200 shadow-sm px-4 py-1.5 text-xs whitespace-nowrap">
        <span className="flex items-center gap-1.5 text-ink font-bold font-latin">
          <span className="h-2 w-2 rounded-full bg-brand-600" />
          {routeStats.o.code}
        </span>
        <span className="text-accent-500">✈</span>
        <span className="flex items-center gap-1.5 text-ink font-bold font-latin">
          {routeStats.d.code}
          <span className="h-2 w-2 rounded-full bg-accent-500" />
        </span>
        <span className="h-3 w-px bg-slate-200" />
        <span className="text-slate-600 font-latin">
          {routeStats.km.toLocaleString('en-US')} {lang === 'ar' ? 'كم' : 'km'}
        </span>
        <span className="hidden sm:inline text-slate-400">•</span>
        <span className="hidden sm:inline text-slate-600 font-latin">
          ~{routeStats.estHours} {lang === 'ar' ? 'ساعة طيران' : 'h flight'}
        </span>
      </div>

      {/* Interaction hint */}
      <div className="pointer-events-none absolute top-3 start-3 z-20 max-w-[calc(100%-4.5rem)] truncate rounded-full bg-white/90 border border-slate-200 shadow-sm px-3 py-1 text-xs text-slate-600">
        {lang === 'ar' ? 'اسحب لتدوير الكرة • اضغط على أي مدينة' : 'Drag to rotate • Click any city'}
      </div>
    </div>
  );
};

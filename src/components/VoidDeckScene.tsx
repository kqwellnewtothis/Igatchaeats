"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { getSingaporeNowInfo, withBasePath } from "@/lib/singapore";
import { soundEngine } from "@/lib/sound";

/**
 * FEAT-004 — Animal-Crossing-style walkable Singapore HDB void-deck diorama.
 *
 * Coexistence model: this canvas is the ambient, walkable STAGE behind the HUD
 * (fixed inset-0 z-0). The dedicated <ThreeGachaponMachine> close-up in <main>
 * remains the dialing/dropping/opening reveal choreography. Walking up to the
 * hero gachapon machine (or tapping the contextual button) invokes the SAME
 * `onSpin` -> handlePressDial roll path used by the close-up; it does not start
 * a second roll flow. Two WebGL contexts exist; this one idles its GPU while a
 * receipt is shown (receiptOpenRef), mirroring the "idle the GPU" pattern in
 * ThreeGachaponMachine so mobile stays smooth.
 *
 * Conventions mirror ThreeGachaponMachine.tsx: renderer/scene/camera created
 * once in useEffect([]), geometry from primitives (no GLTF/texture downloads),
 * a single RAF loop driven by useRef mirrors of props, all resources disposed
 * on cleanup, setPixelRatio(min(devicePixelRatio,2)), prefers-reduced-motion +
 * non-WebGL fallback handling, and a throttled setState that only fires when a
 * discrete value (the nearest interactable) actually changes.
 */

export type VoidDeckInteractable = "machine" | "notice" | "chess" | "cat";

interface VoidDeckSceneProps {
  /** Invokes the existing roll path (page.tsx handlePressDial). */
  onSpin?: () => void;
  /** Opens the existing Makan Jar history popover (page.tsx setJarOpen(true)). */
  onOpenJar?: () => void;
  /** Toggles the local 1-Capsule vs 2-Choice Face-Off mode flag. */
  onToggleFaceOff?: () => void;
  /** Current face-off mode flag (for the contextual label). */
  faceOffMode?: boolean;
  /** Current gacha stage; "idle" means the machine can be spun from here. */
  stage?: string;
  /** True while a reveal receipt/modal is on screen; idles this canvas. */
  receiptOpen?: boolean;
}

type AvatarGender = "male" | "female";

interface AvatarSelection {
  gender: AvatarGender;
  shirt: number; // index into SHIRT_COLORS
}

const AVATAR_STORAGE_KEY = "igatchaeats_avatar_v1";
const HINT_STORAGE_KEY = "igatchaeats_voiddeck_hint_v1";

/** Whether the first-load walk-up hint was previously dismissed. */
function readHintDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(HINT_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

const SHIRT_COLORS: number[] = [0xe8604c, 0x2f8fd6, 0x45b06a, 0xf0b63c];
const SHIRT_SWATCH_CSS = ["#e8604c", "#2f8fd6", "#45b06a", "#f0b63c"];

const WORLD_HALF = 6.4; // world bounded to roughly 14 x 14 units

const INTERACT_RANGE: Record<VoidDeckInteractable, number> = {
  machine: 2.4,
  notice: 1.9,
  chess: 2.0,
  cat: 1.7,
};

function detectWebglSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return true;
  }
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl") || canvas.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function readSavedAvatar(): AvatarSelection {
  if (typeof window === "undefined") return { gender: "female", shirt: 0 };
  try {
    const raw = window.localStorage.getItem(AVATAR_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AvatarSelection>;
      const gender: AvatarGender =
        parsed.gender === "male" ? "male" : "female";
      const shirt =
        typeof parsed.shirt === "number" &&
        parsed.shirt >= 0 &&
        parsed.shirt < SHIRT_COLORS.length
          ? parsed.shirt
          : 0;
      return { gender, shirt };
    }
  } catch {
    // ignore storage restrictions
  }
  return { gender: "female", shirt: 0 };
}

/** Painted HDB block-number plate ("BLK 888") via CanvasTexture. */
function createBlockPlateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f3ede0";
  ctx.fillRect(0, 0, 256, 160);
  ctx.strokeStyle = "#1d566f";
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 140);
  ctx.fillStyle = "#1d566f";
  ctx.font = "bold 46px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BLK", 128, 52);
  ctx.font = "bold 72px system-ui, -apple-system, sans-serif";
  ctx.fillText("888", 128, 108);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Warm mosaic-tiled void-deck floor via CanvasTexture. */
function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d9cdb8";
  ctx.fillRect(0, 0, 256, 256);
  const tile = 64;
  const tints = ["#e4d9c4", "#d2c4ab", "#ddd0ba", "#cabfa4"];
  for (let y = 0; y < 256; y += tile) {
    for (let x = 0; x < 256; x += tile) {
      const idx = ((x / tile) + (y / tile)) % tints.length;
      ctx.fillStyle = tints[idx];
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
    }
  }
  ctx.strokeStyle = "rgba(120,108,88,0.35)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += tile) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial contact-shadow blob texture for the avatar and props. */
function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,0.42)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Tiny heart sprite texture for the cat-petting particles. */
function createHeartTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ff5d7e";
  ctx.beginPath();
  ctx.moveTo(32, 54);
  ctx.bezierCurveTo(4, 34, 12, 10, 32, 24);
  ctx.bezierCurveTo(52, 10, 60, 34, 32, 54);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Lighting palette for a given Singapore hour-of-day. */
function lightingForHour(hour: number): {
  sky: number;
  ambient: number;
  ambientIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sun: number;
  sunIntensity: number;
  tubeEmissive: number;
  tubeIntensity: number;
} {
  // Night: cozy warm-lit void deck (supper runs).
  if (hour < 6 || hour >= 20) {
    return {
      sky: 0x1b2334,
      ambient: 0x47506a,
      ambientIntensity: 0.65,
      hemiSky: 0x33405c,
      hemiGround: 0x2a2620,
      hemiIntensity: 0.5,
      sun: 0x5c6c9c,
      sunIntensity: 0.35,
      tubeEmissive: 0xfff2cf,
      tubeIntensity: 1.6,
    };
  }
  // Golden-hour sunset ~18:00-19:15.
  if (hour >= 18 && hour < 20) {
    return {
      sky: 0xf6b36a,
      ambient: 0xf1c08a,
      ambientIntensity: 0.95,
      hemiSky: 0xffcf96,
      hemiGround: 0x6b4a32,
      hemiIntensity: 0.8,
      sun: 0xff9d4d,
      sunIntensity: 1.5,
      tubeEmissive: 0xffe6b8,
      tubeIntensity: 0.55,
    };
  }
  // Crisp morning.
  if (hour >= 6 && hour < 11) {
    return {
      sky: 0xbfe4f0,
      ambient: 0xe6f3ff,
      ambientIntensity: 1.05,
      hemiSky: 0xd7f0ff,
      hemiGround: 0x8a7f6c,
      hemiIntensity: 0.9,
      sun: 0xfff3dd,
      sunIntensity: 1.75,
      tubeEmissive: 0xfff6e2,
      tubeIntensity: 0.12,
    };
  }
  // Bright afternoon.
  return {
    sky: 0x9fd4ef,
    ambient: 0xfff6e8,
    ambientIntensity: 1.15,
    hemiSky: 0xcfeeff,
    hemiGround: 0x938676,
    hemiIntensity: 1.0,
    sun: 0xfff8ee,
    sunIntensity: 2.0,
    tubeEmissive: 0xfff6e2,
    tubeIntensity: 0.1,
  };
}

export function VoidDeckScene({
  onSpin,
  onOpenJar,
  onToggleFaceOff,
  faceOffMode = false,
  stage = "idle",
  receiptOpen = false,
}: VoidDeckSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(detectWebglSupport);
  const [avatar, setAvatar] = useState<AvatarSelection>({
    gender: "female",
    shirt: 0,
  });

  // Camera focus + nearest-interactable surface to the HUD (throttled setState,
  // only when the discrete value actually changes — mirrors the dialHitbox
  // throttle pattern in ThreeGachaponMachine).
  const [cameraFocus, setCameraFocus] = useState<boolean>(false);
  const [nearest, setNearest] = useState<VoidDeckInteractable | null>(null);

  // Lightweight, dismissible first-load hint. Starts hidden to match SSR output,
  // then is shown on mount unless the player already dismissed it (persisted).
  const [hintDismissed, setHintDismissed] = useState<boolean>(true);

  // Prop mirrors read inside the RAF / handlers (never re-create the scene).
  const onSpinRef = useRef(onSpin);
  const onOpenJarRef = useRef(onOpenJar);
  const onToggleFaceOffRef = useRef(onToggleFaceOff);
  const stageRef = useRef(stage);
  const receiptOpenRef = useRef(receiptOpen);
  const cameraFocusRef = useRef(false);
  const avatarRef = useRef(avatar);

  // Imperative hooks the RAF closure installs so React handlers can drive it.
  const applyAvatarLookRef = useRef<((sel: AvatarSelection) => void) | null>(
    null
  );
  const triggerInteractRef = useRef<(() => void) | null>(null);
  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    onSpinRef.current = onSpin;
  }, [onSpin]);
  useEffect(() => {
    onOpenJarRef.current = onOpenJar;
  }, [onOpenJar]);
  useEffect(() => {
    onToggleFaceOffRef.current = onToggleFaceOff;
  }, [onToggleFaceOff]);
  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);
  useEffect(() => {
    receiptOpenRef.current = receiptOpen;
  }, [receiptOpen]);
  useEffect(() => {
    cameraFocusRef.current = cameraFocus;
  }, [cameraFocus]);
  useEffect(() => {
    avatarRef.current = avatar;
    applyAvatarLookRef.current?.(avatar);
  }, [avatar]);

  // Hydrate the persisted avatar once on mount. Deferred via queueMicrotask so
  // the effect body never calls setState synchronously (set-state-in-effect).
  useEffect(() => {
    let cancelled = false;
    const saved = readSavedAvatar();
    queueMicrotask(() => {
      if (cancelled) return;
      setAvatar(saved);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reveal the first-load hint on mount unless it was dismissed on a prior visit.
  // Deferred via queueMicrotask so the effect body never calls setState directly.
  useEffect(() => {
    let cancelled = false;
    const dismissed = readHintDismissed();
    queueMicrotask(() => {
      if (cancelled) return;
      setHintDismissed(dismissed);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDismissHint = useCallback(() => {
    soundEngine.playUiTap();
    setHintDismissed(true);
    try {
      window.localStorage.setItem(HINT_STORAGE_KEY, "1");
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const persistAvatar = useCallback((next: AvatarSelection) => {
    try {
      window.localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const handleSelectGender = useCallback(
    (gender: AvatarGender) => {
      soundEngine.playUiTap();
      setAvatar((prev) => {
        const next = { ...prev, gender };
        persistAvatar(next);
        return next;
      });
    },
    [persistAvatar]
  );

  const handleSelectShirt = useCallback(
    (shirt: number) => {
      soundEngine.playUiTap();
      setAvatar((prev) => {
        const next = { ...prev, shirt };
        persistAvatar(next);
        return next;
      });
    },
    [persistAvatar]
  );

  const handleToggleFocus = useCallback(() => {
    soundEngine.playUiTap();
    setCameraFocus((v) => !v);
  }, []);

  const handleInteractButton = useCallback(() => {
    triggerInteractRef.current?.();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !webglSupported) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x9fd4ef);
    scene.fog = new THREE.Fog(0x9fd4ef, 16, 30);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    camera.position.set(0, 7.5, 9);
    const camLookAt = new THREE.Vector3(0, 0.6, 0);
    camera.lookAt(camLookAt);

    // ---- Lighting (tinted by live Singapore time-of-day) --------------------
    const ambient = new THREE.AmbientLight(0xffffff, 1);
    scene.add(ambient);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 11, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 40;
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    sun.shadow.bias = -0.0015;
    scene.add(sun);

    const tubeMats: THREE.MeshStandardMaterial[] = [];

    const applyLighting = (hour: number) => {
      const L = lightingForHour(hour);
      (scene.background as THREE.Color).setHex(L.sky);
      scene.fog!.color.setHex(L.sky);
      ambient.color.setHex(L.ambient);
      ambient.intensity = L.ambientIntensity;
      hemi.color.setHex(L.hemiSky);
      hemi.groundColor.setHex(L.hemiGround);
      hemi.intensity = L.hemiIntensity;
      sun.color.setHex(L.sun);
      sun.intensity = L.sunIntensity;
      tubeMats.forEach((m) => {
        m.emissive.setHex(L.tubeEmissive);
        m.emissiveIntensity = L.tubeIntensity;
      });
    };

    // ---- Shared disposable resource registries ------------------------------
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // ---- Floor --------------------------------------------------------------
    const floorTex = trackTex(createFloorTexture());
    const floorGeo = trackGeo(new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2));
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    scene.add(floor);

    // Back-edge soffit beam only (the underside of the block ABOVE the letterbox
    // wall and BLK 888 plate). The deck used to be fully roofed, which boxed the
    // follow-cam in and hid the walkable space; keeping just a shallow back beam
    // preserves the authentic "void-deck under the block" read while leaving the
    // isometric view open to the sky for the Animal-Crossing-style landing.
    const soffitGeo = trackGeo(new THREE.BoxGeometry(WORLD_HALF * 2, 0.3, 1.8));
    const soffitMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xcfc6b4, roughness: 1 })
    );
    const soffit = new THREE.Mesh(soffitGeo, soffitMat);
    soffit.position.set(0, 4.4, -WORLD_HALF + 0.9);
    scene.add(soffit);

    // ---- Overhead fluorescent tube lamps ------------------------------------
    // Clustered under the back soffit so they still read as void-deck ceiling
    // lamps now that the full roof slab is gone.
    const tubeGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.12, 0.26));
    [
      [-2.6, -WORLD_HALF + 0.9],
      [2.6, -WORLD_HALF + 0.9],
      [-2.6, -WORLD_HALF + 2.4],
      [2.6, -WORLD_HALF + 2.4],
    ].forEach(([tx, tz]) => {
      const tubeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xf7f4ea,
          emissive: 0xfff2cf,
          emissiveIntensity: 0.3,
          roughness: 0.6,
        })
      );
      tubeMats.push(tubeMat);
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      tube.position.set(tx, 4.2, tz);
      scene.add(tube);
    });

    // ---- Structural HDB pillars with a BLK 888 plate ------------------------
    const pillarGeo = trackGeo(new THREE.BoxGeometry(0.62, 4.4, 0.62));
    const pillarMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe8dfce, roughness: 0.92 })
    );
    const pillarPositions: Array<[number, number]> = [
      [-WORLD_HALF + 0.9, -WORLD_HALF + 0.9],
      [WORLD_HALF - 0.9, -WORLD_HALF + 0.9],
      [-WORLD_HALF + 0.9, WORLD_HALF - 0.9],
      [WORLD_HALF - 0.9, WORLD_HALF - 0.9],
      [0, -WORLD_HALF + 0.9],
    ];
    pillarPositions.forEach(([px, pz]) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(px, 2.05, pz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);
    });

    // Block plate on the central back pillar.
    const plateTex = trackTex(createBlockPlateTexture());
    const plateGeo = trackGeo(new THREE.PlaneGeometry(0.72, 0.46));
    const plateMat = trackMat(
      new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.7 })
    );
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(0, 2.5, -WORLD_HALF + 0.9 + 0.32);
    scene.add(plate);

    // ---- HDB letterbox wall -------------------------------------------------
    const letterWallGeo = trackGeo(new THREE.BoxGeometry(3.4, 1.8, 0.4));
    const letterWallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8a97a3, roughness: 0.8, metalness: 0.2 })
    );
    const letterWall = new THREE.Mesh(letterWallGeo, letterWallMat);
    letterWall.position.set(-WORLD_HALF + 0.4, 1.1, 1.6);
    letterWall.rotation.y = Math.PI / 2;
    letterWall.castShadow = true;
    scene.add(letterWall);
    // Letterbox door grid.
    const boxDoorGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.26, 0.04));
    const boxDoorMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x6f7c88, metalness: 0.4, roughness: 0.5 })
    );
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 6; c++) {
        const door = new THREE.Mesh(boxDoorGeo, boxDoorMat);
        door.position.set(
          -WORLD_HALF + 0.4 + 0.21,
          0.55 + r * 0.38,
          1.6 - 1.3 + c * 0.52
        );
        door.rotation.y = Math.PI / 2;
        scene.add(door);
      }
    }

    // ---- Potted tropical plants (bougainvillea / frangipani) ----------------
    const makePlant = (x: number, z: number, blossom: number) => {
      const group = new THREE.Group();
      const potGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.24, 0.42, 16));
      const potMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0xb5603f, roughness: 0.9 })
      );
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.y = 0.21;
      pot.castShadow = true;
      group.add(pot);

      const foliageGeo = trackGeo(new THREE.IcosahedronGeometry(0.5, 0));
      const foliageMat = trackMat(
        new THREE.MeshStandardMaterial({ color: 0x4f9e52, roughness: 1, flatShading: true })
      );
      const foliage = new THREE.Mesh(foliageGeo, foliageMat);
      foliage.position.y = 0.85;
      foliage.scale.set(1, 1.1, 1);
      foliage.castShadow = true;
      group.add(foliage);

      const blossomGeo = trackGeo(new THREE.IcosahedronGeometry(0.16, 0));
      const blossomMat = trackMat(
        new THREE.MeshStandardMaterial({ color: blossom, roughness: 0.8, flatShading: true })
      );
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Mesh(blossomGeo, blossomMat);
        const a = (i / 5) * Math.PI * 2;
        b.position.set(Math.cos(a) * 0.42, 0.9 + Math.sin(a) * 0.2, Math.sin(a) * 0.42);
        group.add(b);
      }
      group.position.set(x, 0, z);
      scene.add(group);
    };
    makePlant(-WORLD_HALF + 1.2, WORLD_HALF - 1.2, 0xd94f8a);
    makePlant(WORLD_HALF - 1.2, WORLD_HALF - 1.2, 0xf4e7a1);

    // ---- Hero gachapon machine on a tubular steel rack ----------------------
    const machineRoot = new THREE.Group();
    machineRoot.position.set(0, 0, -1.6);
    scene.add(machineRoot);

    const steelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x20242a, metalness: 0.7, roughness: 0.35 })
    );
    const rackLegGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 12));
    [
      [-0.46, -0.36],
      [0.46, -0.36],
      [-0.46, 0.36],
      [0.46, 0.36],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(rackLegGeo, steelMat);
      leg.position.set(lx, 0.45, lz);
      leg.castShadow = true;
      machineRoot.add(leg);
    });
    const trayGeo = trackGeo(new THREE.BoxGeometry(1.15, 0.12, 0.95));
    const tray = new THREE.Mesh(trayGeo, steelMat);
    tray.position.y = 0.95;
    tray.castShadow = true;
    machineRoot.add(tray);

    const bodyGeo = trackGeo(new THREE.BoxGeometry(1.0, 1.1, 0.8));
    const bodyMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x12a050, roughness: 0.3, metalness: 0.05 })
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.6;
    body.castShadow = true;
    machineRoot.add(body);

    const domeGeo = trackGeo(new THREE.SphereGeometry(0.46, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.5));
    const domeMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.3,
        roughness: 0.05,
        clearcoat: 1,
      })
    );
    const dome = new THREE.Mesh(domeGeo, domeMat);
    dome.position.y = 2.15;
    machineRoot.add(dome);

    const lidGeo = trackGeo(new THREE.BoxGeometry(1.04, 0.16, 0.84));
    const lidMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd62825, roughness: 0.25 })
    );
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.position.y = 2.2;
    machineRoot.add(lid);

    // Soft glowing ground ring that brightens when the avatar is near.
    const ringGeo = trackGeo(new THREE.RingGeometry(0.9, 1.25, 40));
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd98a,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      })
    );
    const glowRing = new THREE.Mesh(ringGeo, ringMat);
    glowRing.position.set(0, 0.03, -1.6);
    scene.add(glowRing);

    // ---- Notice board on a pillar -------------------------------------------
    const noticeRoot = new THREE.Group();
    noticeRoot.position.set(WORLD_HALF - 1.0, 0, -1.0);
    scene.add(noticeRoot);
    const noticePostGeo = trackGeo(new THREE.BoxGeometry(0.16, 2.0, 0.16));
    const noticePost = new THREE.Mesh(noticePostGeo, steelMat);
    noticePost.position.y = 1.0;
    noticePost.castShadow = true;
    noticeRoot.add(noticePost);
    const boardGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.8, 0.08));
    const boardMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2f6b4f, roughness: 0.6 })
    );
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.position.set(0, 1.7, 0.1);
    board.castShadow = true;
    noticeRoot.add(board);
    const paperGeo = trackGeo(new THREE.PlaneGeometry(0.3, 0.4));
    const paperMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf6f1e4, roughness: 0.9 })
    );
    [-0.28, 0.0, 0.3].forEach((ox, i) => {
      const paper = new THREE.Mesh(paperGeo, paperMat);
      paper.position.set(ox, 1.7 + (i % 2) * 0.08, 0.15);
      noticeRoot.add(paper);
    });

    // ---- Stone chess table & stools -----------------------------------------
    const chessRoot = new THREE.Group();
    chessRoot.position.set(-WORLD_HALF + 1.6, 0, -1.4);
    scene.add(chessRoot);
    const stoneMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xbcb3a3, roughness: 1 })
    );
    const tableLegGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 14));
    const tableLeg = new THREE.Mesh(tableLegGeo, stoneMat);
    tableLeg.position.y = 0.35;
    tableLeg.castShadow = true;
    chessRoot.add(tableLeg);
    const tableTopGeo = trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 0.12, 20));
    const boardTex = trackTex(createChessTexture());
    const tableTopMat = trackMat(
      new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.85 })
    );
    const tableTop = new THREE.Mesh(tableTopGeo, tableTopMat);
    tableTop.position.y = 0.75;
    tableTop.castShadow = true;
    chessRoot.add(tableTop);
    const stoolGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.42, 14));
    [
      [0.9, 0],
      [-0.9, 0],
      [0, 0.9],
      [0, -0.9],
    ].forEach(([sx, sz]) => {
      const stool = new THREE.Mesh(stoolGeo, stoneMat);
      stool.position.set(sx, 0.21, sz);
      stool.castShadow = true;
      chessRoot.add(stool);
    });

    // ---- Community cat -------------------------------------------------------
    const catRoot = new THREE.Group();
    catRoot.position.set(WORLD_HALF - 2.2, 0, 2.2);
    scene.add(catRoot);
    const catMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe6a24b, roughness: 0.85 })
    );
    const catBodyGeo = trackGeo(new THREE.CapsuleGeometry(0.22, 0.4, 6, 12));
    const catBody = new THREE.Mesh(catBodyGeo, catMat);
    catBody.rotation.z = Math.PI / 2;
    catBody.position.y = 0.3;
    catBody.castShadow = true;
    catRoot.add(catBody);
    const catHeadGeo = trackGeo(new THREE.SphereGeometry(0.2, 14, 12));
    const catHead = new THREE.Mesh(catHeadGeo, catMat);
    catHead.position.set(0.32, 0.46, 0);
    catHead.castShadow = true;
    catRoot.add(catHead);
    const earGeo = trackGeo(new THREE.ConeGeometry(0.08, 0.16, 8));
    [-0.1, 0.1].forEach((ez) => {
      const ear = new THREE.Mesh(earGeo, catMat);
      ear.position.set(0.32, 0.62, ez);
      catRoot.add(ear);
    });
    const tailGeo = trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8));
    const catTail = new THREE.Mesh(tailGeo, catMat);
    catTail.position.set(-0.34, 0.45, 0);
    catTail.rotation.z = Math.PI / 4;
    catRoot.add(catTail);

    // ---- Shared contact-shadow texture --------------------------------------
    const shadowTex = trackTex(createShadowTexture());
    const makeContactShadow = (size: number): THREE.Mesh => {
      const g = trackGeo(new THREE.PlaneGeometry(size, size));
      g.rotateX(-Math.PI / 2);
      const m = trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(g, m);
      mesh.position.y = 0.02;
      return mesh;
    };
    const catShadow = makeContactShadow(1.0);
    catShadow.position.copy(catRoot.position);
    catShadow.position.y = 0.02;
    scene.add(catShadow);

    // ---- Playable chibi avatar ----------------------------------------------
    const avatarRoot = new THREE.Group();
    avatarRoot.position.set(0, 0, 2.6);
    scene.add(avatarRoot);

    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf2c7a0, roughness: 0.85 })
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: SHIRT_COLORS[0], roughness: 0.8 })
    );
    const shortsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3a4557, roughness: 0.85 })
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2320, roughness: 0.9 })
    );

    // Torso.
    const torsoGeo = trackGeo(new THREE.CapsuleGeometry(0.2, 0.32, 5, 12));
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 0.72;
    torso.castShadow = true;
    avatarRoot.add(torso);

    // Oversized rounded chibi head.
    const headGeo = trackGeo(new THREE.SphereGeometry(0.34, 20, 16));
    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.28;
    head.castShadow = true;
    avatarRoot.add(head);

    // Simple face via tiny meshes.
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.04, 8, 8));
    const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x241f1c }));
    [-0.12, 0.12].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 1.32, 0.3);
      avatarRoot.add(eye);
    });

    // Hair caps: "short" (male) and "long bob" (female) — toggle visibility.
    const shortHairGeo = trackGeo(new THREE.SphereGeometry(0.36, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55));
    const shortHair = new THREE.Mesh(shortHairGeo, hairMat);
    shortHair.position.y = 1.36;
    avatarRoot.add(shortHair);

    const longHairGeo = trackGeo(new THREE.SphereGeometry(0.38, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.78));
    const longHair = new THREE.Mesh(longHairGeo, hairMat);
    longHair.position.y = 1.33;
    longHair.visible = false;
    avatarRoot.add(longHair);

    // Arms.
    const limbGeo = trackGeo(new THREE.CapsuleGeometry(0.07, 0.3, 4, 8));
    const leftArm = new THREE.Mesh(limbGeo, skinMat);
    leftArm.position.set(-0.28, 0.78, 0);
    avatarRoot.add(leftArm);
    const rightArm = new THREE.Mesh(limbGeo, skinMat);
    rightArm.position.set(0.28, 0.78, 0);
    avatarRoot.add(rightArm);

    // Legs (shorts-colored).
    const legGeo = trackGeo(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8));
    const leftLeg = new THREE.Mesh(legGeo, shortsMat);
    leftLeg.position.set(-0.12, 0.3, 0);
    avatarRoot.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, shortsMat);
    rightLeg.position.set(0.12, 0.3, 0);
    avatarRoot.add(rightLeg);

    const avatarShadow = makeContactShadow(0.9);
    scene.add(avatarShadow);

    // Imperative avatar look updater (gender hair swap + shirt color) — swaps
    // meshes/materials without rebuilding the scene.
    applyAvatarLookRef.current = (sel: AvatarSelection) => {
      shortHair.visible = sel.gender === "male";
      longHair.visible = sel.gender === "female";
      shirtMat.color.setHex(SHIRT_COLORS[sel.shirt] ?? SHIRT_COLORS[0]);
    };
    applyAvatarLookRef.current(avatarRef.current);

    // ---- Heart particle pool (cat petting) ----------------------------------
    const heartTex = trackTex(createHeartTexture());
    interface Heart {
      sprite: THREE.Sprite;
      life: number;
      vy: number;
      vx: number;
    }
    const heartPool: Heart[] = [];
    const heartGroup = new THREE.Group();
    scene.add(heartGroup);
    for (let i = 0; i < 12; i++) {
      const mat = trackMat(
        new THREE.SpriteMaterial({ map: heartTex, transparent: true, opacity: 0 })
      );
      const sprite = new THREE.Sprite(mat);
      sprite.scale.set(0.3, 0.3, 0.3);
      sprite.visible = false;
      heartGroup.add(sprite);
      heartPool.push({ sprite, life: 0, vy: 0, vx: 0 });
    }
    const emitHearts = (origin: THREE.Vector3) => {
      if (prefersReducedMotion) return;
      let spawned = 0;
      for (const h of heartPool) {
        if (h.life > 0) continue;
        h.sprite.position.copy(origin);
        h.sprite.position.y += 0.6;
        h.life = 1;
        h.vy = 0.012 + Math.random() * 0.008;
        h.vx = (Math.random() - 0.5) * 0.01;
        h.sprite.visible = true;
        (h.sprite.material as THREE.SpriteMaterial).opacity = 1;
        if (++spawned >= 4) break;
      }
    };

    // ---- Tap-to-walk ground ripple pool -------------------------------------
    const rippleGeo = trackGeo(new THREE.RingGeometry(0.1, 0.2, 24));
    rippleGeo.rotateX(-Math.PI / 2);
    interface Ripple {
      mesh: THREE.Mesh;
      life: number;
    }
    const ripplePool: Ripple[] = [];
    for (let i = 0; i < 4; i++) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0x7fd0ff,
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
        })
      );
      const mesh = new THREE.Mesh(rippleGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.03;
      scene.add(mesh);
      ripplePool.push({ mesh, life: 0 });
    }
    const emitRipple = (x: number, z: number) => {
      for (const r of ripplePool) {
        if (r.life > 0) continue;
        r.mesh.position.set(x, 0.03, z);
        r.life = 1;
        r.mesh.visible = true;
        break;
      }
    };

    // ---- Interactables registry ---------------------------------------------
    const interactPoints: Array<{
      key: VoidDeckInteractable;
      pos: THREE.Vector3;
    }> = [
      { key: "machine", pos: new THREE.Vector3(0, 0, -1.6) },
      { key: "notice", pos: noticeRoot.position.clone() },
      { key: "chess", pos: chessRoot.position.clone() },
      { key: "cat", pos: catRoot.position.clone() },
    ];

    // ---- Input state --------------------------------------------------------
    const keys = new Set<string>();
    const moveTarget = new THREE.Vector3();
    let hasMoveTarget = false;
    let avatarFacing = 0;
    let currentNearest: VoidDeckInteractable | null = null;

    const doInteract = (key: VoidDeckInteractable) => {
      if (key === "machine") {
        if (stageRef.current === "idle") onSpinRef.current?.();
      } else if (key === "notice") {
        onOpenJarRef.current?.();
      } else if (key === "chess") {
        onToggleFaceOffRef.current?.();
        soundEngine.playUiTap();
      } else if (key === "cat") {
        soundEngine.playCatMeow();
        emitHearts(catRoot.position);
      }
    };

    // Exposed so the HUD "Interact / Spin" button can act on the nearest prop.
    triggerInteractRef.current = () => {
      if (currentNearest) doInteract(currentNearest);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) {
        keys.add(k);
        hasMoveTarget = false;
      }
      if (k === "e" || k === " ") {
        if (currentNearest) {
          e.preventDefault();
          doInteract(currentNearest);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    // Tap / click to walk toward a floor point (raycast) or interact with a prop.
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const domEl = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      const rect = domEl.getBoundingClientRect();
      ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(floor, false);
      if (hit.length > 0) {
        const p = hit[0].point;
        const cx = Math.max(-WORLD_HALF + 0.5, Math.min(WORLD_HALF - 0.5, p.x));
        const cz = Math.max(-WORLD_HALF + 0.5, Math.min(WORLD_HALF - 0.5, p.z));
        moveTarget.set(cx, 0, cz);
        hasMoveTarget = true;
        keys.clear();
        emitRipple(cx, cz);
      }
    };
    domEl.addEventListener("pointerdown", onPointerDown);

    // ---- Camera rigs --------------------------------------------------------
    const followOffset = new THREE.Vector3(0, 7.5, 6.5);
    const focusCamPos = new THREE.Vector3(0, 2.3, 1.1);
    const focusLookAt = new THREE.Vector3(0, 1.8, -1.6);
    const desiredCamPos = new THREE.Vector3();
    const desiredLookAt = new THREE.Vector3();

    // ---- Lighting refresh (mount + once per minute, no scene rebuild) -------
    applyLighting(getSingaporeNowInfo().hourSgt);
    const lightingInterval = window.setInterval(() => {
      applyLighting(getSingaporeNowInfo().hourSgt);
    }, 60000);

    // ---- Resize -------------------------------------------------------------
    const updateSize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    updateSize();
    window.addEventListener("resize", updateSize);

    // ---- RAF loop -----------------------------------------------------------
    let rafId = 0;
    let lastRenderAt = 0;
    const walkBob = { phase: 0 };
    const MOVE_SPEED = 0.055;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const tSec = now * 0.001;

      // Idle the GPU while a receipt is shown (this ambient canvas is covered).
      if (receiptOpenRef.current && now - lastRenderAt < 180) {
        return;
      }
      lastRenderAt = now;

      // --- Movement (keys + joystick + tap target) ---
      let mx = 0;
      let mz = 0;
      if (keys.has("w") || keys.has("arrowup")) mz -= 1;
      if (keys.has("s") || keys.has("arrowdown")) mz += 1;
      if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
      if (keys.has("d") || keys.has("arrowright")) mx += 1;

      const joy = joystickRef.current;
      if (joy.x !== 0 || joy.y !== 0) {
        mx += joy.x;
        mz += joy.y;
        hasMoveTarget = false;
      }

      let moving = false;
      if (mx !== 0 || mz !== 0) {
        const len = Math.hypot(mx, mz) || 1;
        mx /= len;
        mz /= len;
        avatarRoot.position.x += mx * MOVE_SPEED;
        avatarRoot.position.z += mz * MOVE_SPEED;
        avatarFacing = Math.atan2(mx, mz);
        moving = true;
      } else if (hasMoveTarget) {
        const dx = moveTarget.x - avatarRoot.position.x;
        const dz = moveTarget.z - avatarRoot.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.08) {
          avatarRoot.position.x += (dx / dist) * MOVE_SPEED;
          avatarRoot.position.z += (dz / dist) * MOVE_SPEED;
          avatarFacing = Math.atan2(dx, dz);
          moving = true;
        } else {
          hasMoveTarget = false;
        }
      }

      // Clamp to world bounds.
      avatarRoot.position.x = Math.max(
        -WORLD_HALF + 0.4,
        Math.min(WORLD_HALF - 0.4, avatarRoot.position.x)
      );
      avatarRoot.position.z = Math.max(
        -WORLD_HALF + 0.4,
        Math.min(WORLD_HALF - 0.4, avatarRoot.position.z)
      );
      avatarRoot.rotation.y += (avatarFacing - avatarRoot.rotation.y) * 0.2;

      // --- Walk-cycle bobbing + limb swing ---
      if (moving && !prefersReducedMotion) {
        walkBob.phase += 0.35;
        const swing = Math.sin(walkBob.phase) * 0.5;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.8;
        rightArm.rotation.x = swing * 0.8;
        avatarRoot.position.y = Math.abs(Math.sin(walkBob.phase)) * 0.06;
      } else {
        leftLeg.rotation.x *= 0.8;
        rightLeg.rotation.x *= 0.8;
        leftArm.rotation.x *= 0.8;
        rightArm.rotation.x *= 0.8;
        avatarRoot.position.y *= 0.8;
      }

      // Keep the avatar contact shadow glued beneath the feet.
      avatarShadow.position.set(avatarRoot.position.x, 0.02, avatarRoot.position.z);

      // --- Proximity: nearest in-range interactable ---
      let best: VoidDeckInteractable | null = null;
      let bestDist = Infinity;
      for (const ip of interactPoints) {
        const d = Math.hypot(
          ip.pos.x - avatarRoot.position.x,
          ip.pos.z - avatarRoot.position.z
        );
        if (d <= INTERACT_RANGE[ip.key] && d < bestDist) {
          best = ip.key;
          bestDist = d;
        }
      }
      currentNearest = best;
      // Throttled setState: only when the discrete nearest target CHANGES.
      setNearest((prev) => (prev === best ? prev : best));

      // Machine glow ring brightens near the hero machine.
      const machineDist = Math.hypot(
        avatarRoot.position.x - 0,
        avatarRoot.position.z - -1.6
      );
      const nearMachine = Math.max(0, 1 - machineDist / 3.2);
      ringMat.opacity = 0.18 + nearMachine * 0.5;
      if (!prefersReducedMotion) {
        const rp = 1 + Math.sin(tSec * 3) * 0.04 * nearMachine;
        glowRing.scale.set(rp, rp, rp);
      }

      // --- Idle ambient motion ---
      if (!prefersReducedMotion) {
        catTail.rotation.z = Math.PI / 4 + Math.sin(tSec * 2) * 0.25;
        dome.rotation.y = Math.sin(tSec * 0.4) * 0.05;
      }

      // --- Heart particles ---
      for (const h of heartPool) {
        if (h.life <= 0) continue;
        h.life -= 0.016;
        h.sprite.position.y += h.vy;
        h.sprite.position.x += h.vx;
        const mat = h.sprite.material as THREE.SpriteMaterial;
        mat.opacity = Math.max(0, h.life);
        if (h.life <= 0) {
          h.sprite.visible = false;
        }
      }

      // --- Ground ripples ---
      for (const r of ripplePool) {
        if (r.life <= 0) continue;
        r.life -= 0.035;
        const s = 1 + (1 - r.life) * 2.5;
        r.mesh.scale.set(s, s, s);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life * 0.7);
        if (r.life <= 0) r.mesh.visible = false;
      }

      // --- Camera: focus machine vs isometric follow-cam ---
      const focus = cameraFocusRef.current && !receiptOpenRef.current;
      if (focus) {
        desiredCamPos.copy(focusCamPos);
        desiredLookAt.copy(focusLookAt);
      } else {
        desiredCamPos.set(
          avatarRoot.position.x + followOffset.x,
          followOffset.y,
          avatarRoot.position.z + followOffset.z
        );
        desiredLookAt.set(avatarRoot.position.x, 0.8, avatarRoot.position.z);
      }
      const lerpA = prefersReducedMotion ? 1 : 0.07;
      camera.position.lerp(desiredCamPos, lerpA);
      camLookAt.lerp(desiredLookAt, lerpA);
      camera.lookAt(camLookAt);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    // ---- Cleanup: dispose EVERYTHING ----------------------------------------
    return () => {
      cancelAnimationFrame(rafId);
      window.clearInterval(lightingInterval);
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      domEl.removeEventListener("pointerdown", onPointerDown);
      applyAvatarLookRef.current = null;
      triggerInteractRef.current = null;
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // webglSupported comes from a lazy useState initializer and is stable for the
    // component lifetime, so the renderer/scene is created exactly once on mount.
  }, [webglSupported]);

  // ---- Non-WebGL fallback: original static backdrop -------------------------
  if (!webglSupported) {
    const bgUrl = withBasePath("/images/hdb-void-deck.png");
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none bg-[#23201C]"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `url("${bgUrl}")`,
            backgroundSize: "cover",
            backgroundPosition: "center 56%",
            backgroundRepeat: "no-repeat",
          }}
        />
      </div>
    );
  }

  const interactLabel: Record<VoidDeckInteractable, string> = {
    machine: "Spin Gachapon",
    notice: "Open Makan Jar",
    chess: faceOffMode ? "Mode: Face-Off" : "Mode: 1-Capsule",
    cat: "Pet the Cat",
  };

  return (
    <div className="fixed inset-0 z-0 overflow-hidden select-none">
      {/* Three.js walkable void-deck canvas (interactive, sits behind the HUD). */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full touch-none" />

      {/* Dismissible first-load hint (character-first flow). The wrapper never
          captures pointer events so it cannot block walking/interaction; only
          the dismiss button is clickable. */}
      {!hintDismissed && (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
          <div className="hud-panel flex items-center gap-3 rounded-full px-4 py-2 text-[11px] font-semibold text-neutral-100 shadow-lg">
            <span>
              Walk up to the gachapon machine to roll - WASD, tap, or joystick
            </span>
            <button
              type="button"
              onClick={handleDismissHint}
              aria-label="Dismiss hint"
              className="pointer-events-auto rounded-full bg-neutral-800/80 px-2 py-0.5 text-neutral-200 hover:bg-neutral-700 transition cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Avatar switcher pill (bottom-left) */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-10 flex flex-col gap-1.5">
        <div className="hud-panel inline-flex items-center gap-1 rounded-full p-1 text-[10px] font-bold">
          <button
            type="button"
            onClick={() => handleSelectGender("female")}
            className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
              avatar.gender === "female"
                ? "bg-[#e8604c] text-white"
                : "text-neutral-300 hover:text-white"
            }`}
          >
            Girl
          </button>
          <button
            type="button"
            onClick={() => handleSelectGender("male")}
            className={`rounded-full px-2.5 py-1 transition cursor-pointer ${
              avatar.gender === "male"
                ? "bg-[#2f8fd6] text-white"
                : "text-neutral-300 hover:text-white"
            }`}
          >
            Boy
          </button>
        </div>
        <div className="hud-panel inline-flex items-center gap-1.5 rounded-full p-1.5">
          {SHIRT_SWATCH_CSS.map((css, i) => (
            <button
              key={css}
              type="button"
              aria-label={`Shirt color ${i + 1}`}
              onClick={() => handleSelectShirt(i)}
              style={{ backgroundColor: css }}
              className={`h-4 w-4 rounded-full transition cursor-pointer ${
                avatar.shirt === i
                  ? "ring-2 ring-white ring-offset-1 ring-offset-black/40"
                  : "opacity-80 hover:opacity-100"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Focus Machine / Explore Void Deck camera toggle (bottom-right, above HUD) */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 flex flex-col items-end gap-2">
        {nearest && (
          <button
            type="button"
            onClick={handleInteractButton}
            className="hud-panel inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-amber-200 hover:bg-neutral-900/90 transition cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-amber-300 animate-ping" />
            {interactLabel[nearest]}
          </button>
        )}
        <button
          type="button"
          onClick={handleToggleFocus}
          className="hud-panel inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold text-neutral-100 hover:bg-neutral-900/90 transition cursor-pointer"
        >
          {cameraFocus ? "Explore Void Deck" : "Focus Machine"}
        </button>
      </div>

      {/* Translucent floating joystick (mobile/touch) */}
      <TouchJoystick joystickRef={joystickRef} />
    </div>
  );
}

/** Chess-board checker texture for the stone table top. */
function createChessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const n = 8;
  const s = 128 / n;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#e8e0cf" : "#5c5346";
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Minimal translucent floating joystick. Writes a normalized {x,y} vector into
 * joystickRef (read by the RAF); never drives per-frame React state.
 */
function TouchJoystick({
  joystickRef,
}: {
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
}) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const activeIdRef = useRef<number | null>(null);

  const RADIUS = 44;

  const handleStart = (e: React.PointerEvent) => {
    activeIdRef.current = e.pointerId;
    setActive(true);
  };

  const handleMove = (e: React.PointerEvent) => {
    if (activeIdRef.current !== e.pointerId) return;
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > RADIUS) {
      dx = (dx / dist) * RADIUS;
      dy = (dy / dist) * RADIUS;
    }
    setKnob({ x: dx, y: dy });
    joystickRef.current.x = dx / RADIUS;
    joystickRef.current.y = dy / RADIUS;
  };

  const handleEnd = (e: React.PointerEvent) => {
    if (activeIdRef.current !== e.pointerId) return;
    activeIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    joystickRef.current.x = 0;
    joystickRef.current.y = 0;
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={handleStart}
      onPointerMove={handleMove}
      onPointerUp={handleEnd}
      onPointerCancel={handleEnd}
      className="pointer-events-auto absolute bottom-20 left-5 z-10 flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/20 bg-white/10 backdrop-blur-sm md:hidden"
      style={{ opacity: active ? 0.9 : 0.5 }}
      aria-label="Movement joystick"
    >
      <div
        className="h-10 w-10 rounded-full bg-white/70"
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      />
    </div>
  );
}

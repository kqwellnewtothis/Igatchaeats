"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RotateCw } from "lucide-react";
import { soundEngine } from "@/lib/sound";
import type { CapsuleColor } from "@/lib/types";

export type GachaAnimStage =
  | "idle"
  | "dialing"
  | "dropping"
  | "opening"
  | "revealed";

interface ThreeGachaponMachineProps {
  stage: GachaAnimStage;
  droppedColor: CapsuleColor;
  /** True once the /api/gacha roll has resolved. Mirrored to a ref the RAF reads
   *  so the capsule knows when to stop its pending wobble and begin cracking open. */
  resultReady: boolean;
  matchingCount: number | null;
  distanceLabel: string;
  errorBanner: string | null;
  onPressDial: () => void;
  /** Fired exactly once when the capsule has finished its drop + bounce AND the
   *  roll result is ready: the parent transitions to the "opening" stage. */
  onCapsuleReadyToOpen: () => void;
  onAnimationReadyToReveal: () => void;
}

const CAPSULE_HEX: Record<CapsuleColor, number> = {
  emerald: 0x16a858,
  cobalt: 0x2574db,
  amber: 0xe3a722,
  crimson: 0xd92b27,
};

const ALL_CAPSULE_COLORS: CapsuleColor[] = [
  "emerald",
  "cobalt",
  "amber",
  "crimson",
];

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

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

/** Creates the printed Singapore Mama-Shop Display Card texture inside the 3D glass chamber */
function createPlaqueTexture(
  countText: string,
  subText: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;

  // Warm vintage card paper
  ctx.fillStyle = "#F7F3E6";
  ctx.fillRect(0, 0, 512, 256);

  // Subtle inner border
  ctx.strokeStyle = "#2A2723";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);

  // Top Red Banner Strip
  ctx.fillStyle = "#C92420";
  ctx.fillRect(22, 22, 468, 52);

  ctx.fillStyle = "#FAF8F2";
  ctx.font = "bold 25px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("IGATCHAEATS · SG MAKAN", 36, 57);

  // Green $1 pill
  ctx.fillStyle = "#129C4E";
  ctx.fillRect(390, 31, 88, 34);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.fillText("PRESS", 434, 55);

  // Main dynamic count
  ctx.fillStyle = "#181715";
  ctx.font = "bold 34px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(countText, 34, 122);

  ctx.fillStyle = "#57524A";
  ctx.font = "600 22px monospace";
  ctx.fillText(subText, 34, 156);

  // Divider
  ctx.strokeStyle = "#C8C0AE";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(34, 176);
  ctx.lineTo(478, 176);
  ctx.stroke();
  ctx.setLineDash([]);

  // Tier dots
  const legend = [
    { color: "#16A858", label: "$ Hawker" },
    { color: "#2574DB", label: "$$ Casual" },
    { color: "#E3A722", label: "$$$ Dining" },
    { color: "#D92B27", label: "★ 4.5+ Gem" },
  ];
  legend.forEach((item, idx) => {
    const x = 36 + idx * 116;
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(x + 9, 210, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#23201D";
    ctx.font = "bold 16px monospace";
    ctx.textAlign = "left";
    ctx.fillText(item.label, x + 23, 216);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Builds a two-tone 3D spherical capsule (colored upper hemisphere + cream lower hemisphere) */
function createTwoToneCapsule(
  radius: number,
  colorHex: number
): {
  root: THREE.Group;
  topHalf: THREE.Mesh;
  bottomHalf: THREE.Mesh;
  topMat: THREE.MeshPhysicalMaterial;
} {
  const root = new THREE.Group();

  const topGeo = new THREE.SphereGeometry(
    radius,
    24,
    16,
    0,
    Math.PI * 2,
    0,
    Math.PI * 0.5
  );
  const topMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const topHalf = new THREE.Mesh(topGeo, topMat);
  topHalf.castShadow = true;

  const botGeo = new THREE.SphereGeometry(
    radius,
    24,
    16,
    0,
    Math.PI * 2,
    Math.PI * 0.5,
    Math.PI * 0.5
  );
  const botMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4efe2,
    roughness: 0.24,
    metalness: 0.02,
    clearcoat: 0.6,
    transparent: true,
    opacity: 0.92,
  });
  const bottomHalf = new THREE.Mesh(botGeo, botMat);
  bottomHalf.castShadow = true;
  bottomHalf.receiveShadow = true;

  // Equatorial seam ring
  const seamGeo = new THREE.TorusGeometry(radius * 0.995, radius * 0.035, 8, 28);
  seamGeo.rotateX(Math.PI / 2);
  const seamMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
  });
  const seam = new THREE.Mesh(seamGeo, seamMat);

  root.add(topHalf, bottomHalf, seam);
  return { root, topHalf, bottomHalf, topMat };
}

export function ThreeGachaponMachine({
  stage,
  droppedColor,
  resultReady,
  matchingCount,
  distanceLabel,
  errorBanner,
  onPressDial,
  onCapsuleReadyToOpen,
  onAnimationReadyToReveal,
}: ThreeGachaponMachineProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglSupported] = useState(detectWebglSupport);
  const [dialHitbox, setDialHitbox] = useState<{
    left: number;
    top: number;
    size: number;
  } | null>(null);

  const stageRef = useRef<GachaAnimStage>(stage);
  const droppedColorRef = useRef<CapsuleColor>(droppedColor);
  const resultReadyRef = useRef<boolean>(resultReady);
  const onPressDialRef = useRef(onPressDial);
  const onReadyRevealRef = useRef(onAnimationReadyToReveal);
  const onReadyToOpenRef = useRef(onCapsuleReadyToOpen);
  const plaqueMeshRef = useRef<THREE.Mesh | null>(null);

  useEffect(() => {
    stageRef.current = stage;
  }, [stage]);

  useEffect(() => {
    droppedColorRef.current = droppedColor;
  }, [droppedColor]);

  useEffect(() => {
    resultReadyRef.current = resultReady;
  }, [resultReady]);

  useEffect(() => {
    onPressDialRef.current = onPressDial;
  }, [onPressDial]);

  useEffect(() => {
    onReadyRevealRef.current = onAnimationReadyToReveal;
  }, [onAnimationReadyToReveal]);

  useEffect(() => {
    onReadyToOpenRef.current = onCapsuleReadyToOpen;
  }, [onCapsuleReadyToOpen]);

  // Dynamically update the 3D printed display card inside the glass chamber when filter count changes
  useEffect(() => {
    const mesh = plaqueMeshRef.current;
    if (!mesh) return;
    const countStr =
      matchingCount !== null
        ? `${matchingCount.toLocaleString()} Open Stores`
        : "16,720+ SG Stores";
    const newTex = createPlaqueTexture(countStr, distanceLabel);
    const mat = mesh.material as THREE.MeshStandardMaterial;
    const oldMap = mat.map;
    mat.map = newTex;
    mat.needsUpdate = true;
    oldMap?.dispose();
  }, [matchingCount, distanceLabel]);

  const handleDialClick = useCallback(() => {
    if (stageRef.current !== "idle") return;
    onPressDialRef.current();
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
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Camera framed consistently against viewport height (Date-Gacha-Prompts spec!)
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 40);
    const defaultCamPos = new THREE.Vector3(0, 0.25, 6.8);
    const defaultLookAt = new THREE.Vector3(0, 0.05, 0);
    const currentLookAt = defaultLookAt.clone();
    camera.position.copy(defaultCamPos);
    camera.lookAt(currentLookAt);

    // Warm HDB Void Deck Studio + Tropical Daylight Lighting
    const ambient = new THREE.AmbientLight(0xfff7ea, 1.15);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xfffcf5, 0x4b433a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.1);
    keyLight.position.set(3.6, 6.2, 5.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 18;
    keyLight.shadow.bias = -0.0015;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeeff, 0.75);
    rimLight.position.set(-4.2, 3.0, -2.5);
    scene.add(rimLight);

    // Ground Plane on the Concrete HDB Floor Receiving Soft Shadows
    const floorY = -2.18;
    const floorGeo = new THREE.PlaneGeometry(14, 14);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.42 });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = floorY;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    // =========================================================================
    // BUILD THE 3D VINTAGE SINGAPORE MAMA-SHOP BOXY GACHAPON MACHINE
    // =========================================================================
    const machineRoot = new THREE.Group();
    // Slight natural three-quarter angle so 3D depth of the side capsule window is immediately visible
    const baseYaw = -0.22;
    machineRoot.rotation.y = baseYaw;
    scene.add(machineRoot);

    const boxW = 1.92;
    const boxD = 1.52;

    // 1. Black Powder-Coated Tubular Steel Rack Stand (y: -2.18 to -1.52)
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e22,
      metalness: 0.72,
      roughness: 0.34,
    });

    const legPositions = [
      [-boxW * 0.44, -boxD * 0.42],
      [boxW * 0.44, -boxD * 0.42],
      [-boxW * 0.44, boxD * 0.42],
      [boxW * 0.44, boxD * 0.42],
    ];
    legPositions.forEach(([lx, lz]) => {
      const legGeo = new THREE.CylinderGeometry(0.055, 0.05, 0.68, 16);
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(lx, -1.84, lz);
      leg.castShadow = true;
      machineRoot.add(leg);
    });

    // Front & side steel crossbars
    const frontBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, boxW * 0.9, 12),
      steelMat
    );
    frontBar.rotation.z = Math.PI / 2;
    frontBar.position.set(0, -1.92, boxD * 0.42);
    frontBar.castShadow = true;
    machineRoot.add(frontBar);

    // Heavy Black Base Tray
    const trayMesh = new THREE.Mesh(
      new THREE.BoxGeometry(boxW + 0.1, 0.12, boxD + 0.1),
      steelMat
    );
    trayMesh.position.set(0, -1.48, 0);
    trayMesh.castShadow = true;
    trayMesh.receiveShadow = true;
    machineRoot.add(trayMesh);

    // 2. Lower Kelly-Green & Vintage-Yellow ABS Body (y: -1.42 to -0.15)
    const greenMat = new THREE.MeshPhysicalMaterial({
      color: 0x11a050,
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.45,
    });
    const yellowMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6cb63,
      roughness: 0.3,
      metalness: 0.04,
      clearcoat: 0.35,
    });

    const lowerGreenBody = new THREE.Mesh(
      new THREE.BoxGeometry(boxW, 1.08, boxD),
      greenMat
    );
    lowerGreenBody.position.set(0, -0.88, 0);
    lowerGreenBody.castShadow = true;
    lowerGreenBody.receiveShadow = true;
    machineRoot.add(lowerGreenBody);

    // Yellow Molded Waist Collar
    const yellowCollar = new THREE.Mesh(
      new THREE.BoxGeometry(boxW + 0.03, 0.2, boxD + 0.03),
      yellowMat
    );
    yellowCollar.position.set(0, -0.25, 0);
    yellowCollar.castShadow = true;
    machineRoot.add(yellowCollar);

    // 3. Extruded Brushed Die-Cast Silver Coin/Dial Faceplate (Front Left-Center)
    const diecastMat = new THREE.MeshStandardMaterial({
      color: 0xc4cbd2,
      metalness: 0.82,
      roughness: 0.26,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      metalness: 0.94,
      roughness: 0.12,
    });

    const faceplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.96, 0.1),
      diecastMat
    );
    const dialCenterX = -0.34;
    const dialCenterY = -0.88;
    const frontZ = boxD / 2;
    faceplate.position.set(dialCenterX, dialCenterY, frontZ + 0.03);
    faceplate.castShadow = true;
    machineRoot.add(faceplate);

    // Top Chrome $1 Coin Slot Boss on Faceplate
    const coinBoss = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.16, 0.06),
      chromeMat
    );
    coinBoss.position.set(dialCenterX, dialCenterY + 0.31, frontZ + 0.09);
    machineRoot.add(coinBoss);

    const coinSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.11, 0.07),
      new THREE.MeshBasicMaterial({ color: 0x111111 })
    );
    coinSlit.position.set(dialCenterX, dialCenterY + 0.31, frontZ + 0.095);
    machineRoot.add(coinSlit);

    // Circular Dial Housing + Rotatable 3D Silver Bar Dial
    const dialBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.3, 0.08, 32),
      chromeMat
    );
    dialBase.rotation.x = Math.PI / 2;
    dialBase.position.set(dialCenterX, dialCenterY - 0.06, frontZ + 0.09);
    dialBase.castShadow = true;
    machineRoot.add(dialBase);

    const dialGroup = new THREE.Group();
    dialGroup.position.set(dialCenterX, dialCenterY - 0.06, frontZ + 0.14);
    machineRoot.add(dialGroup);

    const dialKnobCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.09, 28),
      chromeMat
    );
    dialKnobCyl.rotation.x = Math.PI / 2;
    dialKnobCyl.castShadow = true;
    dialGroup.add(dialKnobCyl);

    const dialGripBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.1, 0.1),
      chromeMat
    );
    dialGripBar.position.z = 0.04;
    dialGripBar.castShadow = true;
    dialGroup.add(dialGripBar);

    // Soft Pulsing Ring Around the Front Silver Dial (Date-Gacha-Prompts idle cue!)
    const pulseRingGeo = new THREE.RingGeometry(0.32, 0.37, 36);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe680,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
    });
    const pulseRing = new THREE.Mesh(pulseRingGeo, pulseRingMat);
    pulseRing.position.set(dialCenterX, dialCenterY - 0.06, frontZ + 0.11);
    machineRoot.add(pulseRing);

    // 4. Recessed Yellow Capsule Dispenser Chute & Swinging Flap Door (Front Right)
    const chuteX = 0.48;
    const chuteY = -0.92;
    const yellowChuteFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.88, 0.08),
      yellowMat
    );
    yellowChuteFrame.position.set(chuteX, chuteY, frontZ + 0.02);
    machineRoot.add(yellowChuteFrame);

    const darkCavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.62, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x101214 })
    );
    darkCavity.position.set(chuteX, chuteY - 0.06, frontZ + 0.025);
    machineRoot.add(darkCavity);

    const flapGroup = new THREE.Group();
    flapGroup.position.set(chuteX, chuteY + 0.22, frontZ + 0.075);
    machineRoot.add(flapGroup);

    const flapDoor = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.44, 0.025),
      new THREE.MeshPhysicalMaterial({
        color: 0xd8e2ec,
        metalness: 0.25,
        roughness: 0.2,
        transparent: true,
        opacity: 0.82,
      })
    );
    flapDoor.position.y = -0.22;
    flapGroup.add(flapDoor);

    // 5. Upper Clear Glass/Acrylic Chamber + 4 Cream-Yellow Corner Pillars (y: -0.15 to 1.45)
    const chamberH = 1.56;
    const chamberCenterY = 0.63;
    const creamPostMat = new THREE.MeshStandardMaterial({
      color: 0xebe0b5,
      roughness: 0.36,
      metalness: 0.04,
    });

    const postOffsetW = boxW / 2 - 0.065;
    const postOffsetD = boxD / 2 - 0.065;
    [
      [-postOffsetW, -postOffsetD],
      [postOffsetW, -postOffsetD],
      [-postOffsetW, postOffsetD],
      [postOffsetW, postOffsetD],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, chamberH, 0.13),
        creamPostMat
      );
      post.position.set(px, chamberCenterY, pz);
      post.castShadow = true;
      machineRoot.add(post);
    });

    // Refractive Clear Acrylic Glass Panes
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      depthWrite: false,
    });

    const frontGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(boxW - 0.2, chamberH - 0.06),
      glassMat
    );
    frontGlass.position.set(0, chamberCenterY, boxD / 2 - 0.02);
    machineRoot.add(frontGlass);

    const backGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(boxW - 0.2, chamberH - 0.06),
      new THREE.MeshStandardMaterial({
        color: 0x222528,
        roughness: 0.7,
        transparent: true,
        opacity: 0.55,
      })
    );
    backGlass.position.set(0, chamberCenterY, -boxD / 2 + 0.03);
    machineRoot.add(backGlass);

    const rightGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(boxD - 0.2, chamberH - 0.06),
      glassMat
    );
    rightGlass.rotation.y = Math.PI / 2;
    rightGlass.position.set(boxW / 2 - 0.02, chamberCenterY, 0);
    machineRoot.add(rightGlass);

    const leftGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(boxD - 0.2, chamberH - 0.06),
      glassMat
    );
    leftGlass.rotation.y = -Math.PI / 2;
    leftGlass.position.set(-boxW / 2 + 0.02, chamberCenterY, 0);
    machineRoot.add(leftGlass);

    // Printed Mama-Shop Display Plaque Inside Front Upper Glass
    const initialTex = createPlaqueTexture(
      matchingCount !== null
        ? `${matchingCount.toLocaleString()} Open Stores`
        : "16,720+ SG Stores",
      distanceLabel
    );
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: initialTex,
      roughness: 0.42,
    });
    const plaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 0.76),
      plaqueMat
    );
    plaqueMesh.position.set(0, chamberCenterY + 0.31, boxD / 2 - 0.06);
    machineRoot.add(plaqueMesh);
    plaqueMeshRef.current = plaqueMesh;

    // 6. Beveled Glossy Red ABS Top Lid + Chrome Key Lock (y: 1.42 to 1.68)
    const redLidMat = new THREE.MeshPhysicalMaterial({
      color: 0xd62825,
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.75,
    });
    const redLidBase = new THREE.Mesh(
      new THREE.BoxGeometry(boxW + 0.05, 0.15, boxD + 0.05),
      redLidMat
    );
    redLidBase.position.set(0, 1.48, 0);
    redLidBase.castShadow = true;
    machineRoot.add(redLidBase);

    const redLidTop = new THREE.Mesh(
      new THREE.BoxGeometry(boxW - 0.12, 0.11, boxD - 0.12),
      redLidMat
    );
    redLidTop.position.set(0, 1.6, 0);
    redLidTop.castShadow = true;
    machineRoot.add(redLidTop);

    const topLock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20),
      chromeMat
    );
    topLock.position.set(0, 1.67, 0.12);
    machineRoot.add(topLock);

    // 7. 26 Physical 3D Two-Tone Capsules Inside the Clear Chamber
    interface ChamberBall {
      group: THREE.Group;
      basePos: THREE.Vector3;
      vel: THREE.Vector3;
      rotVel: THREE.Vector3;
    }
    const chamberBalls: ChamberBall[] = [];
    const ballRadius = 0.19;

    for (let i = 0; i < 26; i++) {
      const colKey = ALL_CAPSULE_COLORS[i % ALL_CAPSULE_COLORS.length];
      const { root } = createTwoToneCapsule(ballRadius, CAPSULE_HEX[colKey]);

      const layer = Math.floor(i / 9);
      const idxInLayer = i % 9;
      const gx = ((idxInLayer % 3) - 1) * 0.44 + (Math.random() - 0.5) * 0.12;
      const gz =
        (Math.floor(idxInLayer / 3) - 1) * 0.36 + (Math.random() - 0.5) * 0.1;
      const gy = 0.06 + layer * 0.32 + (Math.random() - 0.5) * 0.04;

      const pos = new THREE.Vector3(gx, gy, gz);
      root.position.copy(pos);
      root.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 0.9
      );
      machineRoot.add(root);

      chamberBalls.push({
        group: root,
        basePos: pos.clone(),
        vel: new THREE.Vector3(),
        rotVel: new THREE.Vector3(),
      });
    }

    // 8. Hero Dispensed 3D Capsule + Unfolding 3D Paper Note + Capsule Glow Light
    const droppedRadius = 0.24;
    const droppedParts = createTwoToneCapsule(
      droppedRadius,
      CAPSULE_HEX[droppedColorRef.current]
    );
    const droppedCapsule = droppedParts.root;
    droppedCapsule.visible = false;
    scene.add(droppedCapsule);

    // Warm inner glow light when capsule pops open
    const capsuleGlow = new THREE.PointLight(0xffdf8e, 0, 2.8);
    droppedCapsule.add(capsuleGlow);

    // 3D Paper Receipt Slip rising out of the open bottom capsule shell
    const slipGeo = new THREE.PlaneGeometry(0.36, 0.52, 1, 8);
    const slipMat = new THREE.MeshStandardMaterial({
      color: 0xfaf8f2,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const slipMesh = new THREE.Mesh(slipGeo, slipMat);
    slipMesh.visible = false;
    scene.add(slipMesh);

    // =========================================================================
    // POINTER SWIPE ORBIT & RAYCAST DIAL TAP
    // =========================================================================
    let userYawOffset = 0;
    let targetYawOffset = 0;
    let isPointerDown = false;
    let downX = 0;
    let downY = 0;
    let movedDist = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      downX = e.clientX;
      downY = e.clientY;
      movedDist = 0;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isPointerDown || stageRef.current !== "idle") return;
      const dx = e.clientX - downX;
      const dy = e.clientY - downY;
      movedDist = Math.hypot(dx, dy);
      targetYawOffset = Math.max(-0.55, Math.min(0.55, dx * 0.0045));
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      targetYawOffset = 0;

      // If it was a clean tap (not a drag) while idle, check raycast against the 3D dial / faceplate
      if (movedDist < 12 && stageRef.current === "idle") {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(
          [dialGripBar, dialKnobCyl, dialBase, faceplate, pulseRing],
          true
        );
        if (hits.length > 0) {
          onPressDialRef.current();
        }
      }
    };

    const domEl = renderer.domElement;
    domEl.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp);

    // Responsive Resize Framing ("Frame camera as if window were no wider than ~0.6 * height")
    const updateSize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;

      // Keep vertical framing crisp across ultra-wide laptops & tall phones.
      // On narrow screens, hold a constant horizontal FOV so the machine's
      // full width (lid corners + stand legs) never clips the viewport edges.
      const baseFov = 36;
      const aspect = w / h;
      const fitAspect = 0.66;
      if (aspect < fitAspect) {
        const halfH = Math.tan(THREE.MathUtils.degToRad(baseFov / 2)) * fitAspect * 1.08;
        const fitFov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / aspect));
        camera.fov = Math.min(54, fitFov);
      } else {
        camera.fov = baseFov;
      }
      camera.updateProjectionMatrix();
    };
    updateSize();
    window.addEventListener("resize", updateSize);

    // =========================================================================
    // 60FPS ANIMATION LOOP (~4-SECOND DATE-GACHA CHOREOGRAPHY)
    // =========================================================================
    let rafId = 0;
    let lastStage: GachaAnimStage = stageRef.current;
    let stageStartTime = performance.now();
    let revealCallbackFired = false;
    let readyToOpenFired = false;
    let dropSettledAt = 0; // timestamp (ms) when the drop+bounce finished; 0 = not yet
    let lastCrankTickBucket = -1;
    let thudPlayed = false;

    // Scratch colors for smoothly lerping the capsule to its real rolled color
    // (the roll may resolve AFTER the drop starts, so the provisional color must
    // ease to the real one with no visible pop).
    const targetCapsuleColor = new THREE.Color();

    const chuteWorldOrigin = new THREE.Vector3();
    const capsuleLandPos = new THREE.Vector3(0.18, floorY + droppedRadius, 1.45);
    const zoomedCamPos = new THREE.Vector3(0.14, -1.12, 3.35);
    const zoomedLookAt = new THREE.Vector3(0.18, -1.76, 1.35);

    const dialWorldScratch = new THREE.Vector3();

    let lastRenderAt = 0;
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const tSec = now * 0.001;
      const curStage = stageRef.current;

      // The machine is fully hidden during "idle" (the walkable void deck
      // covers it with a transparent, pointer-events-none overlay) and during
      // "revealed" (the receipt overlay covers it). In both cases idle the
      // GPU/main thread to a low heartbeat so only one heavy WebGL scene drives
      // frames at a time and receipt/exploration taps stay snappy on low-end
      // phones. Only throttle when no transition is pending (curStage ===
      // lastStage); this guard stays BEFORE the transition-detection block so
      // the first frame after any transition (including into idle/dialing)
      // always runs its setup before throttling resumes. The active animated
      // stages (dialing/dropping/opening) are never throttled.
      if (
        (curStage === "idle" || curStage === "revealed") &&
        curStage === lastStage &&
        now - lastRenderAt < 160
      ) {
        return;
      }
      lastRenderAt = now;

      // Detect stage transitions
      if (curStage !== lastStage) {
        stageStartTime = now;
        if (curStage === "dialing") {
          revealCallbackFired = false;
          readyToOpenFired = false;
          dropSettledAt = 0;
          lastCrankTickBucket = -1;
          thudPlayed = false;
          droppedCapsule.visible = false;
          slipMesh.visible = false;
          capsuleGlow.intensity = 0;
          soundEngine.playCoinClink();

          // Kick 3D chamber capsules with energetic upward & lateral impulses
          chamberBalls.forEach((b) => {
            b.vel.set(
              (Math.random() - 0.5) * 0.09,
              0.05 + Math.random() * 0.09,
              (Math.random() - 0.5) * 0.08
            );
            b.rotVel.set(
              (Math.random() - 0.5) * 0.25,
              (Math.random() - 0.5) * 0.25,
              (Math.random() - 0.5) * 0.25
            );
          });
        } else if (curStage === "dropping") {
          readyToOpenFired = false;
          dropSettledAt = 0;
          // Snap to the current (possibly provisional) color at drop start; if the
          // real rolled color arrives mid-drop it is lerped in smoothly below.
          droppedParts.topMat.color.setHex(
            CAPSULE_HEX[droppedColorRef.current]
          );
          droppedParts.topHalf.position.set(0, 0, 0);
          droppedParts.topHalf.rotation.set(0, 0, 0);
          droppedParts.topHalf.visible = true;
          droppedCapsule.visible = true;

          // Start from the 3D chute opening in world coordinates
          machineRoot.localToWorld(
            chuteWorldOrigin.set(chuteX, chuteY - 0.1, frontZ + 0.12)
          );
          droppedCapsule.position.copy(chuteWorldOrigin);
        } else if (curStage === "idle") {
          readyToOpenFired = false;
          dropSettledAt = 0;
          droppedCapsule.visible = false;
          slipMesh.visible = false;
          capsuleGlow.intensity = 0;
          flapGroup.rotation.x = 0;
          dialGroup.rotation.z = 0;
        }
        lastStage = curStage;
      }

      const elapsed = (now - stageStartTime) / 1000;

      // 1. IDLE STATE: Gentle machine sway + pulsing ring on silver dial
      if (curStage === "idle") {
        userYawOffset += (targetYawOffset - userYawOffset) * 0.12;
        const sway = prefersReducedMotion ? 0 : Math.sin(tSec * 0.9) * 0.035;
        machineRoot.rotation.y = baseYaw + sway + userYawOffset;

        pulseRing.visible = true;
        const pulse = 1 + Math.sin(tSec * 3.1) * 0.09;
        pulseRing.scale.set(pulse, pulse, 1);
        pulseRingMat.opacity = 0.42 + Math.sin(tSec * 3.1) * 0.28;

        // Smoothly glide camera back out if returning from a reveal
        camera.position.lerp(defaultCamPos, 0.09);
        currentLookAt.lerp(defaultLookAt, 0.09);
        camera.lookAt(currentLookAt);

        // Settle chamber capsules back to rest
        chamberBalls.forEach((b) => {
          b.group.position.lerp(b.basePos, 0.12);
        });
      }

      // 2. DIALING STATE (0 -> 1.1s): Dial turns 360°, capsules jostle wildly inside glass
      if (curStage === "dialing") {
        pulseRing.visible = false;
        const p = Math.min(1, elapsed / 1.05);
        const eased = easeInOutCubic(p);
        dialGroup.rotation.z = -eased * Math.PI * 2;

        // Slight machine vibration
        if (!prefersReducedMotion) {
          machineRoot.rotation.y =
            baseYaw + Math.sin(elapsed * 38) * 0.018;
        }

        const tickBucket = Math.floor(p * 7);
        if (tickBucket > lastCrankTickBucket && tickBucket <= 7) {
          lastCrankTickBucket = tickBucket;
          soundEngine.playCrankTick(tickBucket);
        }

        // Simulate 3D capsule jostling & bouncing inside chamber bounds
        chamberBalls.forEach((b) => {
          b.vel.y -= 0.0042; // gravity
          if (p < 0.78 && Math.random() < 0.18) {
            b.vel.y += 0.028;
            b.vel.x += (Math.random() - 0.5) * 0.03;
            b.vel.z += (Math.random() - 0.5) * 0.03;
          }
          b.group.position.add(b.vel);
          b.group.rotation.x += b.rotVel.x;
          b.group.rotation.y += b.rotVel.y;

          const maxX = 0.62;
          const maxZ = 0.44;
          if (b.group.position.x > maxX || b.group.position.x < -maxX) {
            b.vel.x *= -0.75;
            b.group.position.x = Math.max(
              -maxX,
              Math.min(maxX, b.group.position.x)
            );
          }
          if (b.group.position.z > maxZ || b.group.position.z < -maxZ) {
            b.vel.z *= -0.75;
            b.group.position.z = Math.max(
              -maxZ,
              Math.min(maxZ, b.group.position.z)
            );
          }
          if (b.group.position.y < 0.04) {
            b.group.position.y = 0.04;
            b.vel.y = Math.abs(b.vel.y) * 0.65;
          }
          if (b.group.position.y > 0.95) {
            b.group.position.y = 0.95;
            b.vel.y *= -0.6;
          }
        });
      }

      // 3. DROPPING STATE: Chute opens, capsule drops & bounces, camera glides in.
      //    Once the drop + bounce completes, the capsule EITHER holds in a gentle
      //    wobble/glow (roll still pending) OR fires onCapsuleReadyToOpen (roll
      //    ready). This decouples the physics from /api/gacha latency entirely —
      //    all driven by refs/time, never React state per frame.
      if (curStage === "dropping") {
        pulseRing.visible = false;

        // Smoothly ease the capsule toward the real rolled color. If the roll
        // resolved mid-drop and handed us a different color via droppedColorRef,
        // this lerps it in with no visible pop/teleport.
        targetCapsuleColor.setHex(CAPSULE_HEX[droppedColorRef.current]);
        droppedParts.topMat.color.lerp(targetCapsuleColor, 0.16);

        const p = Math.min(1, elapsed / 1.2);
        const camT = prefersReducedMotion ? 1 : easeInOutCubic(p);

        // Settle chamber balls back gently
        chamberBalls.forEach((b) => {
          b.group.position.lerp(b.basePos, 0.1);
        });
        machineRoot.rotation.y += (baseYaw - machineRoot.rotation.y) * 0.12;

        // Chute flap swings open then relaxes
        flapGroup.rotation.x =
          p < 0.45 ? -Math.sin((p / 0.45) * Math.PI) * 0.95 : 0;

        // Parabolic drop + realistic floor bounce
        const horizT = Math.min(1, p * 1.15);
        droppedCapsule.position.x = THREE.MathUtils.lerp(
          chuteWorldOrigin.x,
          capsuleLandPos.x,
          horizT
        );
        droppedCapsule.position.z = THREE.MathUtils.lerp(
          chuteWorldOrigin.z,
          capsuleLandPos.z,
          horizT
        );

        let yPos: number;
        if (p < 0.55) {
          const fallT = p / 0.55;
          yPos = THREE.MathUtils.lerp(
            chuteWorldOrigin.y,
            capsuleLandPos.y,
            fallT * fallT
          );
        } else if (p < 0.8) {
          if (!thudPlayed) {
            thudPlayed = true;
            soundEngine.playCapsuleThud();
          }
          const b1 = (p - 0.55) / 0.25;
          yPos = capsuleLandPos.y + Math.sin(b1 * Math.PI) * 0.24;
        } else {
          const b2 = (p - 0.8) / 0.2;
          yPos = capsuleLandPos.y + Math.sin(b2 * Math.PI) * 0.07;
        }

        if (p < 1) {
          // Still dropping / bouncing
          droppedCapsule.position.y = yPos;
          droppedCapsule.rotation.z = -horizT * 1.1;
          droppedCapsule.rotation.x = horizT * 0.45;
          capsuleGlow.intensity = 0;
        } else {
          // Drop + bounce finished. Record when it settled (once).
          if (dropSettledAt === 0) {
            dropSettledAt = now;
          }
          droppedCapsule.position.copy(capsuleLandPos);

          if (resultReadyRef.current) {
            // Roll is ready: ease the capsule upright and hand off to the
            // crack-open stage exactly once.
            droppedCapsule.rotation.z += (0 - droppedCapsule.rotation.z) * 0.2;
            droppedCapsule.rotation.x +=
              (0.12 - droppedCapsule.rotation.x) * 0.2;
            capsuleGlow.intensity +=
              (0 - capsuleGlow.intensity) * 0.2;
            if (!readyToOpenFired) {
              readyToOpenFired = true;
              onReadyToOpenRef.current();
            }
          } else {
            // Roll still pending: gentle "wobble + glow" hold, driven entirely
            // by time here (no teleport, no stall). Keeps the capsule alive in
            // the tray while we wait for /api/gacha to resolve.
            const hold = (now - dropSettledAt) / 1000;
            droppedCapsule.position.y =
              capsuleLandPos.y + Math.sin(hold * 2.4) * 0.01;
            droppedCapsule.rotation.z = Math.sin(hold * 2.2) * 0.14;
            droppedCapsule.rotation.x =
              0.08 + Math.sin(hold * 1.7 + 1.3) * 0.06;
            // Soft breathing glow pulse to reassure the roll is in flight.
            capsuleGlow.intensity = 0.6 + (Math.sin(hold * 3.0) * 0.5 + 0.5) * 1.1;
          }
        }

        // Camera smoothly glides down & in to follow the capsule!
        if (!prefersReducedMotion) {
          camera.position.lerpVectors(defaultCamPos, zoomedCamPos, camT);
          currentLookAt.lerpVectors(defaultLookAt, zoomedLookAt, camT);
          camera.lookAt(currentLookAt);
        }
      }

      // 4. OPENING STATE (0 -> 1.05s): Capsule glows, top pops off in 3D, paper receipt rises out!
      if (curStage === "opening" || curStage === "revealed") {
        pulseRing.visible = false;
        const p = curStage === "revealed" ? 1 : Math.min(1, elapsed / 0.95);
        const popT = easeOutBack(Math.min(1, p * 1.15));

        if (!prefersReducedMotion) {
          camera.position.lerp(zoomedCamPos, 0.14);
          currentLookAt.lerp(zoomedLookAt, 0.14);
          camera.lookAt(currentLookAt);
        }

        // Upright the bottom half cleanly so it sits like an open cup at the bottom (like Preview 3!)
        droppedCapsule.position.copy(capsuleLandPos);
        droppedCapsule.rotation.z += (0 - droppedCapsule.rotation.z) * 0.18;
        droppedCapsule.rotation.x += (0.12 - droppedCapsule.rotation.x) * 0.18;

        // Warm glow pulse
        capsuleGlow.intensity = Math.sin(Math.min(1, p) * Math.PI) * 3.2;

        // Top colored hemisphere pops off & arcs back-left
        droppedParts.topHalf.position.set(
          -popT * 0.48,
          popT * 0.44,
          -popT * 0.28
        );
        droppedParts.topHalf.rotation.z = popT * 1.15;
        droppedParts.topHalf.rotation.x = -popT * 0.65;
        if (curStage === "revealed") {
          droppedParts.topHalf.visible = false;
        }

        // 3D Paper Note unfolds upward out of the open bottom capsule toward the camera
        slipMesh.visible = curStage === "opening";
        const noteT = easeInOutCubic(p);
        slipMesh.position.set(
          capsuleLandPos.x,
          capsuleLandPos.y + 0.12 + noteT * 0.58,
          capsuleLandPos.z + noteT * 0.45
        );
        slipMesh.scale.set(0.45 + noteT * 1.35, 0.3 + noteT * 1.55, 1);
        slipMesh.lookAt(camera.position);

        if (curStage === "opening" && p >= 0.92 && !revealCallbackFired) {
          revealCallbackFired = true;
          onReadyRevealRef.current();
        }
      }

      // Project 3D dial center to 2D screen coordinates for accessible HTML tap overlay
      if (curStage === "idle") {
        dialGroup.getWorldPosition(dialWorldScratch);
        dialWorldScratch.project(camera);
        const w = container.clientWidth;
        const h = container.clientHeight;
        const sx = (dialWorldScratch.x * 0.5 + 0.5) * w;
        const sy = (-dialWorldScratch.y * 0.5 + 0.5) * h;
        setDialHitbox((prev) => {
          const size = Math.max(76, Math.min(112, Math.round(h * 0.12)));
          if (
            prev &&
            Math.abs(prev.left - sx) < 2 &&
            Math.abs(prev.top - sy) < 2 &&
            prev.size === size
          ) {
            return prev;
          }
          return { left: Math.round(sx), top: Math.round(sy), size };
        });
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateSize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointerdown", onPointerDown);
      plaqueMeshRef.current = null;
      renderer.dispose();
    };
    // webglSupported comes from a lazy useState initializer and is stable for the
    // component lifetime, so the renderer/scene is created exactly once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative h-full w-full flex-1 select-none overflow-hidden">
      {/* Three.js WebGL 3D Canvas */}
      {webglSupported ? (
        <div
          ref={mountRef}
          className="absolute inset-0 h-full w-full touch-none"
        />
      ) : (
        /* Graceful Non-WebGL Fallback Card */
        <div className="flex h-full w-full flex-col items-center justify-center p-6">
          <div className="hud-panel rounded-2xl p-6 text-center max-w-xs space-y-4">
            <p className="font-display text-lg font-bold text-white">
              SG Makan Gacha
            </p>
            <p className="text-xs text-neutral-300">
              {matchingCount !== null
                ? `${matchingCount} verified eateries in ${distanceLabel}`
                : "Ready to roll"}
            </p>
            <button
              type="button"
              disabled={stage !== "idle"}
              onClick={handleDialClick}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 font-display text-sm font-bold text-white"
            >
              Press the Dial
            </button>
          </div>
        </div>
      )}

      {/* Accessible Invisible Tap Hitbox Aligned Directly Over the 3D Silver Dial */}
      {webglSupported && stage === "idle" && dialHitbox && (
        <button
          id="press-3d-dial-btn"
          type="button"
          onClick={handleDialClick}
          aria-label="Press the 3D gachapon dial to dispense a makan capsule"
          style={{
            left: dialHitbox.left - dialHitbox.size / 2,
            top: dialHitbox.top - dialHitbox.size / 2,
            width: dialHitbox.size,
            height: dialHitbox.size,
          }}
          className="group absolute z-10 rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <span className="sr-only">Press the dial</span>
        </button>
      )}

      {/* Minimalist Floating Prompt Beneath the 3D Machine (Date-Gacha style: very few words!) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-5 z-10 flex flex-col items-center gap-2 px-4">
        {errorBanner && (
          <div className="pointer-events-auto max-w-sm rounded-xl border border-amber-400/45 bg-neutral-950/90 px-3.5 py-2 text-center text-xs font-medium text-amber-200 shadow-lg backdrop-blur-md">
            {errorBanner}
          </div>
        )}

        {stage === "idle" && (
          <button
            id="bottom-press-dial-pill"
            type="button"
            onClick={handleDialClick}
            className="pointer-events-auto hud-panel inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-neutral-100 hover:bg-neutral-900/90 transition cursor-pointer"
          >
            <span className="h-2 w-2 rounded-full bg-amber-300 animate-ping" />
            <span>Press the silver dial to roll</span>
          </button>
        )}

        {(stage === "dialing" || stage === "dropping" || stage === "opening") && (
          <div className="hud-panel inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-amber-200">
            <RotateCw className="h-3.5 w-3.5 animate-spin" />
            <span>
              {stage === "dialing"
                ? "Turning dial..."
                : stage === "dropping"
                ? "Capsule rolling out..."
                : "Opening makan receipt..."}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Gamepad2 } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface GameCanvasProps {
  onExit?: () => void;
}

interface PlatformBox {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  shatterable?: boolean;
  shatterTimer?: number;
  broken?: boolean;
  respawnTimer?: number;
  group: THREE.Group;
}

interface PlayerPhysics {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  runCycle: number;
  squashX: number;
  squashY: number;
  spawnX: number;
  spawnY: number;
}

const GRAVITY = -32;
const MOVE_SPEED = 9.2;
const JUMP_VELOCITY = 13.8;

const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Draws a black-and-white hand-drawn student sprite frame onto a 2D canvas
 * for use as a procedural Three.js CanvasTexture.
 */
function drawHandDrawnStudentFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pose: 'idle' | 'runA' | 'runB' | 'jump'
) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h - 14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Legs
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 8;
  if (pose === 'jump') {
    ctx.beginPath();
    ctx.moveTo(-12, -52);
    ctx.lineTo(-42, -26);
    ctx.lineTo(-34, -6);
    ctx.moveTo(12, -52);
    ctx.lineTo(42, -26);
    ctx.lineTo(36, -6);
    ctx.stroke();

    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.ellipse(-34, -4, 14, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(38, -4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const stride = pose === 'runA' ? 24 : pose === 'runB' ? -24 : 4;
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(-10 - stride, -6);
    ctx.moveTo(10, -52);
    ctx.lineTo(10 + stride, -6);
    ctx.stroke();

    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.ellipse(-6 - stride, -4, 14, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(14 + stride, -4, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Backpack
  ctx.fillStyle = '#7c7c7c';
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(-42, -110, 26, 48, 8);
  ctx.fill();
  ctx.stroke();

  // Shorts
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.roundRect(-22, -70, 44, 24, 4);
  ctx.fill();
  ctx.stroke();

  // Shirt torso
  ctx.fillStyle = '#bcbcbc';
  ctx.beginPath();
  ctx.roundRect(-25, -115, 50, 48, 8);
  ctx.fill();
  ctx.stroke();

  // Straps
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-12, -112);
  ctx.lineTo(-12, -74);
  ctx.moveTo(12, -112);
  ctx.lineTo(12, -74);
  ctx.stroke();

  // Arms
  const armOffset = pose === 'jump' ? -22 : pose === 'runA' ? 16 : pose === 'runB' ? -16 : 0;
  ctx.beginPath();
  ctx.moveTo(20, -104);
  ctx.lineTo(38 + armOffset * 0.4, -76 + armOffset * 0.5);
  ctx.moveTo(-20, -104);
  ctx.lineTo(-36 - armOffset * 0.4, -76 - armOffset * 0.5);
  ctx.stroke();

  // Head
  const headY = -148;
  ctx.fillStyle = '#f4f4f4';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.ellipse(0, headY, 34, 37, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hand-drawn messy hair tufts
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.moveTo(-33, headY - 6);
  ctx.quadraticCurveTo(-34, headY - 46, -4, headY - 40);
  ctx.lineTo(5, headY - 50);
  ctx.lineTo(15, headY - 38);
  ctx.quadraticCurveTo(36, headY - 40, 33, headY - 6);
  ctx.quadraticCurveTo(12, headY - 24, -33, headY - 6);
  ctx.fill();

  // Cartoon eyes
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(4, headY - 4, 10, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(22, headY - 4, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.arc(7, headY - 4, 4.2, 0, Math.PI * 2);
  ctx.arc(25, headY - 4, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Mouth
  ctx.lineWidth = 5;
  if (pose === 'jump') {
    ctx.beginPath();
    ctx.ellipse(13, headY + 18, 9, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(13, headY + 14, 9, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  ctx.restore();
}

function createWordPlatformTexture(label: string, shatterable = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = shatterable ? '#949494' : '#6e6e6e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top highlight & bottom shadow bevel
  ctx.fillStyle = '#a3a3a3';
  ctx.fillRect(0, 0, canvas.width, 18);
  ctx.fillStyle = '#404040';
  ctx.fillRect(0, canvas.height - 18, canvas.width, 18);

  // Hand-drawn ink border and masonry cracks
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

  ctx.lineWidth = 4;
  const crackCount = shatterable ? 5 : 3;
  for (let i = 1; i <= crackCount; i++) {
    const cx = (canvas.width / (crackCount + 1)) * i;
    ctx.beginPath();
    ctx.moveTo(cx, 6);
    ctx.lineTo(cx - 12, 46);
    ctx.lineTo(cx + 9, 82);
    if (shatterable) ctx.lineTo(cx - 8, canvas.height - 8);
    ctx.stroke();
  }

  // Bold milestone label
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 11;
  const fontSize = Math.min(58, Math.max(32, Math.floor(420 / Math.max(4, label.length * 0.62))));
  ctx.font = `800 ${fontSize}px "Bricolage Grotesque", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(label, canvas.width / 2, canvas.height / 2 + 2);
  ctx.fillText(label, canvas.width / 2, canvas.height / 2 + 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(20, 20, 20, 0.55)');
  grad.addColorStop(1, 'rgba(20, 20, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function GameCanvas({ onExit }: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const touchRef = useRef({
    left: false,
    right: false,
    jumpHeld: false,
    jumpJustPressed: false,
  });
  const [showTouch, setShowTouch] = useState<boolean>(
    () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0)
  );
  const [webglError, setWebglError] = useState(false);
  const [status, setStatus] = useState({
    platformLabel: 'SCHOOL',
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const isSoftwareGl = detectSoftwareWebGL();
      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;

      // 1. Scene, Camera, Renderer
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xdcdcdc);
      scene.fog = new THREE.Fog(0xdcdcdc, 26, 65);

      const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 140);
      camera.position.set(0, 4.2, 16);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.setSize(width, height);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);

    // Studio environment reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const envTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = envTarget.texture;
    envScene.dispose();
    pmrem.dispose();

    // Warm/cool 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x737373, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(10, 18, 12);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 55;
      keyLight.shadow.camera.left = -22;
      keyLight.shadow.camera.right = 22;
      keyLight.shadow.camera.top = 15;
      keyLight.shadow.camera.bottom = -15;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.55);
    rimLight.position.set(-10, 8, -10);
    scene.add(rimLight);

    // Track disposable resources
    const disposables: Array<{ dispose: () => void }> = [envTarget];
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // 2. Hand-Drawn Inked 3D Platforms (Composite Group: slab + bevel cap + ink edge)
    const platformDefs: Array<Omit<PlatformBox, 'group'>> = [
      { id: 'school', label: 'SCHOOL', x: 0, y: 0, z: 0, w: 6.5, h: 1.8, d: 3.4 },
      { id: 'college', label: 'COLLEGE', x: 8.8, y: 1.1, z: 0, w: 6.2, h: 1.8, d: 3.4 },
      { id: 'job', label: 'JOB', x: 17.0, y: 2.0, z: 0, w: 4.2, h: 1.6, d: 3.2, shatterable: true },
      { id: 'exams', label: 'COMPETITIVE EXAMS', x: 21.6, y: -0.4, z: 0, w: 8.6, h: 1.8, d: 3.6 },
      { id: 'attempt1', label: '1ST ATTEMPT', x: 32.2, y: 1.1, z: 0, w: 5.8, h: 1.7, d: 3.4 },
      { id: 'attempt4', label: '4TH ATTEMPT', x: 40.0, y: 2.3, z: 0, w: 6.0, h: 1.7, d: 3.4 },
      { id: 'success', label: 'SUCCESS!', x: 48.2, y: 3.2, z: 0, w: 7.0, h: 2.0, d: 3.8 },
    ];

    const capMat = new THREE.MeshStandardMaterial({
      color: 0x262626,
      roughness: 0.82,
      metalness: 0.08,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: 0x575757,
      roughness: 0.9,
      metalness: 0.05,
    });
    disposables.push(capMat, sideMat);

    const platforms: PlatformBox[] = platformDefs.map((def) => {
      const group = new THREE.Group();
      group.position.set(def.x, def.y, def.z);

      // Core 3D stone block
      const bodyGeo = new THREE.BoxGeometry(def.w, def.h, def.d);
      const faceTex = createWordPlatformTexture(def.label, def.shatterable);
      faceTex.anisotropy = maxAnisotropy;
      const frontMat = new THREE.MeshStandardMaterial({
        map: faceTex,
        roughness: 0.85,
        metalness: 0.05,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, [
        sideMat,
        sideMat,
        capMat,
        sideMat,
        frontMat,
        frontMat,
      ]);
      bodyMesh.position.y = -def.h / 2;
      bodyMesh.castShadow = !isSoftwareGl;
      bodyMesh.receiveShadow = true;

      // Top beveled trim rim
      const trimGeo = new THREE.BoxGeometry(def.w + 0.14, 0.16, def.d + 0.14);
      const trimMesh = new THREE.Mesh(trimGeo, capMat);
      trimMesh.position.y = -0.06;
      trimMesh.receiveShadow = true;

      // Support pillar underneath
      const pillarGeo = new THREE.BoxGeometry(def.w * 0.72, 10, def.d * 0.72);
      const pillarMesh = new THREE.Mesh(pillarGeo, sideMat);
      pillarMesh.position.y = -def.h - 5;

      group.add(bodyMesh, trimMesh, pillarMesh);
      scene.add(group);

      disposables.push(bodyGeo, trimGeo, pillarGeo, faceTex, frontMat);

      return {
        ...def,
        shatterTimer: 0,
        broken: false,
        respawnTimer: 0,
        group,
      };
    });

    // Subtle background 3D inked clouds for depth
    const cloudGroup = new THREE.Group();
    const cloudGeo = new THREE.BoxGeometry(3.2, 0.9, 0.8);
    const cloudTopGeo = new THREE.BoxGeometry(1.8, 0.7, 0.8);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
    });
    disposables.push(cloudGeo, cloudTopGeo, cloudMat);

    for (let i = 0; i < 10; i++) {
      const c = new THREE.Group();
      const base = new THREE.Mesh(cloudGeo, cloudMat);
      const top = new THREE.Mesh(cloudTopGeo, cloudMat);
      top.position.set(0, 0.75, 0);
      c.add(base, top);
      c.position.set(i * 6.5 - 4, 6.2 + (i % 3) * 1.4, -7 - (i % 3) * 2.5);
      cloudGroup.add(c);
    }
    scene.add(cloudGroup);

    // 3. Player Character (Placeholder Black-and-White Hand-Drawn Sprite in 3D Group)
    const spriteFrames: Record<'idle' | 'runA' | 'runB' | 'jump', THREE.CanvasTexture> = {
      idle: (() => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        drawHandDrawnStudentFrame(c.getContext('2d')!, 256, 256, 'idle');
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAnisotropy;
        return t;
      })(),
      runA: (() => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        drawHandDrawnStudentFrame(c.getContext('2d')!, 256, 256, 'runA');
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAnisotropy;
        return t;
      })(),
      runB: (() => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        drawHandDrawnStudentFrame(c.getContext('2d')!, 256, 256, 'runB');
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAnisotropy;
        return t;
      })(),
      jump: (() => {
        const c = document.createElement('canvas');
        c.width = 256;
        c.height = 256;
        drawHandDrawnStudentFrame(c.getContext('2d')!, 256, 256, 'jump');
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = maxAnisotropy;
        return t;
      })(),
    };
    disposables.push(spriteFrames.idle, spriteFrames.runA, spriteFrames.runB, spriteFrames.jump);

    const playerGroup = new THREE.Group();
    const spriteGeo = new THREE.PlaneGeometry(2.3, 2.3);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: spriteFrames.idle,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
    });
    const spriteMesh = new THREE.Mesh(spriteGeo, spriteMat);
    // Pivot bottom-center at y = 0 of playerGroup
    spriteMesh.position.y = 1.12;

    // Subtle 3D backpack depth accent behind sprite + inked ground shadow
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1.4, 0.9);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.03;

    playerGroup.add(spriteMesh);
    scene.add(playerGroup);
    scene.add(shadowMesh);
    disposables.push(spriteGeo, spriteMat, shadowTex, shadowGeo, shadowMat);

    // 4. Physics State & Input
    const player: PlayerPhysics = {
      x: 0,
      y: 0.4,
      z: 0,
      vx: 0,
      vy: 0,
      w: 0.95,
      h: 2.0,
      facing: 1,
      grounded: false,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      runCycle: 0,
      squashX: 1,
      squashY: 1,
      spawnX: 0,
      spawnY: 1.5,
    };

    const keys = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpJustPressed: false,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        if (!keys.jumpHeld) keys.jumpJustPressed = true;
        keys.jumpHeld = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') keys.jumpHeld = false;
    };

    const onBlur = () => {
      keys.left = false;
      keys.right = false;
      keys.jumpHeld = false;
      keys.jumpJustPressed = false;
      touchRef.current.left = false;
      touchRef.current.right = false;
      touchRef.current.jumpHeld = false;
      touchRef.current.jumpJustPressed = false;
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // 5. Simulation & Render Loop
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let statusTimer = 0;
    let activePlatformLabel = 'SCHOOL';

    function updatePhysics(dt: number) {
      // Update shatterable platforms
      for (const plat of platforms) {
        if (!plat.shatterable) continue;
        if (plat.broken) {
          plat.respawnTimer = (plat.respawnTimer ?? 0) - dt;
          if ((plat.respawnTimer ?? 0) <= 0) {
            plat.broken = false;
            plat.group.visible = true;
          }
        } else if ((plat.shatterTimer ?? 0) > 0) {
          plat.shatterTimer = (plat.shatterTimer ?? 0) - dt;
          plat.group.position.x = plat.x + Math.sin(performance.now() * 0.06) * 0.08;
          if ((plat.shatterTimer ?? 0) <= 0) {
            plat.broken = true;
            plat.group.visible = false;
            plat.group.position.x = plat.x;
            plat.respawnTimer = 3.2;
          }
        }
      }

      // Horizontal acceleration (keyboard + touch)
      const moveLeft = keys.left || touchRef.current.left;
      const moveRight = keys.right || touchRef.current.right;
      const jumpHeld = keys.jumpHeld || touchRef.current.jumpHeld;
      const jumpJustPressed = keys.jumpJustPressed || touchRef.current.jumpJustPressed;
      touchRef.current.jumpJustPressed = false;

      const dir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      const targetVx = dir * MOVE_SPEED;
      const accel = player.grounded ? 16 : 10;
      player.vx += (targetVx - player.vx) * Math.min(1, dt * accel);
      if (dir !== 0) {
        player.facing = dir > 0 ? 1 : -1;
      }

      // Coyote & jump buffer
      if (player.grounded) {
        player.coyoteTimer = 0.11;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
      }

      if (jumpJustPressed) {
        player.jumpBufferTimer = 0.12;
      } else {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      }
      keys.jumpJustPressed = false;

      if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
        player.vy = JUMP_VELOCITY;
        player.grounded = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.squashX = 0.82;
        player.squashY = 1.22;
      }

      // Variable jump height cut + gravity
      player.vy += GRAVITY * dt;
      if (!jumpHeld && player.vy > 3.5) {
        player.vy += GRAVITY * 0.9 * dt;
      }
      player.vy = Math.max(player.vy, -26);

      // Move X & resolve horizontal AABB platform collisions
      player.x += player.vx * dt;
      for (const plat of platforms) {
        if (plat.broken) continue;
        const pLeft = plat.x - plat.w / 2;
        const pRight = plat.x + plat.w / 2;
        const pTop = plat.y;
        const pBottom = plat.y - plat.h;

        if (
          player.x + player.w / 2 > pLeft &&
          player.x - player.w / 2 < pRight &&
          player.y + 0.15 < pTop &&
          player.y + player.h - 0.1 > pBottom
        ) {
          if (player.vx > 0) {
            player.x = pLeft - player.w / 2;
            player.vx = 0;
          } else if (player.vx < 0) {
            player.x = pRight + player.w / 2;
            player.vx = 0;
          }
        }
      }

      // Move Y & resolve vertical AABB platform collisions
      const prevY = player.y;
      const wasGrounded = player.grounded;
      player.y += player.vy * dt;
      player.grounded = false;

      let highestShadowY = -99;

      for (const plat of platforms) {
        if (plat.broken) continue;
        const pLeft = plat.x - plat.w / 2;
        const pRight = plat.x + plat.w / 2;
        const pTop = plat.y;
        const pBottom = plat.y - plat.h;

        const overlapX = player.x + player.w / 2 > pLeft && player.x - player.w / 2 < pRight;
        if (!overlapX) continue;

        if (pTop <= player.y + 0.2 && pTop > highestShadowY) {
          highestShadowY = pTop;
        }

        if (player.vy <= 0 && prevY >= pTop - 0.25 && player.y <= pTop) {
          player.y = pTop;
          player.vy = 0;
          player.grounded = true;
          activePlatformLabel = plat.label;
          if (!plat.shatterable) {
            player.spawnX = plat.x;
            player.spawnY = plat.y + 0.4;
          } else if ((plat.shatterTimer ?? 0) <= 0) {
            plat.shatterTimer = 0.45;
          }
          if (!wasGrounded) {
            player.squashX = 1.2;
            player.squashY = 0.82;
          }
        } else if (player.vy > 0 && prevY + player.h <= pBottom + 0.2 && player.y + player.h >= pBottom) {
          player.y = pBottom - player.h;
          player.vy = 0;
        }
      }

      // Fall pit respawn
      if (player.y < -10) {
        player.x = player.spawnX;
        player.y = player.spawnY + 1.5;
        player.vx = 0;
        player.vy = 0;
      }

      // Recover squash & stretch and select sprite frame
      player.squashX += (1 - player.squashX) * Math.min(1, dt * 14);
      player.squashY += (1 - player.squashY) * Math.min(1, dt * 14);

      if (!player.grounded) {
        spriteMat.map = spriteFrames.jump;
      } else if (Math.abs(player.vx) > 0.6) {
        player.runCycle += dt * (Math.abs(player.vx) * 1.4);
        spriteMat.map = Math.floor(player.runCycle) % 2 === 0 ? spriteFrames.runA : spriteFrames.runB;
      } else {
        spriteMat.map = spriteFrames.idle;
      }

      // Update 3D transforms
      playerGroup.position.set(player.x, player.y, player.z);
      spriteMesh.scale.set(player.facing * player.squashX, player.squashY, 1);

      if (highestShadowY > -50) {
        shadowMesh.visible = true;
        const heightAbove = Math.max(0, player.y - highestShadowY);
        const s = Math.max(0.35, 1 - heightAbove * 0.12);
        shadowMesh.position.set(player.x, highestShadowY + 0.03, player.z);
        shadowMesh.scale.set(s, s, 1);
      } else {
        shadowMesh.visible = false;
      }

      // Smooth damped 3D follow camera
      _camTarget.set(player.x + player.facing * 1.4, player.y + 3.4, 15.5);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTarget.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTarget.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTarget.z, 5.5, dt);

      _lookTarget.set(player.x + player.facing * 0.8, player.y + 1.4, 0);
      camera.lookAt(_lookTarget);
    }

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      updatePhysics(dt);
      renderer.render(scene, camera);

      statusTimer += dt;
      if (statusTimer >= 0.15) {
        statusTimer = 0;
        setStatus((prev) =>
          prev.platformLabel === activePlatformLabel ? prev : { platformLabel: activePlatformLabel }
        );
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);

      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    } catch {
      setWebglError(true);
      return;
    }
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full bg-[#d8d8d8] flex items-center justify-center p-6">
        <div className="ink-panel rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
          <h2 className="font-display text-xl font-extrabold text-[#141414]">
            3D Mode Unavailable
          </h2>
          <p className="text-xs text-[#525252]">
            WebGL hardware graphics could not be initialized on this browser. You can continue playing the main 2D game normally.
          </p>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="ink-button w-full bg-[#00e5ff] text-[#141414] font-bold py-2.5 px-4 rounded-xl text-sm"
            >
              Back to Menu
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#dcdcdc]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Minimal, non-occluding HUD overlay (no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] px-[max(0.75rem,env(safe-area-inset-left))] sm:p-4">
        <div className="bg-[#fafafa] border-2 border-[#141414] rounded-xl px-3 py-2 shadow-[3px_3px_0_#141414]">
          <div className="text-xs font-extrabold text-[#141414]">
            3D Stage Explorer
          </div>
          <div className="text-[11px] font-mono-tabular text-[#525252] mt-0.5">
            Milestone: {status.platformLabel}
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTouch((v) => !v)}
            aria-label="Toggle Touch Controls"
            title="Toggle Touch Controls"
            className={`ink-button w-9 h-9 rounded-xl flex items-center justify-center ${
              showTouch ? 'bg-[#00e5ff] text-[#141414]' : 'bg-[#fafafa] text-[#141414]'
            }`}
          >
            <Gamepad2 className="w-4 h-4" />
          </button>
          {onExit && (
            <button
              type="button"
              onClick={onExit}
              className="ink-button bg-[#fafafa] text-[#141414] px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap"
            >
              Back to Menu
            </button>
          )}
        </div>
      </div>

      {showTouch ? (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="pointer-events-auto absolute inset-x-0 bottom-0 flex items-end justify-between pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] touch-none select-none"
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Move Left"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                touchRef.current.left = true;
              }}
              onPointerUp={() => {
                touchRef.current.left = false;
              }}
              onPointerCancel={() => {
                touchRef.current.left = false;
              }}
              onLostPointerCapture={() => {
                touchRef.current.left = false;
              }}
              className="ink-button w-14 h-14 rounded-2xl bg-[#fafafa]/95 flex items-center justify-center touch-none"
            >
              <ArrowLeft className="w-6 h-6 text-[#141414]" />
            </button>
            <button
              type="button"
              aria-label="Move Right"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture?.(e.pointerId);
                touchRef.current.right = true;
              }}
              onPointerUp={() => {
                touchRef.current.right = false;
              }}
              onPointerCancel={() => {
                touchRef.current.right = false;
              }}
              onLostPointerCapture={() => {
                touchRef.current.right = false;
              }}
              className="ink-button w-14 h-14 rounded-2xl bg-[#fafafa]/95 flex items-center justify-center touch-none"
            >
              <ArrowRight className="w-6 h-6 text-[#141414]" />
            </button>
          </div>
          <button
            type="button"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              if (!touchRef.current.jumpHeld) {
                touchRef.current.jumpJustPressed = true;
              }
              touchRef.current.jumpHeld = true;
            }}
            onPointerUp={() => {
              touchRef.current.jumpHeld = false;
            }}
            onPointerCancel={() => {
              touchRef.current.jumpHeld = false;
            }}
            onLostPointerCapture={() => {
              touchRef.current.jumpHeld = false;
            }}
            className="ink-button w-16 h-16 rounded-2xl bg-[#00e5ff] flex items-center justify-center touch-none"
          >
            <ArrowUp className="w-7 h-7 text-[#141414]" />
          </button>
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 bg-[#fafafa] border-2 border-[#141414] rounded-lg px-3.5 py-1.5 shadow-[2px_2px_0_#141414] text-xs font-semibold text-[#141414] whitespace-nowrap">
          A/D or Left/Right Move · Space/W/Up Jump
        </div>
      )}
    </div>
  );
}

export default GameCanvas;

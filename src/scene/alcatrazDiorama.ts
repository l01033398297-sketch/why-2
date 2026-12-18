import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AssetSlotId,
  BackgroundAssetId,
  SpriteCharacterId,
} from '../types/studio';
import {
  BACKGROUND_ASSET_IDS,
  SPOON_STRIKE_TIMES,
  SPRITE_ASSET_IDS,
  easeOutBack,
  evaluateBayRouteMapState,
  evaluateCameraRig,
  evaluateFinaleState,
  evaluateGuardPatrolState,
  evaluatePipeClimbState,
  evaluateRooftopState,
  evaluateSpoonFrame,
  evaluateSpoonStrikeImpulse,
  getSceneAtTime,
} from '../core/timeline';
import {
  createComicBubbleTexture,
  createSoftGlowTexture,
  createVolumetricBeamTexture,
} from './proceduralMaterials';

interface DustSeed {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
}

interface SplashSeed {
  side: -1 | 1;
  vx: number;
  vy: number;
  vz: number;
  phaseOffset: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

/**
 * Multi-Layer 2.5D Paper-Theater Diorama Engine (34.0s, 1080x1920 vertical Shorts).
 * Zero primitive 3D architecture or procedural characters — 100% of backgrounds and characters
 * come strictly from our 15 hand-drawn Don't Starve illustrated assets placed on crisp 2.5D
 * parallax planes (Z = -2.8 background layer, Z = -0.35..+0.55 foreground character layers),
 * enhanced only by camera choreography, soft additive volumetric light beams, and delicate
 * dust/steam/splash particles.
 */
export class AlcatrazDioramaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;

  // Balanced soft lighting for paper-theater sprite planes (envMapIntensity = 0.2)
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private warmFillLight: THREE.PointLight;

  // 5 Full-Bleed Illustrated Background Planes (Z = -2.8 / -2.6)
  private bgPlanes: Record<BackgroundAssetId, THREE.Mesh>;
  private bgMaterials: Record<BackgroundAssetId, THREE.MeshBasicMaterial>;
  private bgTextures: Partial<Record<BackgroundAssetId, THREE.CanvasTexture>> = {};
  private bgAspects: Record<BackgroundAssetId, number> = {
    bg_cell: 9 / 16,
    bg_pipes: 9 / 16,
    bg_rooftop: 9 / 16,
    bg_bay: 9 / 16,
    map_bay: 9 / 16,
  };

  // 10 Cutout Illustrated Character / Action Sprite Planes (Z = -0.35..+0.55)
  private spritePlanes: Record<SpriteCharacterId, THREE.Mesh>;
  private spriteMaterials: Record<SpriteCharacterId, THREE.MeshStandardMaterial>;
  private spriteTextures: Partial<Record<SpriteCharacterId, THREE.CanvasTexture>> = {};
  private spriteAspects: Record<SpriteCharacterId, number> = {
    '0': 0.72,
    '1': 9 / 16,
    '1b_spoon': 9 / 16,
    '2': 9 / 16,
    '3': 9 / 16,
    '4': 9 / 16,
    '4b_raft': 9 / 16,
    '5': 9 / 16,
    guard: 9 / 16,
    climber: 9 / 16,
  };

  // Subtle additive volumetric light beams & comic bubbles
  private guardFlashlightBeam: THREE.Mesh;
  private questionBubbleSprite: THREE.Sprite;
  private checkBubbleSprite: THREE.Sprite;
  private lanternHaloSprite: THREE.Sprite;
  private spotlightHaloSprite: THREE.Sprite;
  private rooftopBeamMesh: THREE.Mesh;
  private lighthouseBeamMesh: THREE.Mesh;
  private seaMistSprites: THREE.Sprite[] = [];
  private steamPuffSprites: THREE.Sprite[] = [];

  // Delicate 3D particle systems (Beat 1 mortar dust, indoor dust motes, Beat 7A bay splashes)
  private chipDustPoints: THREE.Points;
  private chipDustBase: Float32Array;
  private ambientDustPoints: THREE.Points;
  private ambientDustSeeds: DustSeed[] = [];
  private waterSplashPoints: THREE.Points;
  private waterSplashSeeds: SplashSeed[] = [];

  // Pre-allocated colors (zero per-frame GC allocation)
  private readonly _tintTemp = new THREE.Color();
  private readonly tintIndoorWarm = new THREE.Color(0xf0e3d0);
  private readonly tintOutdoorMoon = new THREE.Color(0xb8cfe0);
  private readonly tintGuardShadow = new THREE.Color(0x6b7c92);
  private readonly tintGuardBeamLit = new THREE.Color(0xf8edd8);
  private readonly tintBgNormal = new THREE.Color(0xffffff);
  private readonly tintBgDecoyFocus = new THREE.Color(0x8892a0);
  private readonly tintBgVentDepth = new THREE.Color(0x7c8696);
  private readonly tintBgFinaleDim = new THREE.Color(0x6c7788);
  private readonly tintFinaleHero = new THREE.Color(0xe6eef6);

  // Render pacing & export state
  private currentTime = 0;
  private exportMode = false;
  private savedViewport = { width: 360, height: 640 };
  private renderBusy = false;
  private renderDirty = false;
  private pendingTimer = 0;
  private pendingRaf = 0;

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(180, container.clientWidth || 360);
    const height = Math.max(320, container.clientHeight || 640);
    this.savedViewport = { width, height };

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = false;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'diorama-webgl-canvas');
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0f16);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 60);
    this.camera.position.set(0, 0.04, 6.45);

    // Subtle paper-theater lighting rig tuned so illustrated sprites keep rich ink & natural tone
    this.hemiLight = new THREE.HemisphereLight(0xeef4ff, 0x7b6a58, 1.35);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6e8, 1.35);
    this.keyLight.position.set(-1.8, 3.4, 6.8);
    this.scene.add(this.keyLight);

    this.warmFillLight = new THREE.PointLight(0xffb45c, 0, 14, 1.4);
    this.warmFillLight.position.set(-1.2, 1.2, 2.2);
    this.scene.add(this.warmFillLight);

    // --- 5 FULL-BLEED 9:16 BACKGROUND PLANES (Z = -2.8) ---
    this.bgPlanes = {} as Record<BackgroundAssetId, THREE.Mesh>;
    this.bgMaterials = {} as Record<BackgroundAssetId, THREE.MeshBasicMaterial>;

    for (const bgId of BACKGROUND_ASSET_IDS) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: false,
        depthWrite: true,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.position.set(0, 0, -2.8);
      mesh.visible = bgId === 'bg_cell';
      mesh.renderOrder = 0;
      this.bgMaterials[bgId] = mat;
      this.bgPlanes[bgId] = mesh;
      this.scene.add(mesh);
    }

    // --- 10 CUTOUT CHARACTER / ACTION SPRITE PLANES (Z = -0.35..+0.55) ---
    this.spritePlanes = {} as Record<SpriteCharacterId, THREE.Mesh>;
    this.spriteMaterials = {} as Record<SpriteCharacterId, THREE.MeshStandardMaterial>;

    for (const spId of SPRITE_ASSET_IDS) {
      const mat = new THREE.MeshStandardMaterial({
        color: this.tintIndoorWarm.clone(),
        transparent: true,
        alphaTest: 0.05,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.2,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.visible = spId === '1b_spoon';
      mesh.renderOrder = 5;
      this.spriteMaterials[spId] = mat;
      this.spritePlanes[spId] = mesh;
      this.scene.add(mesh);
    }

    // --- SUBTLE ADDITIVE VOLUMETRIC BEAMS & HALOS ---
    const beamTex = createVolumetricBeamTexture();

    // Guard's flashlight cone (Beat 2) — anchored at tip (y=0) extending downward along -Y before rotation
    const guardBeamGeo = new THREE.PlaneGeometry(1.75, 2.65);
    guardBeamGeo.translate(0, -1.325, 0);
    this.guardFlashlightBeam = new THREE.Mesh(
      guardBeamGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xfff1c9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.guardFlashlightBeam.visible = false;
    this.guardFlashlightBeam.renderOrder = 8;
    this.scene.add(this.guardFlashlightBeam);

    // Beat 2 hand-inked '?' and '✓' comic bubbles
    this.questionBubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createComicBubbleTexture('question'),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.questionBubbleSprite.visible = false;
    this.questionBubbleSprite.renderOrder = 12;
    this.scene.add(this.questionBubbleSprite);

    this.checkBubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createComicBubbleTexture('check'),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.checkBubbleSprite.visible = false;
    this.checkBubbleSprite.renderOrder = 12;
    this.scene.add(this.checkBubbleSprite);

    // Warm glowing lantern halo (Beats 1, 2, 3)
    const warmGlowTex = createSoftGlowTexture(
      'rgba(255, 224, 145, 0.92)',
      'rgba(255, 168, 72, 0.34)',
    );
    this.lanternHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: warmGlowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.lanternHaloSprite.renderOrder = 7;
    this.scene.add(this.lanternHaloSprite);

    // Dramatic spotlight halo behind 0.png (Beat 8 finale)
    const coolSpotTex = createSoftGlowTexture(
      'rgba(220, 236, 255, 0.72)',
      'rgba(130, 170, 215, 0.22)',
    );
    this.spotlightHaloSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: coolSpotTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.spotlightHaloSprite.renderOrder = 3;
    this.scene.add(this.spotlightHaloSprite);

    // Rooftop watchtower moonlight beam overlay (Beat 6)
    const roofBeamGeo = new THREE.PlaneGeometry(2.6, 5.2);
    roofBeamGeo.translate(0, -2.6, 0);
    this.rooftopBeamMesh = new THREE.Mesh(
      roofBeamGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xd9ecff,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.rooftopBeamMesh.visible = false;
    this.rooftopBeamMesh.renderOrder = 2;
    this.scene.add(this.rooftopBeamMesh);

    // Alcatraz lighthouse searchlight sweep aligned to lighthouse top in bg_bay.png (Beats 7A & 8)
    const lhBeamGeo = new THREE.PlaneGeometry(2.8, 6.2);
    lhBeamGeo.translate(0, -3.1, 0);
    this.lighthouseBeamMesh = new THREE.Mesh(
      lhBeamGeo,
      new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xe6f4ff,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    );
    this.lighthouseBeamMesh.visible = false;
    this.lighthouseBeamMesh.renderOrder = 2;
    this.scene.add(this.lighthouseBeamMesh);

    // Drifting translucent sea mist wisps (Beats 7A & 8)
    const mistTex = createSoftGlowTexture(
      'rgba(198, 224, 240, 0.38)',
      'rgba(145, 185, 210, 0.14)',
    );
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistTex,
          transparent: true,
          opacity: 0.36,
          depthWrite: false,
        }),
      );
      sp.visible = false;
      sp.renderOrder = 3;
      this.seaMistSprites.push(sp);
      this.scene.add(sp);
    }

    // Soft rising white steam puffs (Beat 5 pipe climb)
    const steamTex = createSoftGlowTexture(
      'rgba(245, 250, 255, 0.78)',
      'rgba(205, 224, 242, 0.24)',
    );
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: steamTex,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        }),
      );
      sp.visible = false;
      sp.renderOrder = 4;
      this.steamPuffSprites.push(sp);
      this.scene.add(sp);
    }

    // Deterministic RNG for delicate 3D particles
    let seed = 6211;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Beat 1: Subtle 3D mortar dust puffs bursting from the right wall edge
    const chipDustCount = 96;
    const chipDustPos = new Float32Array(chipDustCount * 3);
    this.chipDustBase = new Float32Array(chipDustCount * 4);
    for (let i = 0; i < chipDustCount; i++) {
      this.chipDustBase[i * 4 + 0] = -0.45 - rand() * 1.95; // burst leftward off right wall
      this.chipDustBase[i * 4 + 1] = -0.35 + rand() * 1.45;
      this.chipDustBase[i * 4 + 2] = 0.25 + rand() * 1.25;
      this.chipDustBase[i * 4 + 3] = i % SPOON_STRIKE_TIMES.length;
    }
    const chipDustGeo = new THREE.BufferGeometry();
    chipDustGeo.setAttribute('position', new THREE.BufferAttribute(chipDustPos, 3));
    const dustTex = createSoftGlowTexture(
      'rgba(236, 224, 202, 0.85)',
      'rgba(190, 178, 158, 0.24)',
    );
    this.chipDustPoints = new THREE.Points(
      chipDustGeo,
      new THREE.PointsMaterial({
        map: dustTex,
        size: 0.2,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.chipDustPoints.renderOrder = 9;
    this.scene.add(this.chipDustPoints);

    // Floating warm indoor dust motes (Beats 2, 3, 4)
    const moteCount = 72;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const s: DustSeed = {
        x: (rand() - 0.5) * 3.6,
        y: (rand() - 0.5) * 5.2,
        z: -1.1 + rand() * 2.1,
        speedY: 0.12 + rand() * 0.2,
        driftPhase: rand() * Math.PI * 2,
        driftAmp: 0.06 + rand() * 0.16,
      };
      this.ambientDustSeeds.push(s);
      motePos[i * 3 + 0] = s.x;
      motePos[i * 3 + 1] = s.y;
      motePos[i * 3 + 2] = s.z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.ambientDustPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        map: warmGlowTex,
        color: 0xffdea8,
        size: 0.1,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.ambientDustPoints.renderOrder = 8;
    this.scene.add(this.ambientDustPoints);

    // Beat 7A: Delicate sea-spray droplets splashing around the raft oars
    const splashCount = 56;
    const splashPos = new Float32Array(splashCount * 3);
    for (let i = 0; i < splashCount; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      this.waterSplashSeeds.push({
        side,
        vx: side * (0.35 + rand() * 0.9),
        vy: 0.65 + rand() * 1.15,
        vz: 0.15 + rand() * 0.65,
        phaseOffset: rand(),
      });
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashTex = createSoftGlowTexture(
      'rgba(244, 252, 255, 0.94)',
      'rgba(182, 224, 244, 0.36)',
    );
    this.waterSplashPoints = new THREE.Points(
      splashGeo,
      new THREE.PointsMaterial({
        map: splashTex,
        color: 0xf0f9ff,
        size: 0.16,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.waterSplashPoints.visible = false;
    this.waterSplashPoints.renderOrder = 9;
    this.scene.add(this.waterSplashPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyTimelineState(0);
    this.requestRender();
  }

  public prewarmShaders(): void {
    if (this.disposed) return;
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public setAssetCanvas(slotId: AssetSlotId, canvas: HTMLCanvasElement): void {
    if (this.disposed) return;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;

    const aspect = canvas.height > 0 ? canvas.width / canvas.height : 9 / 16;

    if (this.isBackgroundId(slotId)) {
      const prev = this.bgTextures[slotId];
      if (prev) prev.dispose();
      this.bgTextures[slotId] = tex;
      this.bgAspects[slotId] = aspect;
      const mat = this.bgMaterials[slotId];
      mat.map = tex;
      mat.needsUpdate = true;
    } else {
      const prev = this.spriteTextures[slotId];
      if (prev) prev.dispose();
      this.spriteTextures[slotId] = tex;
      this.spriteAspects[slotId] = aspect;
      const mat = this.spriteMaterials[slotId];
      mat.map = tex;
      mat.needsUpdate = true;
    }

    this.applyTimelineState(this.currentTime);
    this.requestRender();
  }

  private isBackgroundId(id: AssetSlotId): id is BackgroundAssetId {
    return (BACKGROUND_ASSET_IDS as string[]).includes(id);
  }

  /**
   * Scales a background plane at Z to cover the 9:16 frustum edge-to-edge times `cropFactor`.
   * Using >= 1.06x center-crops the outer 3% border (cleanly removing any corner sparkle).
   */
  private applyBackgroundScale(
    id: BackgroundAssetId,
    planeZ: number,
    cropFactor: number,
  ): void {
    const camZ = 6.45;
    const dist = Math.max(1, camZ - planeZ);
    const visH = 2 * dist * Math.tan(THREE.MathUtils.degToRad(42 / 2));
    const visW = visH * (9 / 16);
    const aspect = this.bgAspects[id] || 9 / 16;

    let h = visH * cropFactor;
    let w = h * aspect;
    if (w < visW * cropFactor) {
      w = visW * cropFactor;
      h = w / aspect;
    }
    this.bgPlanes[id].scale.set(w, h, 1);
  }

  private applySpriteScale(
    slot: SpriteCharacterId,
    baseHeight: number,
    sx = 1,
    sy = 1,
  ): void {
    const aspect = this.spriteAspects[slot] || 9 / 16;
    this.spritePlanes[slot].scale.set(baseHeight * aspect * sx, baseHeight * sy, 1);
  }

  public resize(width: number, height: number): void {
    if (this.disposed || this.exportMode) return;
    const w = Math.max(120, Math.round(width));
    const h = Math.max(200, Math.round(height));
    this.savedViewport = { width: w, height: h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.requestRender();
  }

  public setPlaying(playing: boolean): void {
    if (playing) {
      this.requestRender();
    }
  }

  public setTime(seconds: number): void {
    this.currentTime = seconds;
    this.applyTimelineState(seconds);
    if (!this.exportMode) {
      this.requestRender();
    }
  }

  public beginExportMode(width: number, height: number): void {
    this.exportMode = true;
    this.clearScheduledFrames();
    this.renderer.setPixelRatio(1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.prewarmShaders();
  }

  public renderAtTime(seconds: number): HTMLCanvasElement {
    this.currentTime = seconds;
    this.applyTimelineState(seconds);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  public endExportMode(): void {
    this.exportMode = false;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    const { width, height } = this.savedViewport;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.applyTimelineState(this.currentTime);
    this.requestRender();
  }

  private clearScheduledFrames(): void {
    if (this.pendingRaf) {
      cancelAnimationFrame(this.pendingRaf);
      this.pendingRaf = 0;
    }
    if (this.pendingTimer) {
      window.clearTimeout(this.pendingTimer);
      this.pendingTimer = 0;
    }
    this.renderBusy = false;
  }

  private afterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.pendingTimer = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.pendingTimer = window.setTimeout(cb, 70);
        }
      };
      this.pendingTimer = window.setTimeout(poll, 5);
    } else {
      this.pendingTimer = window.setTimeout(cb, 70);
    }
  }

  public requestRender(): void {
    if (this.disposed || this.exportMode) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;
    this.pendingRaf = requestAnimationFrame(() => {
      this.pendingRaf = 0;
      if (this.disposed || this.exportMode) {
        this.renderBusy = false;
        return;
      }
      this.renderDirty = false;
      this.renderer.render(this.scene, this.camera);

      const done = () => {
        this.renderBusy = false;
        if (this.renderDirty && !this.disposed && !this.exportMode) {
          this.requestRender();
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  /**
   * Deterministically updates all 8 multi-layer 2.5D paper-theater beats for timestamp `t` (0.0s..34.0s).
   */
  private applyTimelineState(t: number): void {
    const { scene: beat, localTime, progress } = getSceneAtTime(t);
    const camPose = evaluateCameraRig(t);

    // 1. Update Camera Pose
    this.camera.position.set(camPose.posX, camPose.posY, camPose.posZ);
    this.camera.lookAt(camPose.lookX, camPose.lookY, camPose.lookZ);
    this.camera.rotateZ(camPose.rollZ);
    if (Math.abs(this.camera.fov - camPose.fov) > 0.05) {
      this.camera.fov = camPose.fov;
      this.camera.updateProjectionMatrix();
    }

    // 2. Reset all background & foreground planes and FX layers
    for (const bgId of BACKGROUND_ASSET_IDS) {
      this.bgPlanes[bgId].visible = false;
      this.bgPlanes[bgId].position.set(0, 0, -2.8);
      this.bgMaterials[bgId].color.copy(this.tintBgNormal);
    }
    for (const spId of SPRITE_ASSET_IDS) {
      this.spritePlanes[spId].visible = false;
      this.spritePlanes[spId].position.set(0, 0, 0);
      this.spritePlanes[spId].rotation.set(0, 0, 0);
      this.spriteMaterials[spId].opacity = 1;
      this.spriteMaterials[spId].color.copy(this.tintIndoorWarm);
    }

    this.guardFlashlightBeam.visible = false;
    this.questionBubbleSprite.visible = false;
    this.checkBubbleSprite.visible = false;
    this.lanternHaloSprite.visible = false;
    this.spotlightHaloSprite.visible = false;
    this.rooftopBeamMesh.visible = false;
    this.lighthouseBeamMesh.visible = false;
    this.seaMistSprites.forEach((sp) => (sp.visible = false));
    this.steamPuffSprites.forEach((sp) => (sp.visible = false));
    this.chipDustPoints.visible = false;
    this.ambientDustPoints.visible = false;
    this.waterSplashPoints.visible = false;
    this.warmFillLight.intensity = 0;

    // 3. Per-Beat Multi-Layer 2.5D Paper-Theater Choreography
    switch (beat.id) {
      case 'hook-excavation': {
        // Background (Z = -2.8): bg_cell.png with slow creeping zoom + subtle warm lantern pulse
        const bg = this.bgPlanes.bg_cell;
        bg.visible = true;
        bg.position.set(0, 0, -2.8);
        this.applyBackgroundScale('bg_cell', -2.8, 1.12 + progress * 0.08);
        const lanternPulse = 0.94 + Math.sin(t * 7.5) * 0.06;
        this.bgMaterials.bg_cell.color.setRGB(
          1.0 * lanternPulse,
          0.98 * lanternPulse,
          0.95 * lanternPulse,
        );

        // Warm lantern pulse aligned to the illustrated lantern on upper-left of bg_cell.png
        this.lanternHaloSprite.visible = true;
        this.lanternHaloSprite.position.set(-1.18, 1.05, -2.62);
        this.lanternHaloSprite.scale.setScalar(2.4 + Math.sin(t * 9.2) * 0.18);
        (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity =
          0.34 + Math.sin(t * 11.4) * 0.07;

        // Foreground (Z = +0.25): TRUE 2-FRAME ANIMATION alternating 1b_spoon.png <-> 1.png
        // CRITICAL ALIGNMENT: Both have the illustrated stone wall along their RIGHT edge.
        // Positioned flush against / slightly past the right edge of the 9:16 viewport!
        const activeFrame = evaluateSpoonFrame(t);
        const strike = evaluateSpoonStrikeImpulse(t);
        const sp = this.spritePlanes[activeFrame];
        sp.visible = true;
        this.spriteMaterials[activeFrame].color.copy(this.tintIndoorWarm);
        const recoilScaleX = 1 + strike * 0.03;
        const recoilScaleY = 1 - strike * 0.025;
        this.applySpriteScale(activeFrame, 4.92, recoilScaleX, recoilScaleY);
        sp.position.set(0.17 + strike * 0.04, -0.08 - strike * 0.03, 0.25);
        sp.rotation.z = activeFrame === '1' ? -strike * 0.028 : 0.012;

        // Warm indoor lighting
        this.hemiLight.intensity = 1.35;
        this.keyLight.color.setHex(0xfff1dc);
        this.keyLight.intensity = 1.38 + strike * 0.22;
        this.warmFillLight.position.set(-1.1, 1.0, 1.8);
        this.warmFillLight.intensity = 1.8;

        // Subtle 3D mortar dust puffs bursting from the right wall edge
        this.chipDustPoints.visible = true;
        this.updateSpoonDust(t);
        break;
      }

      case 'guard-patrol': {
        const patrol = evaluateGuardPatrolState(t);

        // Background (Z = -2.8): bg_cell.png slightly dimmed for nighttime patrol mood
        const bg = this.bgPlanes.bg_cell;
        bg.visible = true;
        bg.position.set(0, 0, -2.8);
        this.applyBackgroundScale('bg_cell', -2.8, 1.16);
        this.bgMaterials.bg_cell.color.setHex(0xc8d2df);

        // Midground (Z = -0.35, right-of-center): 2.png decoy dummy head on bed
        // Dimmed in night shadow until guard's flashlight beam lands on it!
        const bed = this.spritePlanes['2'];
        bed.visible = true;
        this.applySpriteScale('2', 3.36, 1, 1);
        bed.position.set(0.62, -0.44, -0.35);
        this._tintTemp
          .copy(this.tintGuardShadow)
          .lerp(this.tintGuardBeamLit, patrol.bedSpotLit);
        this.spriteMaterials['2'].color.copy(this._tintTemp);

        // Warm subtle lantern glow on the bedside lantern of 2.png
        this.lanternHaloSprite.visible = true;
        this.lanternHaloSprite.position.set(1.32, -0.58, -0.25);
        this.lanternHaloSprite.scale.setScalar(1.35);
        (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity =
          0.32 + Math.sin(t * 14) * 0.05;

        // Foreground (Z = +0.55): Real illustrated guard.png with lively bouncy walk bob + tilt
        const guard = this.spritePlanes.guard;
        guard.visible = true;
        this.applySpriteScale('guard', 3.4, 1, 1);
        const guardY = -0.42 + patrol.bobY;
        guard.position.set(patrol.guardX, guardY, 0.55);
        guard.rotation.z = patrol.tiltZ;
        this.spriteMaterials.guard.color.copy(this.tintIndoorWarm);

        // Soft additive volumetric flashlight cone originating right from guard.png's flashlight tip
        if (patrol.flashlightIntensity > 0.03) {
          const tipX = patrol.guardX + 0.7;
          const tipY = guardY + 0.02;
          const dx = patrol.flashlightAimX - tipX;
          const dy = patrol.flashlightAimY - tipY;
          const angle = Math.atan2(dy, dx) + Math.PI / 2;

          this.guardFlashlightBeam.visible = true;
          this.guardFlashlightBeam.position.set(tipX, tipY, 0.42);
          this.guardFlashlightBeam.rotation.set(0, 0, angle);
          (this.guardFlashlightBeam.material as THREE.MeshBasicMaterial).opacity =
            0.34 * patrol.flashlightIntensity;
        }

        // Crisp hand-inked '?' then cheerful green '✓' comic bubbles above guard's head
        if (patrol.questionBubble > 0.02) {
          this.questionBubbleSprite.visible = true;
          this.questionBubbleSprite.position.set(
            patrol.guardX + 0.06,
            guardY + 1.56,
            0.72,
          );
          this.questionBubbleSprite.scale.setScalar(0.76 * patrol.questionBubble);
        }
        if (patrol.checkBubble > 0.02) {
          this.checkBubbleSprite.visible = true;
          this.checkBubbleSprite.position.set(
            patrol.guardX + 0.06,
            guardY + 1.56,
            0.72,
          );
          this.checkBubbleSprite.scale.setScalar(0.8 * patrol.checkBubble);
        }

        this.hemiLight.intensity = 1.2;
        this.keyLight.color.setHex(0xdbe8f8);
        this.keyLight.intensity = 1.25;
        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.42);
        break;
      }

      case 'decoy-callouts': {
        // Background (Z = -2.8): bg_cell.png softly darkened (0x8892a0) for clear foreground focus
        const bg = this.bgPlanes.bg_cell;
        bg.visible = true;
        bg.position.set(0, 0, -2.8);
        this.applyBackgroundScale('bg_cell', -2.8, 1.18 + progress * 0.08);
        this.bgMaterials.bg_cell.color.copy(this.tintBgDecoyFocus);

        // Foreground (Z = +0.2): Snappy spring-zoom into 2.png
        const springPop = easeOutBack(Math.min(1, localTime / 0.46));
        const bed = this.spritePlanes['2'];
        bed.visible = true;
        this.applySpriteScale(
          '2',
          4.15 * (0.9 + 0.1 * Math.min(1.06, springPop)),
          1,
          1,
        );
        bed.position.set(0.0, -0.26, 0.2);
        this.spriteMaterials['2'].color.copy(this.tintIndoorWarm);

        // Warm flickering amber lantern halo on right side of 2.png
        const flicker =
          0.95 + Math.sin(t * 14.3) * 0.09 + Math.cos(t * 27.1) * 0.05;
        this.lanternHaloSprite.visible = true;
        this.lanternHaloSprite.position.set(0.92, -0.45, 0.28);
        this.lanternHaloSprite.scale.setScalar(2.15 * flicker);
        (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity =
          0.52 * flicker;

        this.hemiLight.intensity = 1.3;
        this.keyLight.color.setHex(0xffefd6);
        this.keyLight.intensity = 1.38;
        this.warmFillLight.position.set(0.95, -0.4, 1.6);
        this.warmFillLight.intensity = 2.6 * flicker;

        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.7);
        break;
      }

      case 'vent-crawl': {
        // Background (Z = -2.8): bg_cell.png zoomed & slightly darkened for tunnel depth
        const bg = this.bgPlanes.bg_cell;
        bg.visible = true;
        bg.position.set(-0.18 + progress * 0.36, 0.08, -2.8);
        this.applyBackgroundScale('bg_cell', -2.8, 1.28 + progress * 0.08);
        this.bgMaterials.bg_cell.color.copy(this.tintBgVentDepth);

        // Foreground (Z = +0.3): 3.png winking hero with energetic cartoon squash-and-stretch wiggle
        const crawler = this.spritePlanes['3'];
        crawler.visible = true;
        this.spriteMaterials['3'].color.copy(this.tintIndoorWarm);
        const wiggle = Math.sin(localTime * 7.4);
        this.applySpriteScale(
          '3',
          4.75,
          1 + wiggle * 0.048,
          1 - wiggle * 0.042,
        );
        crawler.position.set(0.14, -0.06 + Math.abs(wiggle) * 0.1, 0.3);
        crawler.rotation.z = wiggle * 0.04;
        crawler.rotation.y = -0.05 + progress * 0.1;

        this.hemiLight.intensity = 1.32;
        this.keyLight.color.setHex(0xfcecd8);
        this.keyLight.intensity = 1.4;
        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.65);
        break;
      }

      case 'pipe-climb': {
        const climb = evaluatePipeClimbState(t);

        // Background (Z = -2.6): bg_pipes.png scaled up 1.45x and smoothly panning downward
        // so the viewer races UP 3 full stories toward the moonlit roof hatch at top!
        const bg = this.bgPlanes.bg_pipes;
        bg.visible = true;
        bg.position.set(0, climb.bgPanY, -2.6);
        this.applyBackgroundScale('bg_pipes', -2.6, 1.45);
        this.bgMaterials.bg_pipes.color.copy(this.tintBgNormal);

        // Foreground (Z = +0.35): Real illustrated climber.png gripping vertical iron pipe
        const climber = this.spritePlanes.climber;
        climber.visible = true;
        this.spriteMaterials.climber.color.copy(this.tintIndoorWarm);
        const squash = 1 + Math.sin(localTime * 17.2) * 0.032;
        // Tall scale ensures the vertical pipe spans edge-to-edge cleanly top-to-bottom
        this.applySpriteScale('climber', 5.25, squash, 1 / squash);
        climber.position.set(
          -0.2 + Math.sin(localTime * 8.6) * 0.07,
          -0.12 + climb.hopOffset,
          0.35,
        );
        climber.rotation.z = climb.wiggleZ;

        // Soft rising white steam puffs inside the shaft
        this.steamPuffSprites.forEach((sp, i) => {
          sp.visible = true;
          const phase = (localTime * 0.95 + i * 0.17) % 1;
          const sideX = i % 2 === 0 ? -0.95 : 0.92;
          sp.position.set(
            sideX + (i % 2 === 0 ? 1 : -1) * phase * 0.45,
            -1.4 + (i % 3) * 1.15 + phase * 1.45,
            -0.8,
          );
          const sc = 0.55 + phase * 1.1;
          sp.scale.set(sc, sc, 1);
          (sp.material as THREE.SpriteMaterial).opacity =
            Math.sin(phase * Math.PI) * 0.48;
        });

        this.hemiLight.intensity = 1.32;
        this.keyLight.color.setHex(0xfcecd4);
        this.keyLight.intensity = 1.36;
        break;
      }

      case 'rooftop-raincoats': {
        const roof = evaluateRooftopState(t);

        // Background (Z = -2.8): bg_rooftop.png
        const bg = this.bgPlanes.bg_rooftop;
        bg.visible = true;
        bg.position.set(0, roof.whipDown * 0.9, -2.8);
        this.applyBackgroundScale('bg_rooftop', -2.8, 1.14 + progress * 0.06);
        this.bgMaterials.bg_rooftop.color.copy(this.tintBgNormal);

        // Subtle animated additive moonlight beam echoing the illustrated watchtower searchlight
        this.rooftopBeamMesh.visible = true;
        this.rooftopBeamMesh.position.set(-1.12, 1.48, -2.6);
        this.rooftopBeamMesh.rotation.set(
          0,
          0,
          0.92 + Math.sin(localTime * 1.9) * 0.28,
        );
        (this.rooftopBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.28;

        // Foreground (Z = +0.25): 5.png spyglass lookout with spring overshoot + scanning bob
        const lookout = this.spritePlanes['5'];
        lookout.visible = true;
        this.spriteMaterials['5'].color.copy(this.tintOutdoorMoon);
        const pop = easeOutBack(Math.min(1, localTime / 0.36));
        const bob = Math.sin(localTime * 5.6) * 0.065;
        this.applySpriteScale(
          '5',
          4.2 * pop,
          1 + bob * 0.24,
          1 - bob * 0.2,
        );
        lookout.position.set(
          0.08 + roof.whipDown * 0.35,
          -0.25 + bob - roof.whipDown * 2.2,
          0.25,
        );
        lookout.rotation.z = Math.sin(localTime * 3.0) * 0.04;

        this.hemiLight.intensity = 1.28;
        this.keyLight.color.setHex(0xd4e6fa);
        this.keyLight.intensity = 1.42;
        break;
      }

      case 'bay-route-map': {
        const bay = evaluateBayRouteMapState(t);

        if (bay.phase === 'raft-rowing') {
          // SUB-BEAT 7A (25.5s - 28.0s): Live 2-Frame Rowing Action over bg_bay.png
          const bg = this.bgPlanes.bg_bay;
          bg.visible = true;
          bg.position.set(0, 0, -2.8);
          this.applyBackgroundScale('bg_bay', -2.8, 1.12 + (localTime / 2.5) * 0.06);
          this.bgMaterials.bg_bay.color.copy(this.tintBgNormal);

          // Subtle animated searchlight sweep aligned to the lighthouse top in bg_bay.png
          this.lighthouseBeamMesh.visible = true;
          this.lighthouseBeamMesh.position.set(0.56, 2.38, -2.62);
          this.lighthouseBeamMesh.rotation.set(
            0,
            0,
            -0.85 + Math.sin(t * 1.65) * 0.52,
          );
          (this.lighthouseBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.36;

          // Drifting translucent sea mist wisps
          this.updateSeaMist(t, 0.32);

          // Foreground (Z = +0.35): TRUE 2-FRAME ANIMATION alternating every 0.25s between 4 & 4b_raft
          const activeRaft = bay.raftFrame;
          const raft = this.spritePlanes[activeRaft];
          raft.visible = true;
          this.spriteMaterials[activeRaft].color.copy(this.tintOutdoorMoon);
          const rowSway = Math.sin(localTime * 7.2);
          const heave = Math.sin(t * 3.1) * 0.09 + Math.abs(rowSway) * 0.04;
          const rock = rowSway * 0.065;
          this.applySpriteScale(
            activeRaft,
            3.85,
            1 + rowSway * 0.025,
            1 - rowSway * 0.02,
          );
          raft.position.set(Math.sin(t * 1.4) * 0.12, -0.55 + heave, 0.35);
          raft.rotation.z = rock;

          // Delicate white sea-spray droplets around oars
          this.waterSplashPoints.visible = true;
          this.updateWaterSplashes(t, raft.position.x, raft.position.y - 0.58, 0.45);

          this.hemiLight.intensity = 1.26;
          this.keyLight.color.setHex(0xcce2f8);
          this.keyLight.intensity = 1.44;
        } else {
          // SUB-BEAT 7B (28.0s - 30.5s): Snappy Whip-Cut onto Full-Bleed Vintage map_bay.png
          const mapPlane = this.bgPlanes.map_bay;
          mapPlane.visible = true;
          mapPlane.position.set(0, 0, -2.8);
          // 1.06x center-crop base multiplied by subtle cinematic zoom (1.04x -> 1.14x)
          this.applyBackgroundScale('map_bay', -2.8, bay.mapZoom * 1.02);
          this.bgMaterials.map_bay.color.copy(this.tintBgNormal);
        }
        break;
      }

      case 'unsolved-finale': {
        const finale = evaluateFinaleState(t);

        if (finale.phase === 'empty-bay') {
          // 30.5s - 31.7s: Completely EMPTY bg_bay.png (no raft!) with eerie lighthouse beam + fog
          const bg = this.bgPlanes.bg_bay;
          bg.visible = true;
          bg.position.set(0, 0, -2.8);
          this.applyBackgroundScale('bg_bay', -2.8, 1.14 + (localTime / 1.2) * 0.06);
          this.bgMaterials.bg_bay.color.setHex(0xd4dfec);

          this.lighthouseBeamMesh.visible = true;
          this.lighthouseBeamMesh.position.set(0.56, 2.38, -2.62);
          this.lighthouseBeamMesh.rotation.set(
            0,
            0,
            -0.65 + Math.sin(t * 1.35) * 0.48,
          );
          (this.lighthouseBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.42;

          this.updateSeaMist(t, 0.42);
        } else {
          // 31.7s - 34.0s: Crisp whip-cut to 0.png over dimly lit bg_cell.png with dramatic spotlight
          const bg = this.bgPlanes.bg_cell;
          bg.visible = true;
          bg.position.set(0, 0, -2.8);
          // Smoothly brighten & zoom into bg_cell in final 0.35s for seamless loop back to 0.0s
          const loopP = finale.loopWhipProgress;
          this.applyBackgroundScale('bg_cell', -2.8, 1.14 + loopP * 0.18);
          this._tintTemp.copy(this.tintBgFinaleDim).lerp(this.tintBgNormal, loopP);
          this.bgMaterials.bg_cell.color.copy(this._tintTemp);

          this.spotlightHaloSprite.visible = true;
          this.spotlightHaloSprite.position.set(0, 0.2, -1.2);
          this.spotlightHaloSprite.scale.set(4.6, 5.4, 1);
          (this.spotlightHaloSprite.material as THREE.SpriteMaterial).opacity =
            0.48 * (1 - loopP);

          const hero = this.spritePlanes['0'];
          hero.visible = true;
          const afterCut = Math.max(0, localTime - 1.2);
          const pop = easeOutBack(Math.min(1, afterCut / 0.3));
          this.applySpriteScale('0', 4.35 * (0.94 + 0.06 * pop), 1, 1);
          hero.position.set(0, -0.14 + Math.sin(afterCut * 2.4) * 0.03, 0.25);
          this.spriteMaterials['0'].color.copy(this.tintFinaleHero);
          this.spriteMaterials['0'].opacity = Math.max(0, 1 - loopP * 1.35);

          this.hemiLight.intensity = 1.25;
          this.keyLight.color.setHex(0xe8f0fc);
          this.keyLight.intensity = 1.48;
        }
        break;
      }
    }
  }

  private updateSpoonDust(t: number): void {
    const attr = this.chipDustPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = this.chipDustBase.length / 4;

    for (let i = 0; i < count; i++) {
      const vx = this.chipDustBase[i * 4 + 0];
      const vy = this.chipDustBase[i * 4 + 1];
      const vz = this.chipDustBase[i * 4 + 2];
      const hitIdx = this.chipDustBase[i * 4 + 3];
      const age = t - SPOON_STRIKE_TIMES[hitIdx];

      if (age >= 0 && age < 0.72) {
        arr[i * 3 + 0] = 1.08 + vx * age * 0.85;
        arr[i * 3 + 1] = 0.26 + vy * age - 0.85 * age * age;
        arr[i * 3 + 2] = 0.45 + vz * age * 0.4;
      } else {
        arr[i * 3 + 0] = 0;
        arr[i * 3 + 1] = -99;
        arr[i * 3 + 2] = -99;
      }
    }
    attr.needsUpdate = true;
  }

  private updateAmbientDust(t: number, opacity: number): void {
    const attr = this.ambientDustPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;

    for (let i = 0; i < this.ambientDustSeeds.length; i++) {
      const s = this.ambientDustSeeds[i];
      const wrappedY = ((s.y + t * s.speedY + 2.6) % 5.2) - 2.6;
      arr[i * 3 + 0] = s.x + Math.sin(t * 0.85 + s.driftPhase) * s.driftAmp;
      arr[i * 3 + 1] = wrappedY;
      arr[i * 3 + 2] = s.z;
    }
    attr.needsUpdate = true;
    (this.ambientDustPoints.material as THREE.PointsMaterial).opacity = opacity;
  }

  private updateSeaMist(t: number, baseOpacity: number): void {
    this.seaMistSprites.forEach((sp, i) => {
      sp.visible = true;
      const drift = Math.sin(t * 0.55 + i * 1.15) * 0.85;
      sp.position.set(
        -1.6 + i * 0.65 + drift,
        -0.9 + (i % 3) * 0.72,
        -1.6 + (i % 2) * 0.6,
      );
      sp.scale.set(3.2 + (i % 3) * 0.8, 1.15 + (i % 2) * 0.35, 1);
      (sp.material as THREE.SpriteMaterial).opacity =
        baseOpacity * (0.78 + 0.22 * Math.sin(t * 0.9 + i));
    });
  }

  private updateWaterSplashes(
    t: number,
    cx: number,
    cy: number,
    cz: number,
  ): void {
    const attr = this.waterSplashPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const cycleRate = 2.0; // synced to 0.25s 2-frame stroke cadence

    for (let i = 0; i < this.waterSplashSeeds.length; i++) {
      const s = this.waterSplashSeeds[i];
      const age = (t * cycleRate + s.phaseOffset) % 1;
      const life = age * 0.58;
      arr[i * 3 + 0] = cx + s.side * 0.78 + s.vx * life;
      arr[i * 3 + 1] = cy + s.vy * life - 2.35 * life * life;
      arr[i * 3 + 2] = cz + s.vz * life;
    }
    attr.needsUpdate = true;
  }

  public dispose(): void {
    this.disposed = true;
    this.clearScheduledFrames();

    for (const bgId of BACKGROUND_ASSET_IDS) {
      this.bgTextures[bgId]?.dispose();
    }
    for (const spId of SPRITE_ASSET_IDS) {
      this.spriteTextures[spId]?.dispose();
    }

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    });

    if (this.scene.environment) {
      this.scene.environment.dispose();
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}

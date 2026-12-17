import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { SpriteSlotId } from '../types/studio';
import {
  SPOON_STRIKE_TIMES,
  evaluateCameraRig,
  evaluateFinaleState,
  evaluateSpoonStrikeImpulse,
  getSceneAtTime,
} from '../core/timeline';
import {
  buildAlcatrazLighthouseGroup,
  buildPrisonBarsGroup,
  buildVentTunnelGroup,
  createContactShadowTexture,
  createGothicOceanTexture,
  createGothicStoneTextures,
  createSoftGlowTexture,
  createVolumetricBeamTexture,
} from './proceduralMaterials';

interface DebrisSeed {
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  scale: number;
  strikeIdx: number;
  delay: number;
}

interface DustSeed {
  x: number;
  y: number;
  z: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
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
 * Self-contained Three.js 2.5D gothic diorama engine for The Great Alcatraz Escape (1962).
 * Follows strict software-WebGL pacing (afterDraw), zero-allocation render loop,
 * and deterministic time-driven choreography so live preview and 1080x1920 video export match frame-for-frame.
 */
export class AlcatrazDioramaEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private disposed = false;

  // Lighting rig
  private hemiLight: THREE.HemisphereLight;
  private keyMoonLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private guardSpotLight: THREE.SpotLight;
  private guardBeamMesh: THREE.Mesh;
  private lanternLight: THREE.PointLight;
  private lanternHaloSprite: THREE.Sprite;

  // Environment layers
  private cellWallBackdrop: THREE.Mesh;
  private cellFloorMesh: THREE.Mesh;
  private rightChippingWall: THREE.Mesh;
  private prisonBarsGroup: THREE.Group;
  private ventTunnelGroup: THREE.Group;
  private oceanGroup: THREE.Group;
  private oceanMesh: THREE.Mesh;
  private oceanBasePositions: Float32Array;
  private seaMistSprites: THREE.Sprite[] = [];
  private moonSprite: THREE.Sprite;
  private lighthouseRig: ReturnType<typeof buildAlcatrazLighthouseGroup>;

  // 2.5D Sprite Planes (0..5)
  private spritePlanes: Record<SpriteSlotId, THREE.Mesh>;
  private spriteMaterials: Record<SpriteSlotId, THREE.MeshStandardMaterial>;
  private spriteTextures: Partial<Record<SpriteSlotId, THREE.CanvasTexture>> = {};
  private spriteAspects: Record<SpriteSlotId, number> = {
    0: 0.72,
    1: 0.5625,
    2: 0.5625,
    3: 0.5625,
    4: 0.5625,
    5: 0.5625,
  };
  private contactShadowMesh: THREE.Mesh;

  // 3D Particle systems (Scene 1 debris/dust + Scene 3 lantern motes)
  private debrisMesh: THREE.InstancedMesh;
  private debrisSeeds: DebrisSeed[] = [];
  private chipDustPoints: THREE.Points;
  private chipDustBase: Float32Array;
  private ambientDustPoints: THREE.Points;
  private ambientDustSeeds: DustSeed[] = [];

  // Reusable math objects (zero per-frame GC allocation)
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _pos = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler();
  private readonly _scale = new THREE.Vector3();
  private readonly _colorA = new THREE.Color();
  private readonly _colorB = new THREE.Color();

  // Render pacing & export state
  private currentTime = 0;
  private isPlaying = false;
  private exportMode = false;
  private savedViewport = { width: 360, height: 640 };
  private renderBusy = false;
  private renderDirty = false;
  private pendingTimer = 0;
  private pendingRaf = 0;

  // Background colors per mood
  private readonly bgCell = new THREE.Color(0x090b0f);
  private readonly bgVent = new THREE.Color(0x07080c);
  private readonly bgOcean = new THREE.Color(0x071018);
  private readonly bgFinale = new THREE.Color(0x080a0e);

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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.setAttribute('data-testid', 'diorama-webgl-canvas');
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // WebGL context safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = this.bgCell.clone();
    this.scene.fog = new THREE.FogExp2(0x090b0f, 0.055);

    // Procedural RoomEnvironment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 9:16 Vertical Perspective Camera
    this.camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 80);
    this.camera.position.set(0, 0.12, 7.4);

    // --- LIGHTING RIG ---
    this.hemiLight = new THREE.HemisphereLight(0x88a8cc, 0x221b14, 0.85);
    this.scene.add(this.hemiLight);

    this.keyMoonLight = new THREE.DirectionalLight(0xd9e6ff, 1.55);
    this.keyMoonLight.position.set(-3.2, 5.2, 6.5);
    this.keyMoonLight.castShadow = !this.isSoftwareGl;
    this.keyMoonLight.shadow.mapSize.set(1024, 1024);
    this.keyMoonLight.shadow.camera.left = -4.5;
    this.keyMoonLight.shadow.camera.right = 4.5;
    this.keyMoonLight.shadow.camera.top = 5.5;
    this.keyMoonLight.shadow.camera.bottom = -5.5;
    this.keyMoonLight.shadow.bias = -0.0005;
    this.scene.add(this.keyMoonLight);

    this.rimLight = new THREE.DirectionalLight(0xffcb8c, 0.65);
    this.rimLight.position.set(3.8, 2.2, -3.5);
    this.scene.add(this.rimLight);

    // Guard's sweeping flashlight SpotLight (Scene 2)
    this.guardSpotLight = new THREE.SpotLight(0xdff0ff, 0, 22, Math.PI / 7.5, 0.68, 1.3);
    this.guardSpotLight.position.set(-2.6, 2.8, 5.8);
    this.guardSpotLight.target.position.set(0, -0.2, 0);
    this.scene.add(this.guardSpotLight);
    this.scene.add(this.guardSpotLight.target);

    // Visible volumetric flashlight beam cone synced to SpotLight with soft fade
    const guardConeGeo = new THREE.ConeGeometry(1.55, 7.6, 24, 1, true);
    guardConeGeo.translate(0, -3.8, 0);
    guardConeGeo.rotateX(Math.PI / 2);
    const guardConeMat = new THREE.MeshBasicMaterial({
      map: createVolumetricBeamTexture(),
      color: 0xcbe4ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.guardBeamMesh = new THREE.Mesh(guardConeGeo, guardConeMat);
    this.guardBeamMesh.position.copy(this.guardSpotLight.position);
    this.scene.add(this.guardBeamMesh);

    // Warm flickering vintage lantern PointLight + glow sprite (Scene 2 & 3)
    this.lanternLight = new THREE.PointLight(0xff9d3b, 0, 9.5, 1.6);
    this.lanternLight.position.set(1.2, -0.3, 1.1);
    this.scene.add(this.lanternLight);

    const warmGlowTex = createSoftGlowTexture(
      'rgba(255, 226, 150, 0.95)',
      'rgba(245, 145, 38, 0.34)',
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
    this.lanternHaloSprite.scale.set(2.3, 2.3, 1);
    this.lanternHaloSprite.position.set(1.22, -0.45, 0.22);
    this.scene.add(this.lanternHaloSprite);

    // --- ENVIRONMENT GEOMETRY ---
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const { map: stoneMap, bumpMap: stoneBump } = createGothicStoneTextures(maxAniso);

    const wallMat = new THREE.MeshStandardMaterial({
      map: stoneMap,
      bumpMap: stoneBump,
      bumpScale: 0.06,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
    });

    this.cellWallBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 14.5), wallMat);
    this.cellWallBackdrop.position.set(0, 0.3, -2.55);
    this.cellWallBackdrop.receiveShadow = true;
    this.scene.add(this.cellWallBackdrop);

    const floorMat = new THREE.MeshStandardMaterial({
      map: stoneMap,
      bumpMap: stoneBump,
      bumpScale: 0.04,
      color: 0x8e95a0,
      roughness: 0.95,
      metalness: 0.04,
    });
    this.cellFloorMesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 9), floorMat);
    this.cellFloorMesh.rotation.x = -Math.PI / 2;
    this.cellFloorMesh.position.set(0, -2.42, 0.4);
    this.cellFloorMesh.receiveShadow = true;
    this.scene.add(this.cellFloorMesh);

    // Subtle 3D stone edge column on the right for Scene 1 wall-chipping depth
    this.rightChippingWall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.8, 2.2), wallMat);
    this.rightChippingWall.position.set(2.15, 0.1, -0.45);
    this.scene.add(this.rightChippingWall);

    // Multi-part foreground iron cell bars
    this.prisonBarsGroup = buildPrisonBarsGroup();
    this.prisonBarsGroup.position.set(0, 0.1, 2.25);
    this.scene.add(this.prisonBarsGroup);

    // Scene 4 jagged stone vent tunnel depth rings
    this.ventTunnelGroup = buildVentTunnelGroup(stoneMap, stoneBump);
    this.ventTunnelGroup.visible = false;
    this.scene.add(this.ventTunnelGroup);

    // --- SCENE 5 & 6 OCEAN + LIGHTHOUSE + SEA MIST ---
    this.oceanGroup = new THREE.Group();
    this.oceanGroup.visible = false;

    const oceanGeo = new THREE.PlaneGeometry(24, 22, 54, 42);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanBasePositions = new Float32Array(
      (oceanGeo.attributes.position.array as Float32Array).length,
    );
    this.oceanBasePositions.set(oceanGeo.attributes.position.array as Float32Array);

    const oceanTex = createGothicOceanTexture(maxAniso);
    const oceanMat = new THREE.MeshStandardMaterial({
      map: oceanTex,
      color: 0xb7d6ea,
      emissive: 0x04111b,
      emissiveIntensity: 0.6,
      roughness: 0.44,
      metalness: 0.16,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.oceanMesh.position.set(0, -1.35, -1.6);
    this.oceanGroup.add(this.oceanMesh);

    // Eerie moon halo in night sky
    const moonTex = createSoftGlowTexture(
      'rgba(225, 238, 255, 0.92)',
      'rgba(120, 160, 200, 0.24)',
    );
    this.moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.moonSprite.scale.set(4.8, 4.8, 1);
    this.moonSprite.position.set(-1.35, 3.35, -11.5);
    this.oceanGroup.add(this.moonSprite);

    // Distant multi-part Alcatraz rocky island & lighthouse with sweeping searchlight
    this.lighthouseRig = buildAlcatrazLighthouseGroup();
    this.lighthouseRig.group.position.set(1.15, -0.3, -9.2);
    this.lighthouseRig.group.scale.setScalar(0.82);
    this.oceanGroup.add(this.lighthouseRig.group);

    // Layered drifting sea-mist planes
    const mistTex = createSoftGlowTexture(
      'rgba(175, 205, 220, 0.35)',
      'rgba(125, 160, 185, 0.14)',
    );
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistTex,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        }),
      );
      sp.scale.set(5.4 + (i % 3) * 1.4, 2.2 + (i % 2) * 0.7, 1);
      sp.position.set(
        -3.5 + i * 1.1,
        -1.05 + (i % 3) * 0.65,
        -4.8 + (i % 4) * 1.65,
      );
      this.seaMistSprites.push(sp);
      this.oceanGroup.add(sp);
    }

    this.scene.add(this.oceanGroup);

    // --- 2.5D SPRITE PLANES (0..5) ---
    this.spritePlanes = {} as Record<SpriteSlotId, THREE.Mesh>;
    this.spriteMaterials = {} as Record<SpriteSlotId, THREE.MeshStandardMaterial>;

    for (const slot of [0, 1, 2, 3, 4, 5] as SpriteSlotId[]) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        transparent: true,
        alphaTest: 0.06,
        roughness: 0.88,
        metalness: 0.04,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.visible = slot === 1;
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = true;
      this.spriteMaterials[slot] = mat;
      this.spritePlanes[slot] = mesh;
      this.scene.add(mesh);
    }

    // Grounding contact shadow disc beneath standing/grounded sprites
    const shadowTex = createContactShadowTexture();
    this.contactShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.05),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.set(0, -2.38, 0.05);
    this.scene.add(this.contactShadowMesh);

    // --- SCENE 1: 3D STONE CHUNKS (InstancedMesh) & BURSTING MORTAR DUST ---
    const debrisCount = 56;
    const debrisGeo = new THREE.DodecahedronGeometry(0.036, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x7a7368,
      roughness: 0.94,
      metalness: 0.04,
    });
    this.debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
    this.debrisMesh.frustumCulled = false;

    let seed = 6211;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < debrisCount; i++) {
      this.debrisSeeds.push({
        vx: -0.65 - rand() * 1.45,
        vy: 0.15 + rand() * 1.35,
        vz: 0.85 + rand() * 2.1, // bursts outward toward camera without eclipsing face
        rx: (rand() - 0.5) * 11,
        ry: (rand() - 0.5) * 11,
        scale: 0.45 + rand() * 0.95,
        strikeIdx: i % SPOON_STRIKE_TIMES.length,
        delay: rand() * 0.05,
      });
    }
    this.scene.add(this.debrisMesh);

    // Bursting dust cloud particles for Scene 1
    const chipDustCount = 150;
    const chipDustPos = new Float32Array(chipDustCount * 3);
    this.chipDustBase = new Float32Array(chipDustCount * 4); // vx, vy, vz, strikeIdx
    for (let i = 0; i < chipDustCount; i++) {
      this.chipDustBase[i * 4 + 0] = -0.5 - rand() * 2.5;
      this.chipDustBase[i * 4 + 1] = -0.3 + rand() * 1.9;
      this.chipDustBase[i * 4 + 2] = 0.8 + rand() * 3.6;
      this.chipDustBase[i * 4 + 3] = i % SPOON_STRIKE_TIMES.length;
    }
    const chipDustGeo = new THREE.BufferGeometry();
    chipDustGeo.setAttribute('position', new THREE.BufferAttribute(chipDustPos, 3));
    const dustSpriteTex = createSoftGlowTexture(
      'rgba(225, 214, 195, 0.88)',
      'rgba(180, 170, 152, 0.25)',
    );
    this.chipDustPoints = new THREE.Points(
      chipDustGeo,
      new THREE.PointsMaterial({
        map: dustSpriteTex,
        size: 0.28,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.scene.add(this.chipDustPoints);

    // --- SCENE 2-4 & 6: AMBIENT FLOATING DUST MOTES ---
    const moteCount = 130;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const s: DustSeed = {
        x: (rand() - 0.5) * 5.2,
        y: (rand() - 0.5) * 6.4,
        z: -1.4 + rand() * 3.8,
        speedY: 0.12 + rand() * 0.22,
        driftPhase: rand() * Math.PI * 2,
        driftAmp: 0.08 + rand() * 0.22,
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
        color: 0xffdca8,
        size: 0.14,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.ambientDustPoints);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.applyTimelineState(0);
    this.requestRender();
  }

  public setSpriteCanvas(slot: SpriteSlotId, canvas: HTMLCanvasElement): void {
    if (this.disposed) return;
    const prev = this.spriteTextures[slot];
    if (prev) prev.dispose();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;

    this.spriteTextures[slot] = tex;
    this.spriteAspects[slot] =
      canvas.height > 0 ? canvas.width / canvas.height : 0.5625;

    const mat = this.spriteMaterials[slot];
    mat.map = tex;
    mat.needsUpdate = true;

    this.applySpriteScale(slot);
    this.requestRender();
  }

  private applySpriteScale(slot: SpriteSlotId): void {
    const aspect = this.spriteAspects[slot];
    const baseHeights: Record<SpriteSlotId, number> = {
      0: 4.55,
      1: 5.05,
      2: 5.1,
      3: 5.15,
      4: 4.95,
      5: 4.95,
    };
    const h = baseHeights[slot];
    const w = h * aspect;
    this.spritePlanes[slot].scale.set(w, h, 1);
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
    this.isPlaying = playing;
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
   * Updates every 3D object, light, particle system, ocean vertex, and camera pose
   * deterministically for timestamp `t` (0.0s .. 28.5s).
   */
  private applyTimelineState(t: number): void {
    const { scene: beat, localTime, progress } = getSceneAtTime(t);
    const camPose = evaluateCameraRig(t);
    const finale = evaluateFinaleState(t);

    // 1. Update Camera Pose
    this.camera.position.set(camPose.posX, camPose.posY, camPose.posZ);
    this.camera.lookAt(camPose.lookX, camPose.lookY, camPose.lookZ);
    this.camera.rotateZ(camPose.rollZ);
    if (Math.abs(this.camera.fov - camPose.fov) > 0.05) {
      this.camera.fov = camPose.fov;
      this.camera.updateProjectionMatrix();
    }

    // 2. Hide all sprite planes by default, then enable the active scene sprite(s)
    for (const slot of [0, 1, 2, 3, 4, 5] as SpriteSlotId[]) {
      this.spritePlanes[slot].visible = false;
      this.spritePlanes[slot].rotation.set(0, 0, 0);
      this.spritePlanes[slot].position.set(0, 0, 0);
    }

    // Reset scene-specific toggles
    this.cellWallBackdrop.visible = false;
    this.cellFloorMesh.visible = false;
    this.rightChippingWall.visible = false;
    this.prisonBarsGroup.visible = false;
    this.ventTunnelGroup.visible = false;
    this.oceanGroup.visible = false;
    this.debrisMesh.visible = false;
    this.chipDustPoints.visible = false;
    this.contactShadowMesh.visible = false;
    this.guardSpotLight.intensity = 0;
    (this.guardBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0;
    this.guardBeamMesh.visible = false;
    this.lanternLight.intensity = 0;
    (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0;
    this.ambientDustPoints.visible = false;

    const fog = this.scene.fog as THREE.FogExp2;

    // 3. Per-Scene 2.5D Choreography
    if (beat.id === 'hook') {
      // SCENE 1 (0.0s - 3.5s): Spoon chipping + rhythmic shake + 3D dust/stone chunks
      this.scene.background = this.bgCell;
      fog.color.copy(this.bgCell);
      fog.density = 0.055;

      this.cellWallBackdrop.visible = true;
      this.cellFloorMesh.visible = true;
      this.rightChippingWall.visible = true;
      this.prisonBarsGroup.visible = true;
      this.prisonBarsGroup.position.set(-0.35 + progress * 0.25, 0.1, 2.35);

      const s1 = this.spritePlanes[1];
      s1.visible = true;
      const strike = evaluateSpoonStrikeImpulse(t);
      s1.position.set(0.05 + strike * 0.06, -0.05, 0.15);
      s1.rotation.z = -strike * 0.035;

      this.contactShadowMesh.visible = true;
      this.contactShadowMesh.position.set(-0.15, -2.36, 0.15);

      // Dramatic cold prison moonlight + warm bounce
      this.hemiLight.intensity = 0.92;
      this.keyMoonLight.color.setHex(0xd6e6ff);
      this.keyMoonLight.intensity = 1.7 + strike * 0.45;
      this.keyMoonLight.position.set(-2.5, 4.8, 6.2);
      this.rimLight.color.setHex(0xffc982);
      this.rimLight.intensity = 0.85;

      // Update 3D stone debris chunks & dust cloud bursting toward camera
      this.debrisMesh.visible = true;
      this.chipDustPoints.visible = true;
      this.updateSpoonDebrisAndDust(t);
    } else if (beat.id === 'bed-trick') {
      // SCENE 2 (3.5s - 7.5s): Sleeping bed + sweeping guard flashlight SpotLight
      this.scene.background = this.bgCell;
      fog.color.copy(this.bgCell);
      fog.density = 0.068;

      this.cellWallBackdrop.visible = true;
      this.cellFloorMesh.visible = true;
      this.prisonBarsGroup.visible = true;
      this.prisonBarsGroup.position.set(0.1 - progress * 0.35, 0.15, 2.1);

      const s2 = this.spritePlanes[2];
      s2.visible = true;
      s2.position.set(0, -0.35, 0.1);

      // Dim night cell so the sweeping guard SpotLight reads dramatically!
      this.hemiLight.intensity = 0.42;
      this.keyMoonLight.color.setHex(0x88aad6);
      this.keyMoonLight.intensity = 0.65;
      this.rimLight.intensity = 0.35;

      // Sweeping guard flashlight left -> right across the bed
      const sweepX = -2.6 + progress * 5.2;
      const sweepY = -0.3 + Math.sin(progress * Math.PI) * 0.45;
      this.guardSpotLight.position.set(-1.1 + progress * 2.2, 2.65, 5.4);
      this.guardSpotLight.target.position.set(sweepX, sweepY, 0.1);
      this.guardSpotLight.target.updateMatrixWorld();
      this.guardSpotLight.intensity = 24.0;

      this.guardBeamMesh.visible = true;
      this.guardBeamMesh.position.copy(this.guardSpotLight.position);
      this.guardBeamMesh.lookAt(this.guardSpotLight.target.position);
      (this.guardBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.16;

      // Subtle warm vintage lantern already glowing on the right side of the bed
      const flicker = 0.85 + Math.sin(t * 17) * 0.08 + Math.cos(t * 29) * 0.07;
      this.lanternLight.position.set(1.15, -0.62, 0.95);
      this.lanternLight.intensity = 3.2 * flicker;
      this.lanternHaloSprite.position.set(1.15, -0.62, 0.22);
      (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0.36 * flicker;

      this.ambientDustPoints.visible = true;
      this.updateAmbientDust(t, 0.45);
    } else if (beat.id === 'decoy-reveal') {
      // SCENE 3 (7.5s - 12.0s): Slow dramatic zoom into dummy head + warm lantern flicker + floating dust
      this.scene.background = this.bgCell;
      fog.color.copy(this.bgCell);
      fog.density = 0.072;

      this.cellWallBackdrop.visible = true;
      this.cellFloorMesh.visible = true;
      this.prisonBarsGroup.visible = true;
      this.prisonBarsGroup.position.set(-0.25 - progress * 0.3, 0.15, 2.25);

      const s2 = this.spritePlanes[2];
      s2.visible = true;
      s2.position.set(0, -0.35, 0.1);

      // Guard flashlight fades away quickly as warm eerie lantern takes over
      const fadeGuard = Math.max(0, 1 - localTime / 0.8);
      this.guardSpotLight.intensity = 18 * fadeGuard;
      if (fadeGuard > 0.02) {
        this.guardBeamMesh.visible = true;
        (this.guardBeamMesh.material as THREE.MeshBasicMaterial).opacity = 0.12 * fadeGuard;
      }

      const flicker =
        1.0 +
        Math.sin(t * 14.3) * 0.14 +
        Math.sin(t * 31.7) * 0.08 +
        Math.cos(t * 9.1) * 0.06;

      this.hemiLight.intensity = 0.56;
      this.keyMoonLight.color.setHex(0xb8ccef);
      this.keyMoonLight.intensity = 0.78;
      this.rimLight.color.setHex(0xff9f40);
      this.rimLight.intensity = 1.25 * flicker;

      this.lanternLight.position.set(1.18, -0.58, 1.15);
      this.lanternLight.intensity = 9.5 * flicker;
      this.lanternHaloSprite.position.set(1.16, -0.58, 0.25);
      this.lanternHaloSprite.scale.set(2.45 * (0.94 + flicker * 0.07), 2.45 * (0.94 + flicker * 0.07), 1);
      (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0.62 * Math.min(1.2, flicker);

      this.ambientDustPoints.visible = true;
      this.updateAmbientDust(t, 0.88);
    } else if (beat.id === 'vent-crawl') {
      // SCENE 4 (12.0s - 17.0s): Wall vent crawl + parallax pan + perspective rotation
      this.scene.background = this.bgVent;
      fog.color.copy(this.bgVent);
      fog.density = 0.075;

      this.cellWallBackdrop.visible = true;
      this.ventTunnelGroup.visible = true;
      this.ventTunnelGroup.rotation.y = (progress - 0.5) * 0.18;

      const s3 = this.spritePlanes[3];
      s3.visible = true;
      s3.position.set(0.05, 0.02, 0.22);
      // Subtle perspective turn revealing 2.5D card parallax against stone vent rings
      s3.rotation.y = -0.1 + progress * 0.2;

      this.hemiLight.intensity = 0.85;
      this.keyMoonLight.color.setHex(0xd4e2ff);
      this.keyMoonLight.intensity = 1.65;
      this.keyMoonLight.position.set(-1.5 + progress * 3.0, 3.8, 5.5);
      this.rimLight.color.setHex(0x88b4ff);
      this.rimLight.intensity = 1.15;

      this.ambientDustPoints.visible = true;
      this.updateAmbientDust(t, 0.65);
    } else if (beat.id === 'ocean-raft') {
      // SCENE 5 (17.0s - 23.0s): Ocean raft rocking on animated 3D choppy waves + sea mist + lighthouse
      this.scene.background = this.bgOcean;
      fog.color.copy(this.bgOcean);
      fog.density = 0.048;

      this.oceanGroup.visible = true;
      this.oceanMesh.position.y = -1.32;
      this.updateOceanWaves(t);

      // Rock 4.png (raincoat raft) gently on the waves
      const s4 = this.spritePlanes[4];
      s4.visible = true;
      const heave = Math.sin(t * 2.35) * 0.18 + Math.cos(t * 3.7) * 0.06;
      const roll = Math.sin(t * 1.9 + 0.5) * 0.085;
      const pitch = Math.cos(t * 2.5) * 0.05;
      s4.position.set(Math.sin(t * 1.1) * 0.14, -0.3 + heave, 0.4);
      s4.rotation.set(pitch, Math.sin(t * 0.9) * 0.06, roll);

      // Rotating distant white lighthouse searchlight beam sweeping across the bay
      const beamAngle = Math.sin(localTime * 1.35 - 0.7) * 0.92;
      this.lighthouseRig.beamPivot.rotation.set(0.06, beamAngle, 0);
      (this.lighthouseRig.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0.54;

      // Drifting volumetric sea fog/mist
      this.seaMistSprites.forEach((sp, i) => {
        const dir = i % 2 === 0 ? 1 : -1;
        sp.position.x = (((i * 1.65 + localTime * 0.42 * dir) % 9.0) + 9.0) % 9.0 - 4.5;
        (sp.material as THREE.SpriteMaterial).opacity =
          0.32 + 0.14 * Math.sin(t * 1.1 + i);
      });

      this.hemiLight.intensity = 0.95;
      this.keyMoonLight.color.setHex(0xbfe0ff);
      this.keyMoonLight.intensity = 1.75;
      this.keyMoonLight.position.set(-2.5, 5.2, 5.0);
      this.rimLight.color.setHex(0x63d6e8);
      this.rimLight.intensity = 1.05;
    } else {
      // SCENE 6 (23.0s - 28.5s): Quick dynamic cut 5.png -> 0.png, freezing searchlight, UNSOLVED
      this.scene.background = this.bgFinale;
      fog.color.copy(this.bgFinale);
      fog.density = 0.056;

      this.oceanGroup.visible = true;
      // Lower ocean well below feet so standing character boots are never sliced by waves
      this.oceanMesh.position.y = -2.55;
      this.updateOceanWaves(t);

      // Searchlight sweeps initially then FREEZES dramatically across the frame at 25.55s
      const freezeT = finale.searchlightFrozen ? 2.55 : localTime;
      const beamAngle = -0.55 + Math.sin(freezeT * 1.4) * 0.55;
      this.lighthouseRig.beamPivot.rotation.set(0.04, beamAngle, 0);
      (this.lighthouseRig.beamMesh.material as THREE.MeshBasicMaterial).opacity =
        finale.searchlightFrozen ? 0.62 : 0.46;

      this.seaMistSprites.forEach((sp, i) => {
        const mistT = finale.searchlightFrozen ? 2.55 : localTime;
        sp.position.x = (((i * 1.5 + mistT * 0.28) % 8.5) + 8.5) % 8.5 - 4.25;
        (sp.material as THREE.SpriteMaterial).opacity = 0.34;
      });

      if (finale.activeSprite === 5) {
        const s5 = this.spritePlanes[5];
        s5.visible = true;
        s5.position.set(0, 0.08, 0.38);
        s5.rotation.y = -0.05 + Math.min(1, localTime / 2.15) * 0.1;
      } else {
        const s0 = this.spritePlanes[0];
        s0.visible = true;
        s0.position.set(0, 0.24, 0.48);
        // Subtle freeze-frame presence once stamp lands
        const afterCut = Math.max(0, localTime - 2.15);
        s0.rotation.y = Math.sin(Math.min(0.6, afterCut) * 1.8) * 0.04;
      }

      // Dramatic noir spotlight on final character
      this.hemiLight.intensity = 0.72;
      this.keyMoonLight.color.setHex(0xeaf2ff);
      this.keyMoonLight.intensity = 1.95;
      this.keyMoonLight.position.set(0.5, 4.5, 6.2);
      this.rimLight.color.setHex(0xffb86c);
      this.rimLight.intensity = 1.25;

      this.ambientDustPoints.visible = true;
      this.updateAmbientDust(finale.searchlightFrozen ? 25.55 : t, 0.58);
    }

    // Subtle color-temperature tint blending for floor/wall continuity
    this._colorA.copy(this.scene.background as THREE.Color);
    this._colorB.setHex(0x161b24);
    fog.color.copy(this._colorA).lerp(this._colorB, 0.2);
  }

  private updateSpoonDebrisAndDust(t: number): void {
    const impactX = 1.48;
    const impactY = 0.72;
    const impactZ = 0.25;
    const gravity = -5.6;

    // 1. Instanced 3D stone chunks
    for (let i = 0; i < this.debrisSeeds.length; i++) {
      const s = this.debrisSeeds[i];
      const hitT = SPOON_STRIKE_TIMES[s.strikeIdx] + s.delay;
      const age = t - hitT;
      if (age < 0 || age > 1.35) {
        this._scale.setScalar(0.0001);
        this._pos.set(0, -20, 0);
      } else {
        const fade = age > 0.9 ? Math.max(0, 1 - (age - 0.9) / 0.45) : 1;
        this._pos.set(
          impactX + s.vx * age,
          impactY + s.vy * age + 0.5 * gravity * age * age,
          impactZ + s.vz * age,
        );
        this._euler.set(s.rx * age, s.ry * age, s.rx * 0.5 * age);
        this._quat.setFromEuler(this._euler);
        this._scale.setScalar(s.scale * fade);
      }
      this._mat4.compose(this._pos, this._quat, this._scale);
      this.debrisMesh.setMatrixAt(i, this._mat4);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    // 2. Bursting mortar dust particles
    const attr = this.chipDustPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      const vx = this.chipDustBase[i * 4 + 0];
      const vy = this.chipDustBase[i * 4 + 1];
      const vz = this.chipDustBase[i * 4 + 2];
      const hitT = SPOON_STRIKE_TIMES[this.chipDustBase[i * 4 + 3]];
      const age = t - hitT;
      if (age < 0 || age > 1.4) {
        arr[i * 3 + 0] = 0;
        arr[i * 3 + 1] = -30;
        arr[i * 3 + 2] = 0;
      } else {
        const drag = 1 - Math.exp(-age * 2.1);
        arr[i * 3 + 0] = impactX + vx * drag * 1.15;
        arr[i * 3 + 1] = impactY + vy * drag * 0.9 - age * 0.42;
        arr[i * 3 + 2] = impactZ + vz * drag * 1.2;
      }
    }
    attr.needsUpdate = true;
  }

  private updateAmbientDust(t: number, opacity: number): void {
    const mat = this.ambientDustPoints.material as THREE.PointsMaterial;
    mat.opacity = opacity;
    const attr = this.ambientDustPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.ambientDustSeeds.length; i++) {
      const s = this.ambientDustSeeds[i];
      const yWrap = ((((s.y + t * s.speedY) + 3.2) % 6.4) + 6.4) % 6.4 - 3.2;
      arr[i * 3 + 0] = s.x + Math.sin(t * 0.9 + s.driftPhase) * s.driftAmp;
      arr[i * 3 + 1] = yWrap;
      arr[i * 3 + 2] = s.z + Math.cos(t * 0.7 + s.driftPhase) * s.driftAmp;
    }
    attr.needsUpdate = true;
  }

  private updateOceanWaves(t: number): void {
    const attr = this.oceanMesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const base = this.oceanBasePositions;
    const vertCount = arr.length / 3;
    for (let i = 0; i < vertCount; i++) {
      const bx = base[i * 3 + 0];
      const bz = base[i * 3 + 2];
      const wave1 = Math.sin(bx * 0.72 + t * 2.4) * 0.24;
      const wave2 = Math.cos(bz * 0.85 - t * 1.9) * 0.21;
      const wave3 = Math.sin((bx + bz) * 1.25 + t * 3.1) * 0.11;
      arr[i * 3 + 1] = wave1 + wave2 + wave3;
    }
    attr.needsUpdate = true;
    this.oceanMesh.geometry.computeVertexNormals();
  }

  public dispose(): void {
    this.disposed = true;
    this.clearScheduledFrames();

    for (const slot of [0, 1, 2, 3, 4, 5] as SpriteSlotId[]) {
      this.spriteTextures[slot]?.dispose();
      this.spriteMaterials[slot]?.dispose();
      this.spritePlanes[slot]?.geometry.dispose();
    }

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

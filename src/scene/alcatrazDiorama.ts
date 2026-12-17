import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { SpriteSlotId } from '../types/studio';
import {
  SPOON_STRIKE_TIMES,
  easeOutBack,
  evaluateBayRouteMapState,
  evaluateCameraRig,
  evaluateExcavationCrackProgress,
  evaluateFinaleState,
  evaluateGuardPatrolState,
  evaluatePipeClimbState,
  evaluateRooftopState,
  evaluateSpoonStrikeImpulse,
  getSceneAtTime,
} from '../core/timeline';
import {
  buildAlcatrazLighthouseGroup,
  buildAmberWallSconce,
  buildBayMapExtrasGroup,
  buildCrackingWallGrilleGroup,
  buildPrisonBarsGroup,
  buildRooftopAndDrainpipeGroup,
  buildVentTunnelGroup,
  buildVerticalPipeShaftGroup,
  createCartoonGuardTexture,
  createClimbingInmateTexture,
  createComicBubbleTexture,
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
 * Continuous 3D Cutaway Alcatraz Diorama Engine (34.0s, 8 high-energy beats).
 * Integrates color-graded 2D sprite cutouts (envMapIntensity = 0.22 + dynamic scene tinting)
 * with warm amber-lit cutaway prison interiors, a cartoon Guard patrol, a 3-story Derinkuyu-style
 * utility shaft, moonlit watchtower rooftop, animated bay waves + aerial escape route map, and seamless finale.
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
  private interiorAmberLight: THREE.PointLight;
  private guardSpotLight: THREE.SpotLight;
  private guardBeamMesh: THREE.Mesh;
  private lanternLight: THREE.PointLight;
  private lanternHaloSprite: THREE.Sprite;

  // Beat 1-3: Cutaway Prison Cell + Cracking Grille + Vent Alcove + Guard Patrol
  private cellWallBackdrop: THREE.Mesh;
  private cellFloorMesh: THREE.Mesh;
  private cellSconce: THREE.Group;
  private bedVentAlcove: THREE.Mesh;
  private crackingWall: ReturnType<typeof buildCrackingWallGrilleGroup>;
  private prisonBarsGroup: THREE.Group;
  private guardPlane: THREE.Mesh;
  private questionBubbleSprite: THREE.Sprite;
  private checkBubbleSprite: THREE.Sprite;

  // Beat 4: Vent Crawl + Swinging Hinged Grille
  private ventRig: ReturnType<typeof buildVentTunnelGroup>;

  // Beat 5: 3-Story Vertical Pipe Shaft + Procedural Climber
  private pipeShaftRig: ReturnType<typeof buildVerticalPipeShaftGroup>;
  private climberPlane: THREE.Mesh;

  // Beat 6: Moonlit Rooftop + Watchtower Spotlights + Drainpipe
  private rooftopRig: ReturnType<typeof buildRooftopAndDrainpipeGroup>;

  // Beat 7 & 8: Bay Waves + Lighthouse + Aerial Route Map + Bobbing Oar
  private oceanGroup: THREE.Group;
  private oceanMesh: THREE.Mesh;
  private oceanBasePositions: Float32Array;
  private seaMistSprites: THREE.Sprite[] = [];
  private moonSprite: THREE.Sprite;
  private lighthouseRig: ReturnType<typeof buildAlcatrazLighthouseGroup>;
  private bayExtras: ReturnType<typeof buildBayMapExtrasGroup>;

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

  // 3D Particle systems (Beat 1 debris/dust, Beat 3/4 motes, Beat 7 paddle water splashes)
  private debrisMesh: THREE.InstancedMesh;
  private debrisSeeds: DebrisSeed[] = [];
  private chipDustPoints: THREE.Points;
  private chipDustBase: Float32Array;
  private ambientDustPoints: THREE.Points;
  private ambientDustSeeds: DustSeed[] = [];
  private waterSplashPoints: THREE.Points;
  private waterSplashSeeds: SplashSeed[] = [];

  // Reusable math helpers (zero per-frame GC allocation)
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _pos = new THREE.Vector3();
  private readonly _quat = new THREE.Quaternion();
  private readonly _euler = new THREE.Euler();
  private readonly _scale = new THREE.Vector3();
  private readonly _tintA = new THREE.Color();
  private readonly _tintB = new THREE.Color();

  // Palette constants — lifted out of pitch-black for rich mobile readability
  private readonly bgInteriorWarm = new THREE.Color(0x1b212c);
  private readonly bgVentWarm = new THREE.Color(0x181d27);
  private readonly bgTwilightSky = new THREE.Color(0x0f1d2e);
  private readonly bgFinaleNight = new THREE.Color(0x101c2b);

  private readonly tintIndoorWarm = new THREE.Color(0xdfccb4);
  private readonly tintOutdoorMoon = new THREE.Color(0x9cb7cf);
  private readonly tintGuardShadow = new THREE.Color(0x6d7c90);
  private readonly tintGuardBeamLit = new THREE.Color(0xf2e8d4);
  private readonly tintFinaleSpot = new THREE.Color(0xc9d7e6);

  // Render pacing & export state
  private currentTime = 0;
  private isPlaying = false;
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
    this.renderer.toneMappingExposure = 1.16;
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

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.scene = new THREE.Scene();
    this.scene.background = this.bgInteriorWarm.clone();
    this.scene.fog = new THREE.FogExp2(0x1b212c, 0.036);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(43, 9 / 16, 0.1, 90);
    this.camera.position.set(0, 0.12, 7.45);

    // --- LIGHTING RIG (warm interior tungsten vs cool twilight blue) ---
    this.hemiLight = new THREE.HemisphereLight(0xa3c2e6, 0x3b2c1e, 1.05);
    this.scene.add(this.hemiLight);

    this.keyMoonLight = new THREE.DirectionalLight(0xe4eeff, 1.5);
    this.keyMoonLight.position.set(-2.8, 5.2, 6.4);
    this.keyMoonLight.castShadow = !this.isSoftwareGl;
    this.keyMoonLight.shadow.mapSize.set(1024, 1024);
    this.keyMoonLight.shadow.camera.left = -5;
    this.keyMoonLight.shadow.camera.right = 5;
    this.keyMoonLight.shadow.camera.top = 6;
    this.keyMoonLight.shadow.camera.bottom = -6;
    this.keyMoonLight.shadow.bias = -0.0005;
    this.scene.add(this.keyMoonLight);

    this.rimLight = new THREE.DirectionalLight(0xffbe76, 0.9);
    this.rimLight.position.set(3.8, 2.4, -3.5);
    this.scene.add(this.rimLight);

    // Warm glowing amber cutaway bulb light (#FFA94D)
    this.interiorAmberLight = new THREE.PointLight(0xffa94d, 4.5, 16, 1.35);
    this.interiorAmberLight.position.set(-1.3, 2.1, 1.2);
    this.scene.add(this.interiorAmberLight);

    // Guard's sweeping flashlight SpotLight (Beat 2)
    this.guardSpotLight = new THREE.SpotLight(0xe6f3ff, 0, 24, Math.PI / 7.2, 0.65, 1.2);
    this.guardSpotLight.position.set(-1.1, 0.35, 3.2);
    this.guardSpotLight.target.position.set(0.2, -0.25, 0);
    this.scene.add(this.guardSpotLight);
    this.scene.add(this.guardSpotLight.target);

    const guardConeGeo = new THREE.ConeGeometry(0.92, 3.4, 24, 1, true);
    guardConeGeo.translate(0, -1.7, 0);
    guardConeGeo.rotateX(-Math.PI / 2);
    const guardConeMat = new THREE.MeshBasicMaterial({
      map: createVolumetricBeamTexture(),
      color: 0xe2f2ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.guardBeamMesh = new THREE.Mesh(guardConeGeo, guardConeMat);
    this.scene.add(this.guardBeamMesh);

    // Warm flickering vintage lantern PointLight + glow halo (Beat 2 & 3)
    this.lanternLight = new THREE.PointLight(0xffa33f, 0, 10, 1.5);
    this.lanternLight.position.set(1.2, -0.4, 1.1);
    this.scene.add(this.lanternLight);

    const warmGlowTex = createSoftGlowTexture(
      'rgba(255, 226, 150, 0.95)',
      'rgba(255, 169, 77, 0.38)',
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
    this.lanternHaloSprite.scale.set(2.35, 2.35, 1);
    this.scene.add(this.lanternHaloSprite);

    // --- PROCEDURAL TEXTURES & ARCHITECTURE ---
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const { map: stoneMap, bumpMap: stoneBump } = createGothicStoneTextures(maxAniso);

    const wallMat = new THREE.MeshStandardMaterial({
      map: stoneMap,
      bumpMap: stoneBump,
      bumpScale: 0.06,
      color: 0xd0d6e0,
      roughness: 0.88,
      metalness: 0.05,
    });

    this.cellWallBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 14.5), wallMat);
    this.cellWallBackdrop.position.set(0, 0.3, -2.55);
    this.cellWallBackdrop.receiveShadow = true;
    this.scene.add(this.cellWallBackdrop);

    const floorMat = new THREE.MeshStandardMaterial({
      map: stoneMap,
      bumpMap: stoneBump,
      bumpScale: 0.04,
      color: 0x9aa3b2,
      roughness: 0.92,
      metalness: 0.05,
    });
    this.cellFloorMesh = new THREE.Mesh(new THREE.PlaneGeometry(13, 10), floorMat);
    this.cellFloorMesh.rotation.x = -Math.PI / 2;
    this.cellFloorMesh.position.set(0, -2.42, 0.4);
    this.cellFloorMesh.receiveShadow = true;
    this.scene.add(this.cellFloorMesh);

    this.cellSconce = buildAmberWallSconce();
    this.cellSconce.position.set(-1.35, 2.25, -2.42);
    this.scene.add(this.cellSconce);

    // Glowing dark vent alcove teased behind the bed in Beat 3
    this.bedVentAlcove = new THREE.Mesh(
      new THREE.PlaneGeometry(1.45, 1.85),
      new THREE.MeshBasicMaterial({ color: 0x0b0e14 }),
    );
    this.bedVentAlcove.position.set(-1.45, 0.35, -2.48);
    this.bedVentAlcove.visible = false;
    this.scene.add(this.bedVentAlcove);

    // Beat 1 Cracking concrete wall grille patch
    this.crackingWall = buildCrackingWallGrilleGroup(stoneMap, stoneBump);
    this.scene.add(this.crackingWall.group);

    // Foreground prison bars
    this.prisonBarsGroup = buildPrisonBarsGroup();
    this.prisonBarsGroup.position.set(0, 0.1, 2.1);
    this.scene.add(this.prisonBarsGroup);

    // Beat 2 Cartoon Guard cutout + '?' and '✓' speech bubbles
    const guardTex = createCartoonGuardTexture();
    const guardMat = new THREE.MeshStandardMaterial({
      map: guardTex,
      color: 0xd8cdb9,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.22,
      side: THREE.DoubleSide,
    });
    this.guardPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.75), guardMat);
    this.guardPlane.position.set(-3.2, -0.68, 2.52);
    this.guardPlane.visible = false;
    this.scene.add(this.guardPlane);

    this.questionBubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createComicBubbleTexture('question'),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.questionBubbleSprite.visible = false;
    this.scene.add(this.questionBubbleSprite);

    this.checkBubbleSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createComicBubbleTexture('check'),
        transparent: true,
        depthWrite: false,
      }),
    );
    this.checkBubbleSprite.visible = false;
    this.scene.add(this.checkBubbleSprite);

    // Beat 4 Vent tunnel + hinged swinging vent grille
    this.ventRig = buildVentTunnelGroup(stoneMap, stoneBump);
    this.ventRig.group.visible = false;
    this.scene.add(this.ventRig.group);

    // Beat 5 3-Story Vertical Pipe Shaft + Procedural Climbing Inmate
    const steamTex = createSoftGlowTexture(
      'rgba(242, 248, 255, 0.88)',
      'rgba(205, 224, 240, 0.30)',
    );
    this.pipeShaftRig = buildVerticalPipeShaftGroup(stoneMap, stoneBump, steamTex);
    this.pipeShaftRig.group.visible = false;
    this.scene.add(this.pipeShaftRig.group);

    const climberTex = createClimbingInmateTexture();
    const climberMat = new THREE.MeshStandardMaterial({
      map: climberTex,
      color: 0xdfccb4,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.22,
      side: THREE.DoubleSide,
    });
    this.climberPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.15), climberMat);
    this.climberPlane.visible = false;
    this.scene.add(this.climberPlane);

    // Beat 6 Moonlit Rooftop + Watchtowers + Drainpipe
    this.rooftopRig = buildRooftopAndDrainpipeGroup(stoneMap, stoneBump);
    this.rooftopRig.group.visible = false;
    this.scene.add(this.rooftopRig.group);

    // --- BEAT 7 & 8 OCEAN + LIGHTHOUSE + AERIAL ESCAPE ROUTE MAP ---
    this.oceanGroup = new THREE.Group();
    this.oceanGroup.visible = false;

    const oceanGeo = new THREE.PlaneGeometry(28, 28, 54, 42);
    oceanGeo.rotateX(-Math.PI / 2);
    this.oceanBasePositions = new Float32Array(
      (oceanGeo.attributes.position.array as Float32Array).length,
    );
    this.oceanBasePositions.set(oceanGeo.attributes.position.array as Float32Array);

    const oceanTex = createGothicOceanTexture(maxAniso);
    const oceanMat = new THREE.MeshStandardMaterial({
      map: oceanTex,
      color: 0x9bc4de,
      emissive: 0x091c2c,
      emissiveIntensity: 0.62,
      roughness: 0.44,
      metalness: 0.16,
    });
    this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    this.oceanMesh.position.set(0, -1.32, -2.5);
    this.oceanGroup.add(this.oceanMesh);

    const moonTex = createSoftGlowTexture(
      'rgba(232, 242, 255, 0.94)',
      'rgba(130, 175, 218, 0.28)',
    );
    this.moonSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: moonTex,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.moonSprite.scale.set(5.2, 5.2, 1);
    this.moonSprite.position.set(-1.35, 3.6, -12.2);
    this.oceanGroup.add(this.moonSprite);

    this.lighthouseRig = buildAlcatrazLighthouseGroup();
    this.lighthouseRig.group.position.set(1.25, -0.25, -9.2);
    this.lighthouseRig.group.scale.setScalar(0.84);
    this.oceanGroup.add(this.lighthouseRig.group);

    this.bayExtras = buildBayMapExtrasGroup();
    this.oceanGroup.add(this.bayExtras.skylineGroup);
    this.bayExtras.routeDashes.forEach((d) => this.oceanGroup.add(d));
    this.oceanGroup.add(this.bayExtras.miniRaftMarker);
    this.oceanGroup.add(this.bayExtras.bobbingOarGroup);

    const mistTex = createSoftGlowTexture(
      'rgba(188, 215, 232, 0.36)',
      'rgba(135, 175, 200, 0.14)',
    );
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistTex,
          transparent: true,
          opacity: 0.42,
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

    // --- 2.5D SPRITE PLANES (0..5) WITH LOW envMapIntensity (0.22) SO IBL NEVER WASHES THEM OUT ---
    this.spritePlanes = {} as Record<SpriteSlotId, THREE.Mesh>;
    this.spriteMaterials = {} as Record<SpriteSlotId, THREE.MeshStandardMaterial>;

    for (const slot of [0, 1, 2, 3, 4, 5] as SpriteSlotId[]) {
      const mat = new THREE.MeshStandardMaterial({
        color: this.tintIndoorWarm.clone(),
        transparent: true,
        alphaTest: 0.06,
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.22,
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

    const shadowTex = createContactShadowTexture();
    this.contactShadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 1.05),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.set(0, -2.38, 0.05);
    this.scene.add(this.contactShadowMesh);

    // --- BEAT 1: 3D CONCRETE CHUNKS & BURSTING MORTAR DUST ---
    const debrisCount = 64;
    const debrisGeo = new THREE.DodecahedronGeometry(0.038, 0);
    const debrisMat = new THREE.MeshStandardMaterial({
      color: 0x8f877b,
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
        vx: -0.65 - rand() * 1.55,
        vy: 0.15 + rand() * 1.45,
        vz: 0.9 + rand() * 2.25,
        rx: (rand() - 0.5) * 12,
        ry: (rand() - 0.5) * 12,
        scale: 0.45 + rand() * 0.95,
        strikeIdx: i % SPOON_STRIKE_TIMES.length,
        delay: rand() * 0.04,
      });
    }
    this.scene.add(this.debrisMesh);

    const chipDustCount = 150;
    const chipDustPos = new Float32Array(chipDustCount * 3);
    this.chipDustBase = new Float32Array(chipDustCount * 4);
    for (let i = 0; i < chipDustCount; i++) {
      this.chipDustBase[i * 4 + 0] = -0.45 - rand() * 2.4;
      this.chipDustBase[i * 4 + 1] = -0.25 + rand() * 1.85;
      this.chipDustBase[i * 4 + 2] = 0.8 + rand() * 3.1;
      this.chipDustBase[i * 4 + 3] = i % SPOON_STRIKE_TIMES.length;
    }
    const chipDustGeo = new THREE.BufferGeometry();
    chipDustGeo.setAttribute('position', new THREE.BufferAttribute(chipDustPos, 3));
    const dustSpriteTex = createSoftGlowTexture(
      'rgba(232, 222, 204, 0.88)',
      'rgba(186, 175, 158, 0.25)',
    );
    this.chipDustPoints = new THREE.Points(
      chipDustGeo,
      new THREE.PointsMaterial({
        map: dustSpriteTex,
        size: 0.26,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      }),
    );
    this.scene.add(this.chipDustPoints);

    // --- AMBIENT FLOATING WARM DUST MOTES ---
    const moteCount = 120;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const s: DustSeed = {
        x: (rand() - 0.5) * 5.2,
        y: (rand() - 0.5) * 6.4,
        z: -1.4 + rand() * 3.8,
        speedY: 0.14 + rand() * 0.24,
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
        opacity: 0.72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    this.scene.add(this.ambientDustPoints);

    // --- BEAT 7: CARTOON WHITE WATER-SPLASH PARTICLES AROUND PADDLES ---
    const splashCount = 80;
    const splashPos = new Float32Array(splashCount * 3);
    for (let i = 0; i < splashCount; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      this.waterSplashSeeds.push({
        side,
        vx: side * (0.45 + rand() * 1.1),
        vy: 0.8 + rand() * 1.5,
        vz: 0.25 + rand() * 1.1,
        phaseOffset: rand(),
      });
    }
    const splashGeo = new THREE.BufferGeometry();
    splashGeo.setAttribute('position', new THREE.BufferAttribute(splashPos, 3));
    const splashTex = createSoftGlowTexture(
      'rgba(245, 252, 255, 0.96)',
      'rgba(180, 224, 244, 0.45)',
    );
    this.waterSplashPoints = new THREE.Points(
      splashGeo,
      new THREE.PointsMaterial({
        map: splashTex,
        color: 0xf0f9ff,
        size: 0.22,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
    );
    this.waterSplashPoints.visible = false;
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

    this.applySpriteBaseScale(slot);
    this.requestRender();
  }

  private getSpriteBaseDimensions(slot: SpriteSlotId): [number, number] {
    const aspect = this.spriteAspects[slot];
    const baseHeights: Record<SpriteSlotId, number> = {
      0: 4.55,
      1: 5.0,
      2: 4.95,
      3: 5.05,
      4: 4.85,
      5: 4.75,
    };
    const h = baseHeights[slot];
    return [h * aspect, h];
  }

  private applySpriteBaseScale(slot: SpriteSlotId, sx = 1, sy = 1): void {
    const [w, h] = this.getSpriteBaseDimensions(slot);
    this.spritePlanes[slot].scale.set(w * sx, h * sy, 1);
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
   * Deterministically updates all 8 cutaway diorama beats for timestamp `t` (0.0s .. 34.0s).
   */
  private applyTimelineState(t: number): void {
    const { scene: beat, localTime, progress } = getSceneAtTime(t);
    const camPose = evaluateCameraRig(t);
    const fog = this.scene.fog as THREE.FogExp2;

    // 1. Update Camera Pose
    this.camera.position.set(camPose.posX, camPose.posY, camPose.posZ);
    this.camera.lookAt(camPose.lookX, camPose.lookY, camPose.lookZ);
    this.camera.rotateZ(camPose.rollZ);
    if (Math.abs(this.camera.fov - camPose.fov) > 0.05) {
      this.camera.fov = camPose.fov;
      this.camera.updateProjectionMatrix();
    }

    // 2. Reset all stage layers
    for (const slot of [0, 1, 2, 3, 4, 5] as SpriteSlotId[]) {
      this.spritePlanes[slot].visible = false;
      this.spritePlanes[slot].rotation.set(0, 0, 0);
      this.spritePlanes[slot].position.set(0, 0, 0);
      this.applySpriteBaseScale(slot, 1, 1);
    }

    this.cellWallBackdrop.visible = false;
    this.cellFloorMesh.visible = false;
    this.cellSconce.visible = false;
    this.bedVentAlcove.visible = false;
    this.crackingWall.group.visible = false;
    this.prisonBarsGroup.visible = false;
    this.guardPlane.visible = false;
    this.questionBubbleSprite.visible = false;
    this.checkBubbleSprite.visible = false;
    this.ventRig.group.visible = false;
    this.pipeShaftRig.group.visible = false;
    this.climberPlane.visible = false;
    this.rooftopRig.group.visible = false;
    this.oceanGroup.visible = false;
    this.debrisMesh.visible = false;
    this.chipDustPoints.visible = false;
    this.contactShadowMesh.visible = false;
    this.ambientDustPoints.visible = false;
    this.waterSplashPoints.visible = false;
    this.guardSpotLight.intensity = 0;
    this.guardBeamMesh.visible = false;
    this.lanternLight.intensity = 0;
    (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0;
    this.interiorAmberLight.intensity = 0;

    // 3. Per-Beat High-Energy Choreography
    switch (beat.id) {
      case 'hook-excavation': {
        this.scene.background = this.bgInteriorWarm;
        fog.color.copy(this.bgInteriorWarm);
        fog.density = 0.032;

        this.cellWallBackdrop.visible = true;
        this.cellFloorMesh.visible = true;
        this.cellSconce.visible = true;
        this.crackingWall.group.visible = true;
        this.prisonBarsGroup.visible = true;
        this.prisonBarsGroup.position.set(-0.55 + progress * 0.25, 0.1, 2.35);

        // Animate 3D concrete wall grille visibly cracking wider across 0.0–3.5s
        const crack = evaluateExcavationCrackProgress(t);
        this.crackingWall.leftSlab.position.set(1.52 - crack * 0.18, 0.35 + crack * 0.08, -0.08);
        this.crackingWall.leftSlab.rotation.z = crack * 0.16;
        this.crackingWall.rightSlab.position.set(2.15 + crack * 0.22, 0.2 - crack * 0.1, -0.05);
        this.crackingWall.rightSlab.rotation.z = -crack * 0.18;
        this.crackingWall.grilleMesh.position.set(
          1.62 + crack * 0.22,
          0.48 - crack * 0.38,
          0.24 + crack * 0.25,
        );
        this.crackingWall.grilleMesh.rotation.set(crack * 0.28, -crack * 0.55, -crack * 0.42);
        this.crackingWall.darkCavity.scale.set(0.35 + crack * 0.95, 0.4 + crack * 0.78, 1);

        // Lively comic squash-and-stretch + energetic lunging recoil on 1.png!
        const s1 = this.spritePlanes[1];
        s1.visible = true;
        this.spriteMaterials[1].color.copy(this.tintIndoorWarm);
        const strike = evaluateSpoonStrikeImpulse(t);
        const lungeX = strike * 0.26 - Math.sin(t * 9.5) * 0.04;
        const squashX = 1 + strike * 0.12;
        const stretchY = 1 - strike * 0.095;
        this.applySpriteBaseScale(1, squashX, stretchY);
        s1.position.set(-0.08 + lungeX, -0.06 - strike * 0.06, 0.18);
        s1.rotation.z = -strike * 0.11 + 0.02;

        this.contactShadowMesh.visible = true;
        this.contactShadowMesh.position.set(-0.18, -2.36, 0.18);

        // Rich readable cutaway lighting with warm glowing wall bulb
        this.hemiLight.intensity = 1.08;
        this.keyMoonLight.color.setHex(0xdfe9f8);
        this.keyMoonLight.intensity = 1.55 + strike * 0.45;
        this.keyMoonLight.position.set(-2.4, 4.8, 6.2);
        this.rimLight.color.setHex(0xffb866);
        this.rimLight.intensity = 1.1;
        this.interiorAmberLight.position.set(-1.35, 2.2, 0.6);
        this.interiorAmberLight.intensity = 6.2;

        this.debrisMesh.visible = true;
        this.chipDustPoints.visible = true;
        this.updateSpoonDebrisAndDust(t);
        break;
      }

      case 'guard-patrol': {
        const patrol = evaluateGuardPatrolState(t);
        this.scene.background = this.bgInteriorWarm;
        fog.color.copy(this.bgInteriorWarm);
        fog.density = 0.036;

        this.cellWallBackdrop.visible = true;
        this.cellFloorMesh.visible = true;
        this.cellSconce.visible = true;
        this.prisonBarsGroup.visible = true;
        this.prisonBarsGroup.position.set(0.0, 0.1, 1.95);

        // Bed sprite (2.png) inside cutaway cell — dimmed in shadows so sweeping flashlight DRAMATICALLY lights it up!
        const s2 = this.spritePlanes[2];
        s2.visible = true;
        s2.position.set(0.22, -0.45, 0.15);
        this._tintA.copy(this.tintGuardShadow).lerp(this.tintGuardBeamLit, patrol.bedSpotLit);
        this.spriteMaterials[2].color.copy(this._tintA);

        // Animated hand-inked Cartoon Guard walking in corridor outside bars (framed inside 9:16)
        const visualGuardX = patrol.guardX + 0.48;
        this.guardPlane.visible = true;
        this.guardPlane.position.set(visualGuardX, -0.72 + patrol.bobY, 2.48);
        this.guardPlane.rotation.z = patrol.tiltZ;

        // '?' and '✓' comic speech bubbles popping cleanly above guard's cap
        if (patrol.questionBubble > 0.02) {
          this.questionBubbleSprite.visible = true;
          this.questionBubbleSprite.position.set(visualGuardX + 0.12, 1.05 + patrol.bobY, 2.68);
          this.questionBubbleSprite.scale.setScalar(0.92 * patrol.questionBubble);
        }
        if (patrol.checkBubble > 0.02) {
          this.checkBubbleSprite.visible = true;
          this.checkBubbleSprite.position.set(visualGuardX + 0.12, 1.05 + patrol.bobY, 2.68);
          this.checkBubbleSprite.scale.setScalar(0.95 * patrol.checkBubble);
        }

        // Sweeping flashlight originating right from the cartoon guard's hand and shining onto the bed!
        this.guardSpotLight.position.set(visualGuardX + 0.68, -0.52 + patrol.bobY, 2.52);
        this.guardSpotLight.target.position.set(patrol.flashlightAimX + 0.18, patrol.flashlightAimY, 0.15);
        this.guardSpotLight.target.updateMatrixWorld();
        this.guardSpotLight.intensity = 30 * patrol.flashlightIntensity;

        if (patrol.flashlightIntensity > 0.04) {
          this.guardBeamMesh.visible = true;
          this.guardBeamMesh.position.copy(this.guardSpotLight.position);
          this.guardBeamMesh.lookAt(this.guardSpotLight.target.position);
          (this.guardBeamMesh.material as THREE.MeshBasicMaterial).opacity =
            0.38 * patrol.flashlightIntensity;
        }

        // Balanced corridor + lantern ambient so hallway & cutaway cell stay readable
        this.hemiLight.intensity = 0.72;
        this.keyMoonLight.color.setHex(0xa8c4e5);
        this.keyMoonLight.intensity = 0.88;
        this.rimLight.color.setHex(0xffb566);
        this.rimLight.intensity = 0.6;
        this.interiorAmberLight.position.set(-1.35, 2.2, 0.2);
        this.interiorAmberLight.intensity = 3.2;

        const flicker = 0.9 + Math.sin(t * 17) * 0.08;
        this.lanternLight.position.set(1.35, -0.7, 0.95);
        this.lanternLight.intensity = 3.8 * flicker;
        this.lanternHaloSprite.position.set(1.32, -0.68, 0.25);
        (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0.42 * flicker;

        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.48);
        break;
      }

      case 'decoy-callouts': {
        this.scene.background = this.bgInteriorWarm;
        fog.color.copy(this.bgInteriorWarm);
        fog.density = 0.036;

        this.cellWallBackdrop.visible = true;
        this.cellFloorMesh.visible = true;
        this.cellSconce.visible = true;
        this.bedVentAlcove.visible = true; // Dark vent opening teased behind bed wall!
        this.prisonBarsGroup.visible = true;
        this.prisonBarsGroup.position.set(-0.45 - progress * 0.3, 0.15, 2.35);

        const s2 = this.spritePlanes[2];
        s2.visible = true;
        s2.position.set(0.05, -0.35, 0.15);
        this.spriteMaterials[2].color.copy(this.tintIndoorWarm);

        const flicker =
          1.0 + Math.sin(t * 14.3) * 0.12 + Math.cos(t * 28.5) * 0.07;

        this.hemiLight.intensity = 0.82;
        this.keyMoonLight.color.setHex(0xc8dcf5);
        this.keyMoonLight.intensity = 1.05;
        this.rimLight.color.setHex(0xffa94d);
        this.rimLight.intensity = 1.35 * flicker;
        this.interiorAmberLight.position.set(-1.35, 2.2, 0.4);
        this.interiorAmberLight.intensity = 4.6;

        this.lanternLight.position.set(1.2, -0.58, 1.15);
        this.lanternLight.intensity = 9.5 * flicker;
        this.lanternHaloSprite.position.set(1.18, -0.58, 0.26);
        this.lanternHaloSprite.scale.setScalar(2.45 * (0.95 + flicker * 0.06));
        (this.lanternHaloSprite.material as THREE.SpriteMaterial).opacity = 0.62;

        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.85);
        break;
      }

      case 'vent-crawl': {
        this.scene.background = this.bgVentWarm;
        fog.color.copy(this.bgVentWarm);
        fog.density = 0.04;

        this.cellWallBackdrop.visible = true;
        this.ventRig.group.visible = true;
        this.ventRig.group.rotation.y = (progress - 0.5) * 0.18;
        // Swinging loose hinged rusty vent grille
        this.ventRig.hingedGrillePivot.rotation.y =
          -1.05 + Math.sin(localTime * 3.4) * 0.22;

        // Bouncy squash-and-stretch crawling motion on 3.png
        const s3 = this.spritePlanes[3];
        s3.visible = true;
        this.spriteMaterials[3].color.copy(this.tintIndoorWarm);
        const crawlBounce = Math.sin(localTime * 7.2);
        this.applySpriteBaseScale(3, 1 + crawlBounce * 0.055, 1 - crawlBounce * 0.05);
        s3.position.set(0.06, 0.04 + Math.abs(crawlBounce) * 0.12, 0.25);
        s3.rotation.y = -0.1 + progress * 0.22;
        s3.rotation.z = crawlBounce * 0.045;

        this.hemiLight.intensity = 0.96;
        this.keyMoonLight.color.setHex(0xd8e6ff);
        this.keyMoonLight.intensity = 1.5;
        this.keyMoonLight.position.set(-1.5 + progress * 3.0, 3.8, 5.6);
        this.rimLight.color.setHex(0xffb562);
        this.rimLight.intensity = 1.25;
        this.interiorAmberLight.position.set(0.8, 1.4, 1.5);
        this.interiorAmberLight.intensity = 5.4;

        this.ambientDustPoints.visible = true;
        this.updateAmbientDust(t, 0.72);
        break;
      }

      case 'pipe-climb': {
        const climb = evaluatePipeClimbState(t);
        this.scene.background = this.bgInteriorWarm;
        fog.color.copy(this.bgInteriorWarm);
        fog.density = 0.028;

        this.pipeShaftRig.group.visible = true;
        // Animate spinning pressure valves & rising cartoon steam puffs
        this.pipeShaftRig.valveWheels.forEach((w, idx) => {
          w.rotation.z = localTime * (1.8 + idx * 0.4);
        });
        this.pipeShaftRig.steamSprites.forEach((sp, idx) => {
          const floorY = [3.6, 9.6, 15.6][Math.floor(idx / 3)];
          const localIdx = idx % 3;
          const phase = (localTime * 1.15 + localIdx * 0.33) % 1;
          sp.position.set(
            0.82 + phase * 0.65,
            floorY + 0.85 + phase * 2.1,
            -0.35 + phase * 0.35,
          );
          const sc = 0.45 + phase * 1.35;
          sp.scale.set(sc, sc, 1);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(phase * Math.PI) * 0.72;
        });

        // Procedural hand-inked climbing inmate scrambling rapidly upward!
        this.climberPlane.visible = true;
        const squash = 1 + Math.sin(localTime * 17) * 0.07;
        this.climberPlane.scale.set(squash, 1 / squash, 1);
        this.climberPlane.position.set(
          -0.28 + Math.sin(localTime * 8.5) * 0.14,
          climb.climbY + climb.hopOffset,
          0.15,
        );
        this.climberPlane.rotation.z = climb.wiggleZ;

        // Warm climbing amber sconce tracking vertically up the shaft
        this.hemiLight.intensity = 0.95;
        this.keyMoonLight.color.setHex(0xdce6f5);
        this.keyMoonLight.intensity = 1.35;
        this.keyMoonLight.position.set(-2.0, climb.climbY + 4.0, 5.5);
        this.rimLight.color.setHex(0xffb055);
        this.rimLight.intensity = 1.2;
        this.interiorAmberLight.position.set(0.9, climb.climbY + 1.2, 1.6);
        this.interiorAmberLight.intensity = 7.5;

        this.ambientDustPoints.visible = true;
        this.ambientDustPoints.position.y = climb.climbY;
        this.updateAmbientDust(t, 0.55);
        break;
      }

      case 'rooftop-raincoats': {
        const roof = evaluateRooftopState(t);
        this.scene.background = this.bgTwilightSky;
        fog.color.copy(this.bgTwilightSky);
        fog.density = 0.032;

        this.rooftopRig.group.visible = true;
        this.oceanGroup.visible = true;
        this.oceanMesh.position.y = -9.5;
        this.moonSprite.position.set(-1.25, 3.6, -12.5);
        this.lighthouseRig.group.visible = false;
        this.bayExtras.skylineGroup.visible = false;
        this.bayExtras.bobbingOarGroup.visible = false;
        this.bayExtras.routeDashes.forEach((d) => (d.visible = false));
        this.bayExtras.miniRaftMarker.visible = false;

        // Sweeping distant guard watchtower spotlights across the twilight sky
        this.rooftopRig.towerBeamL.rotation.set(0.08, 0.35 + Math.sin(localTime * 1.8) * 0.55, 0);
        this.rooftopRig.towerBeamR.rotation.set(0.08, -0.35 + Math.cos(localTime * 1.5) * 0.55, 0);

        // Comic inflation puff animation around raincoat crafting
        this.rooftopRig.inflationPuffs.forEach((sp, i) => {
          const p = (localTime * 1.7 + i * 0.18) % 1;
          sp.visible = roof.drainpipeSwoop < 0.15;
          sp.position.y = -1.1 + p * 1.35;
          const sc = 0.35 + Math.sin(p * Math.PI) * 0.85;
          sp.scale.set(sc, sc, 1);
          (sp.material as THREE.SpriteMaterial).opacity = Math.sin(p * Math.PI) * 0.52;
        });

        // 5.png spyglass lookout pops in with spring overshoot & lively bobbing!
        const s5 = this.spritePlanes[5];
        s5.visible = true;
        this.spriteMaterials[5].color.copy(this.tintOutdoorMoon);
        const pop = easeOutBack(Math.min(1, localTime / 0.38));
        const bob = Math.sin(localTime * 5.8) * 0.09;
        this.applySpriteBaseScale(5, pop * (1 + bob * 0.35), pop * (1 - bob * 0.25));
        s5.position.set(
          0.12 + roof.drainpipeSwoop * 0.95,
          0.02 + bob - roof.drainpipeSwoop * 4.2,
          0.42,
        );
        s5.rotation.z = Math.sin(localTime * 3.1) * 0.05;

        this.hemiLight.intensity = 1.05;
        this.keyMoonLight.color.setHex(0xcbe2ff);
        this.keyMoonLight.intensity = 1.75;
        this.keyMoonLight.position.set(-2.8, 5.6, 5.5);
        this.rimLight.color.setHex(0x7cc8f0);
        this.rimLight.intensity = 1.1;
        break;
      }

      case 'bay-route-map': {
        const bay = evaluateBayRouteMapState(t);
        this.scene.background = this.bgTwilightSky;
        fog.color.copy(this.bgTwilightSky);
        fog.density = 0.026;

        this.oceanGroup.visible = true;
        this.oceanMesh.position.y = -1.32;
        this.lighthouseRig.group.visible = true;
        this.bayExtras.skylineGroup.visible = true;
        this.bayExtras.bobbingOarGroup.visible = false;
        this.updateOceanWaves(t);

        // 4.png raincoat raft paddles energetically with lively comic rowing sway!
        const s4 = this.spritePlanes[4];
        s4.visible = true;
        this.spriteMaterials[4].color.copy(this.tintOutdoorMoon);
        const rowCycle = Math.sin(localTime * 6.8);
        const heave = Math.sin(t * 2.5) * 0.16 + Math.abs(rowCycle) * 0.08;
        const roll = rowCycle * 0.11;
        // Shrink smoothly during semi-aerial map pullback so it sits organically on the bay!
        const mapScale = 1 - bay.aerialPull * 0.56;
        this.applySpriteBaseScale(
          4,
          mapScale * (1 + rowCycle * 0.045),
          mapScale * (1 - rowCycle * 0.035),
        );
        s4.position.set(
          Math.sin(t * 1.2) * 0.16 - bay.aerialPull * 0.65,
          -0.28 + heave - bay.aerialPull * 0.45,
          0.45 - bay.aerialPull * 2.1,
        );
        s4.rotation.set(Math.cos(t * 2.5) * 0.05 - bay.aerialPull * 0.25, 0, roll);

        // Cartoon white water-splash particle bursts around paddles
        this.waterSplashPoints.visible = bay.aerialPull < 0.75;
        this.updateWaterSplashes(t, s4.position.x, s4.position.y - 0.65, s4.position.z + 0.35);

        // Animated glowing dashed red escape route line drawing across water (28.0–30.5s)
        const totalDashes = this.bayExtras.routeDashes.length;
        const activeDashes = Math.floor(bay.routeProgress * totalDashes);
        this.bayExtras.routeDashes.forEach((d, idx) => {
          d.visible = bay.routeProgress > 0.02 && idx <= activeDashes;
        });

        if (bay.routeProgress > 0.05) {
          const markerIdx = Math.min(totalDashes - 1, activeDashes);
          const refDash = this.bayExtras.routeDashes[markerIdx];
          this.bayExtras.miniRaftMarker.visible = true;
          this.bayExtras.miniRaftMarker.position.set(
            refDash.position.x,
            refDash.position.y + 0.22,
            refDash.position.z,
          );
          const pulse = 1 + Math.sin(t * 12) * 0.22;
          this.bayExtras.miniRaftMarker.scale.setScalar(pulse);
        } else {
          this.bayExtras.miniRaftMarker.visible = false;
        }

        // Rotating lighthouse searchlight beam
        const beamAngle = Math.sin(localTime * 1.5 - 0.6) * 0.95;
        this.lighthouseRig.beamPivot.rotation.set(0.06, beamAngle, 0);
        (this.lighthouseRig.beamMesh.material as THREE.MeshBasicMaterial).opacity = 0.55;

        this.seaMistSprites.forEach((sp, i) => {
          const dir = i % 2 === 0 ? 1 : -1;
          sp.position.x = (((i * 1.65 + localTime * 0.45 * dir) % 9.0) + 9.0) % 9.0 - 4.5;
          (sp.material as THREE.SpriteMaterial).opacity =
            (0.32 + 0.12 * Math.sin(t * 1.2 + i)) * (1 - bay.aerialPull * 0.55);
        });

        this.hemiLight.intensity = 1.05;
        this.keyMoonLight.color.setHex(0xcbe4ff);
        this.keyMoonLight.intensity = 1.8;
        this.keyMoonLight.position.set(-2.5, 5.5, 5.2);
        this.rimLight.color.setHex(0x68d4ea);
        this.rimLight.intensity = 1.1;
        break;
      }

      case 'unsolved-finale': {
        const finale = evaluateFinaleState(t);
        this.scene.background = this.bgFinaleNight;
        fog.color.copy(this.bgFinaleNight);
        fog.density = 0.036;

        this.oceanGroup.visible = true;
        this.lighthouseRig.group.visible = true;
        this.bayExtras.skylineGroup.visible = false;
        this.bayExtras.routeDashes.forEach((d) => (d.visible = false));
        this.bayExtras.miniRaftMarker.visible = false;
        this.updateOceanWaves(t);

        const freezeT = finale.searchlightFrozen ? 1.55 : localTime;
        const beamAngle = -0.5 + Math.sin(freezeT * 1.65) * 0.65;
        this.lighthouseRig.beamPivot.rotation.set(0.04, beamAngle, 0);
        (this.lighthouseRig.beamMesh.material as THREE.MeshBasicMaterial).opacity =
          finale.searchlightFrozen ? 0.64 : 0.48;

        if (finale.phase === 'empty-bay') {
          // 30.5–31.7s: Empty swirling waves with a single bobbing 3D wooden oar
          this.oceanMesh.position.y = -1.2;
          this.bayExtras.bobbingOarGroup.visible = true;
          this.bayExtras.bobbingOarGroup.position.set(
            Math.sin(localTime * 1.8) * 0.25,
            -0.98 + Math.sin(localTime * 3.1) * 0.14,
            1.1,
          );
          this.bayExtras.bobbingOarGroup.rotation.set(
            Math.cos(localTime * 2.6) * 0.18,
            0.45 + Math.sin(localTime * 1.1) * 0.25,
            Math.sin(localTime * 2.9) * 0.22,
          );
        } else {
          // 31.7–34.0s: Whip-cut to 0.png smirking inmate (boots unclipped!) + seamless loop wall tease
          this.oceanMesh.position.y = -2.55;
          this.bayExtras.bobbingOarGroup.visible = false;

          const s0 = this.spritePlanes[0];
          s0.visible = true;
          this.spriteMaterials[0].color.copy(this.tintFinaleSpot);
          s0.position.set(0, 0.24, 0.48);
          const afterCut = Math.max(0, localTime - 1.2);
          s0.rotation.y = Math.sin(Math.min(0.65, afterCut) * 1.8) * 0.045;

          // On final 0.45s seamless loop whip, reveal stone masonry backdrop to match 0.0s!
          if (finale.loopWhipProgress > 0.15) {
            this.cellWallBackdrop.visible = true;
            this.cellWallBackdrop.position.set(0, 0.3, -2.55 + finale.loopWhipProgress * 1.2);
          }
        }

        this.hemiLight.intensity = 0.88;
        this.keyMoonLight.color.setHex(0xe8f2ff);
        this.keyMoonLight.intensity = 1.9;
        this.keyMoonLight.position.set(0.4, 4.6, 6.2);
        this.rimLight.color.setHex(0xffbe74);
        this.rimLight.intensity = 1.25;

        this.ambientDustPoints.visible = true;
        this.ambientDustPoints.position.y = 0;
        this.updateAmbientDust(finale.searchlightFrozen ? 32.05 : t, 0.62);
        break;
      }
    }

    // Reset ambientDust Y offset when outside Beat 5
    if (beat.id !== 'pipe-climb') {
      this.ambientDustPoints.position.y = 0;
    }
  }

  private updateSpoonDebrisAndDust(t: number): void {
    const impactX = 1.44;
    const impactY = 0.62;
    const impactZ = 0.28;
    const gravity = -5.8;

    for (let i = 0; i < this.debrisSeeds.length; i++) {
      const s = this.debrisSeeds[i];
      const hitT = SPOON_STRIKE_TIMES[s.strikeIdx] + s.delay;
      const age = t - hitT;
      if (age < 0 || age > 1.2) {
        this._scale.setScalar(0.0001);
        this._pos.set(0, -20, 0);
      } else {
        const fade = age > 0.78 ? Math.max(0, 1 - (age - 0.78) / 0.42) : 1;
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

    const attr = this.chipDustPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = arr.length / 3;
    for (let i = 0; i < count; i++) {
      const vx = this.chipDustBase[i * 4 + 0];
      const vy = this.chipDustBase[i * 4 + 1];
      const vz = this.chipDustBase[i * 4 + 2];
      const hitT = SPOON_STRIKE_TIMES[this.chipDustBase[i * 4 + 3]];
      const age = t - hitT;
      if (age < 0 || age > 1.25) {
        arr[i * 3 + 0] = 0;
        arr[i * 3 + 1] = -30;
        arr[i * 3 + 2] = 0;
      } else {
        const drag = 1 - Math.exp(-age * 2.2);
        arr[i * 3 + 0] = impactX + vx * drag * 1.12;
        arr[i * 3 + 1] = impactY + vy * drag * 0.85 - age * 0.4;
        arr[i * 3 + 2] = impactZ + vz * drag * 1.15;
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

  private updateWaterSplashes(t: number, originX: number, originY: number, originZ: number): void {
    const attr = this.waterSplashPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const g = -5.2;
    for (let i = 0; i < this.waterSplashSeeds.length; i++) {
      const s = this.waterSplashSeeds[i];
      const age = ((t * 1.9 + s.phaseOffset) % 1) * 0.75;
      arr[i * 3 + 0] = originX + s.side * 0.95 + s.vx * age;
      arr[i * 3 + 1] = originY + s.vy * age + 0.5 * g * age * age;
      arr[i * 3 + 2] = originZ + s.vz * age;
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
      const wave1 = Math.sin(bx * 0.72 + t * 2.6) * 0.25;
      const wave2 = Math.cos(bz * 0.85 - t * 2.1) * 0.22;
      const wave3 = Math.sin((bx + bz) * 1.25 + t * 3.3) * 0.12;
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

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Capacitor } from '@capacitor/core';

import { buildProceduralDeskDiorama } from './scene/DeskDioramaBuilder.js';
import { buildCoasterTrack } from './scene/CoasterTrackBuilder.js';
import { buildMicroKart } from './scene/MicroKartBuilder.js';
import { buildGhostKart } from './scene/GhostKart.js';
import { buildGoldenHourAtmosphere } from './scene/GoldenHourAtmosphere.js';
import { buildRoomEnvironment } from './scene/RoomEnvironmentBuilder.js';
import { WorldManager } from './scene/WorldManager.js';
import { createWebAudioSynth } from './audio/WebAudioSynth.js';

import { saveManager } from './game/SaveManager.js';
import { GhostManager } from './game/GhostManager.js';
import { achievementManager } from './game/AchievementManager.js';
import { challengeManager } from './game/ChallengeManager.js';
import { progressionManager } from './game/ProgressionManager.js';
import { RaceManager } from './game/RaceManager.js';
import { vehicleManager } from './vehicles/VehicleManager.js';
import { getLevelDefinition } from './levels/LevelCatalog.js';
import { getSurfacePhysics } from './physics/SurfacePhysics.js';

import { MainMenu } from './ui/MainMenu.js';
import { WorldSelect } from './ui/WorldSelect.js';
import { GarageScreen } from './ui/GarageScreen.js';
import { PauseMenu } from './ui/PauseMenu.js';
import { ResultsScreen } from './ui/ResultsScreen.js';
import { SettingsModal } from './ui/SettingsModal.js';
import { ChallengesModal } from './ui/ChallengesModal.js';
import { AchievementsModal } from './ui/AchievementsModal.js';
import { DeveloperToolsModal } from './ui/DeveloperToolsModal.js';

async function initApp() {
  const container = document.getElementById('canvas-container');
  const screensRoot = document.getElementById('ui-screens-root');
  const modalsRoot = document.getElementById('ui-modals-root');

  const capacitorPlatform = Capacitor.getPlatform();
  const isAndroidNative = capacitorPlatform === 'android';
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const isNarrowViewport = window.matchMedia?.('(max-width: 768px)').matches ?? false;
  const isAndroidDevice = /Android/i.test(navigator.userAgent);
  const isMobileDevice = isAndroidNative || isCoarsePointer || isNarrowViewport || isAndroidDevice;

  if (isAndroidNative) {
    document.documentElement.classList.add('capacitor-android');
  }

  const urlParams = new URLSearchParams(window.location.search);
  const isScreenshotMode = urlParams.get('screenshot') === '1';
  const worldAliases = {
    desk: 'desk',
    bedroom: 'bedroom',
    living: 'living',
    'living-room': 'living',
    kitchen: 'kitchen',
    wholeHouse: 'wholeHouse',
    'whole-house': 'wholeHouse',
  };
  const urlWorld = urlParams.get('world') ? (worldAliases[urlParams.get('world')] || 'desk') : null;
  const initialLevelId = urlWorld || saveManager.getData().progression?.lastPlayedLevel || 'desk';

  function triggerHaptic(ms = 10) {
    try {
      if (saveManager.getSettings().vibrationEnabled && navigator.vibrate) {
        navigator.vibrate(ms);
      }
    } catch (_e) {
      // Ignore vibration errors
    }
  }

  // -------------------------------------------------------------------------
  // 1. THREE.JS SCENE, RENDERER & ACES + HARDWARE-DEPTH BOKEH + BLOOM
  // -------------------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x181312);
  scene.fog = new THREE.FogExp2(0x181312, 0.018);

  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.0018, 14.0);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.77;
  container.appendChild(renderer.domElement);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.08;

  const composer = new EffectComposer(renderer);
  const rtSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  composer.renderTarget1.depthTexture = new THREE.DepthTexture(rtSize.x, rtSize.y, THREE.FloatType);
  composer.renderTarget2.depthTexture = new THREE.DepthTexture(rtSize.x, rtSize.y, THREE.FloatType);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bokehPass = new BokehPass(scene, camera, {
    focus: 0.12,
    aperture: 0.0065 * 0.35,
    maxblur: 0.0045 * 0.35,
  });
  const unusedDepthTarget = bokehPass._renderTargetDepth || bokehPass.renderTargetDepth;
  if (unusedDepthTarget) unusedDepthTarget.dispose();
  bokehPass.setSize = function (width, height) {
    this.materialBokeh.uniforms['aspect'].value = width / height;
  };
  bokehPass.materialBokeh.defines.DEPTH_PACKING = 0;
  bokehPass.materialBokeh.fragmentShader = /* glsl */ `
    #include <common>
    varying vec2 vUv;
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float maxblur;
    uniform float aperture;
    uniform float nearClip;
    uniform float farClip;
    uniform float focus;
    uniform float aspect;
    #include <packing>

    float getDepth( const in vec2 screenPosition ) {
      return texture2D( tDepth, screenPosition ).x;
    }

    float getViewZ( const in float depth ) {
      #if PERSPECTIVE_CAMERA == 1
        return perspectiveDepthToViewZ( depth, nearClip, farClip );
      #else
        return orthographicDepthToViewZ( depth, nearClip, farClip );
      #endif
    }

    void main() {
      vec2 aspectcorrect = vec2( 1.0, aspect );
      float viewZ = getViewZ( getDepth( vUv ) );
      float rawFactor = focus + viewZ;
      float deadzone = max( 0.011, focus * 0.095 );
      float absDiff = max( 0.0, abs( rawFactor ) - deadzone );
      float normScale = 1.0 / max( 0.22, focus * 1.15 );
      float signedFactor = sign( rawFactor ) * absDiff * ( 0.42 + 0.16 * normScale );
      vec2 dofblur = vec2( clamp( signedFactor * aperture, -maxblur, maxblur ) );
      vec2 radius = dofblur * aspectcorrect;

      vec4 col = texture2D( tColor, vUv );
      float centerBlurMag = abs( dofblur.x );
      if ( centerBlurMag < 0.00020 ) {
        gl_FragColor = vec4( col.rgb, 1.0 );
        return;
      }

      float ign = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
      float thetaJitter = ( ign - 0.5 ) * 0.45;
      float cj = cos( thetaJitter );
      float sj = sin( thetaJitter );
      mat2 rotMat = mat2( cj, -sj, sj, cj );

      vec4 acc = col;
      float totalWeight = 1.0;
      for ( int i = 1; i <= 32; i++ ) {
        float fi = float( i );
        float r = sqrt( fi / 32.5 );
        float theta = fi * 2.39996323;
        vec2 offset = rotMat * ( vec2( cos( theta ), sin( theta ) ) * r );
        vec2 sampleUv = vUv + offset * radius;
        float sampleViewZ = getViewZ( getDepth( sampleUv ) );
        float sampleDiff = max( 0.0, abs( focus + sampleViewZ ) - deadzone );
        float fgReject = ( sampleViewZ > viewZ + 0.006 )
          ? smoothstep( 0.0, max( 0.008, absDiff * 0.55 ), sampleDiff )
          : 1.0;
        float w = ( 1.0 - 0.26 * r * r ) * fgReject;
        acc += texture2D( tColor, sampleUv ) * w;
        totalWeight += w;
      }

      gl_FragColor = vec4( acc.rgb / totalWeight, 1.0 );
    }
  `;
  bokehPass.materialBokeh.needsUpdate = true;
  composer.addPass(bokehPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.06,
    0.22,
    1.15
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const fxaaPass = new ShaderPass(FXAAShader);
  const drawSize = renderer.getDrawingBufferSize(new THREE.Vector2());
  fxaaPass.material.uniforms['resolution'].value.set(1.0 / drawSize.x, 1.0 / drawSize.y);
  composer.addPass(fxaaPass);

  const orbitControls = new OrbitControls(camera, renderer.domElement);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.06;
  orbitControls.minDistance = 0.004;
  orbitControls.maxDistance = 3.2;
  orbitControls.enabled = false;

  // -------------------------------------------------------------------------
  // 2. BASE DESK BUNDLE + AUDIO + PLAYER & GHOST KARTS
  // -------------------------------------------------------------------------
  const [manifestRes, splineRes] = await Promise.all([
    fetch('/assets/data/desk_manifest.json'),
    fetch('/assets/data/track_spline.json'),
  ]);
  const baseManifest = await manifestRes.json();
  const baseSplineData = await splineRes.json();

  const devSettings = {
    sunIntensity: 0.0,
    sunbeamIntensity: 0.0,
    lampIntensity: 1.15,
    trackGlowIntensity: 1.0,
    micGlowIntensity: 0.85,
    bloomStrength: 0.06,
    dofStrength: 0.35,
    toneMappingExposure: 0.77,
    showDustMotes: false,
    splineDebug: false,
  };

  const atmosphere = buildGoldenHourAtmosphere(scene);
  const diorama = buildProceduralDeskDiorama(baseManifest);
  scene.add(diorama.root);
  if (diorama.nightGlowGroup) scene.add(diorama.nightGlowGroup);

  const roomEnv = buildRoomEnvironment(scene, devSettings);
  scene.add(roomEnv.roomRoot);

  const coasterTrack = buildCoasterTrack(baseSplineData);
  scene.add(coasterTrack.trackGroup);
  if (coasterTrack.underTrackLedGroup) scene.add(coasterTrack.underTrackLedGroup);
  scene.add(coasterTrack.debugGroup);
  coasterTrack.debugGroup.visible = false;

  const initialVehicleProfile = vehicleManager.getActiveProfile();
  const microKart = buildMicroKart({
    isOpponent: false,
    vehicleProfile: initialVehicleProfile,
  });
  microKart.kartRoot.scale.setScalar(0.38);
  scene.add(microKart.kartRoot);
  scene.add(microKart.skidPoints);

  const sparkScene = new THREE.Scene();
  sparkScene.add(microKart.sparkPoints);

  const ghostKart = buildGhostKart();
  ghostKart.setScale(0.38);
  scene.add(ghostKart.ghostRoot);

  const audioSynth = createWebAudioSynth();
  audioSynth.preload?.().catch(() => {});

  const ghostManager = new GhostManager({
    enabled: Boolean(saveManager.getSettings().ghostEnabled),
  });

  // Post-Bokeh spark overlay hook
  const renderBokehFullscreenQuad = (pass, rendererArg, mat) => {
    const fsQuad = pass._fsQuad || pass.fsQuad;
    if (fsQuad) {
      fsQuad.material = mat;
      fsQuad.render(rendererArg);
    } else if (pass.quad2 && pass.scene2 && pass.camera2) {
      pass.quad2.material = mat;
      rendererArg.render(pass.scene2, pass.camera2);
    }
  };
  bokehPass.render = function (rendererArg, writeBuffer, readBuffer) {
    this.uniforms['tColor'].value = readBuffer.texture;
    this.uniforms['tDepth'].value = readBuffer.depthTexture;
    this.uniforms['nearClip'].value = this.camera.near;
    this.uniforms['farClip'].value = this.camera.far;
    if (this.renderToScreen) {
      rendererArg.setRenderTarget(null);
      renderBokehFullscreenQuad(this, rendererArg, this.materialBokeh);
    } else {
      rendererArg.setRenderTarget(writeBuffer);
      if (this.clear) rendererArg.clear();
      renderBokehFullscreenQuad(this, rendererArg, this.materialBokeh);
    }
    if (microKart?.sparkPoints?.visible) {
      const sMat = microKart.sparkPoints.material;
      if (sMat?.uniforms) {
        sMat.uniforms.tSceneDepth.value = readBuffer.depthTexture;
        sMat.uniforms.uNearClip.value = this.camera.near;
        sMat.uniforms.uFarClip.value = this.camera.far;
        sMat.uniforms.uFocus.value = this.uniforms['focus'].value;
        sMat.uniforms.uAperture.value = this.uniforms['aperture'].value;
        sMat.uniforms.uMaxBlur.value = this.uniforms['maxblur'].value;
        sMat.uniforms.uResolution.value.set(readBuffer.width, readBuffer.height);
      }
      const prevAutoClear = rendererArg.autoClear;
      rendererArg.autoClear = false;
      rendererArg.render(sparkScene, this.camera);
      rendererArg.autoClear = prevAutoClear;
    }
  };

  // Optional Hybrid GLB loading for Desk showcase
  const gltfLoader = new GLTFLoader();
  const loadedGlbStatus = { desk: false, track: false, kart: false, room: false };
  const loadingGlbInProgress = { desk: false, track: false, kart: false, room: false };
  const glbContainerGroup = new THREE.Group();
  glbContainerGroup.name = 'LoadedGLBAssetsGroup';
  scene.add(glbContainerGroup);

  function tryLoadGlbAsset(fileName, key, onLoaded) {
    if (loadedGlbStatus[key] || loadingGlbInProgress[key]) return;
    loadingGlbInProgress[key] = true;
    const urls = [
      `/assets/models/${fileName}`,
      `/api/gstatic-models/${fileName}`,
      `https://www.gstatic.com/aistudio/starter-apps/desk-racer/models/${fileName}`,
    ];
    const next = (idx) => {
      if (idx >= urls.length) {
        loadingGlbInProgress[key] = false;
        return;
      }
      gltfLoader.load(
        urls[idx],
        (gltf) => {
          loadingGlbInProgress[key] = false;
          loadedGlbStatus[key] = true;
          gltf.scene.traverse((c) => {
            if (c.isMesh) {
              c.castShadow = key !== 'room' && key !== 'kart';
              c.receiveShadow = key !== 'kart';
            }
          });
          try {
            onLoaded(gltf.scene);
          } catch (_e) {
            // Ignore partial calibration errors
          }
          atmosphere.requestShadowMapUpdate?.();
        },
        undefined,
        () => next(idx + 1)
      );
    };
    next(0);
  }

  function loadDeskGlbs() {
    tryLoadGlbAsset('desk_props.glb', 'desk', (glbScene) => {
      diorama.calibrateDeskPropsGlb?.(glbScene);
      diorama.updateLightingMaterials?.(devSettings.sunIntensity, devSettings.lampIntensity);
      diorama.root.visible = false;
      glbContainerGroup.add(glbScene);
    });
    tryLoadGlbAsset('track_coaster.glb', 'track', (glbScene) => {
      coasterTrack.calibrateTrackCoasterGlb?.(glbScene);
      coasterTrack.trackGroup.visible = false;
      glbContainerGroup.add(glbScene);
    });
    tryLoadGlbAsset('kart_1to87.glb', 'kart', (glbScene) => {
      microKart.attachGlbKart?.(glbScene);
      ghostKart.attachGlbKart?.(glbScene);
      microKart.applyVehicleProfile?.(vehicleManager.getActiveProfile());
    });
    tryLoadGlbAsset('room_environment.glb', 'room', (glbScene) => {
      roomEnv.calibrateRoomEnvironmentGlb?.(glbScene);
      roomEnv.updateRoomLighting?.(devSettings.sunIntensity, devSettings.lampIntensity);
      roomEnv.proceduralRoomGroup.visible = false;
      glbContainerGroup.add(glbScene);
    });
  }

  // -------------------------------------------------------------------------
  // 3. WORLD MANAGER, RACE MANAGER & ACTIVE TRACK STATE
  // -------------------------------------------------------------------------
  const worldManager = new WorldManager({
    scene,
    deskBundle: {
      diorama,
      roomEnv,
      coasterTrack,
      baseSplineData,
      baseManifest,
    },
    playerKart: microKart,
    achievementMgr: achievementManager,
    audioSynth,
    settings: {
      ...devSettings,
      ...saveManager.getSettings(),
    },
  });

  const raceManager = new RaceManager({
    audioSynth,
    achievementMgr: achievementManager,
    progressionMgr: progressionManager,
  });

  let activeWorldBundle = null;
  let activeCameraMode = 1; // 1..4 during race, or 'menu_hero' | 'garage_turntable'
  let preferredRaceCam = 1;
  let uiState = 'menu'; // 'menu' | 'worlds' | 'garage' | 'race' | 'paused' | 'results'
  let camShakeTimer = 0.0;
  let camShakeIntensity = 0.0;
  let garageSpinYaw = 0.45;
  let lapSplitTimeout = null;
  let stuntBannerTimeout = null;
  let eventBannerTimeout = null;
  let wrongWayAudioCooldown = 0;

  // -------------------------------------------------------------------------
  // 4. DOM REFERENCES & 2D RETINA MINIMAP + SPEEDOMETER
  // -------------------------------------------------------------------------
  const visorOverlay = document.getElementById('helmet-visor-overlay');
  const hudCornerVignette = document.getElementById('hud-corner-vignette');
  const hudRoot = document.getElementById('hud-root');
  const hudBottomBar = document.querySelector('.hud-bottom-bar');
  const elF1Countdown = document.getElementById('hud-f1-countdown');
  const elF1Num = document.getElementById('hud-f1-num');
  const f1LedEls = [0, 1, 2, 3, 4].map((i) => document.getElementById(`f1-light-${i}`));

  const elPosBadge = document.getElementById('hud-pos-badge');
  const elPosNum = document.getElementById('hud-pos-num');
  const elSurfacePill = document.getElementById('hud-surface-pill');
  const elCpPill = document.getElementById('hud-cp-pill');
  const elColCount = document.getElementById('hud-col-count');
  const elWrongWayBanner = document.getElementById('hud-wrongway-banner');
  const elWrongWayText = document.getElementById('hud-wrongway-text');
  const btnHudRecover = document.getElementById('btn-hud-recover');
  const elStuntBanner = document.getElementById('hud-stunt-banner');
  const elStuntText = document.getElementById('hud-stunt-text');
  const elStuntCombo = document.getElementById('hud-stunt-combo');
  const elEventBanner = document.getElementById('hud-event-banner');
  const elStuntScoreVal = document.getElementById('hud-stunt-score-val');
  const elBoostPct = document.getElementById('hud-boost-pct');
  const elBoostFill = document.getElementById('hud-boost-fill');

  const elScaleSpeed = document.getElementById('hud-scale-speed');
  const elLapCurr = document.getElementById('hud-lap-curr');
  const elLapTimer = document.getElementById('hud-lap-timer');
  const elGhostRow = document.getElementById('hud-ghost-row');
  const elGhostTime = document.getElementById('hud-ghost-time');
  const elGhostDelta = document.getElementById('hud-ghost-delta');
  const elLapSplit = document.getElementById('hud-lap-split');
  const elVisorInline = document.getElementById('visor-telem-inline');
  const lapDigitEls = [0, 1, 2, 3, 4, 5].map((i) => document.getElementById(`lap-d${i}`));

  const btnMuteSound = document.getElementById('btn-mute-sound');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnHudPause = document.getElementById('btn-hud-pause');
  const btnHudDev = document.getElementById('btn-hud-dev');
  const hudBrandLogo = document.getElementById('hud-brand-logo');
  const camButtons = document.querySelectorAll('.cam-pill');

  // Speedometer SVG build
  const ticksGroup = document.getElementById('speedo-ticks-group');
  const speedoCasing = document.getElementById('speedo-bar-casing');
  const speedoSegEls = [];
  const SPEEDO_SEG_COLORS = [
    '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#f6feff',
    '#e8fcff', '#d4f9ff', '#bcf5ff', '#a0f1ff', '#82ecff', '#62e7ff',
    '#44e3ff', '#28dfff', '#12dcff', '#00d9ff', '#00e4ff', '#00f0ff',
  ];
  if (ticksGroup) {
    const kx = 66.0, ky = 36.0, ux = 7.2, uy = -10.8, vx = 16.4, vy = -2.25, wx = 10.5, wy = 11.2;
    if (speedoCasing) {
      speedoCasing.setAttribute(
        'points',
        `${(kx - 6.28 * ux - 2.4).toFixed(1)},${(ky - 6.28 * uy + 2.2).toFixed(1)} ` +
          `${(kx - 1.6).toFixed(1)},${(ky - 2.8).toFixed(1)} ` +
          `${(kx + 12.22 * vx + 2.8).toFixed(1)},${(ky + 12.22 * vy - 2.6).toFixed(1)} ` +
          `${(kx + 12.22 * vx + wx + 3.2).toFixed(1)},${(ky + 12.22 * vy + wy + 2.2).toFixed(1)} ` +
          `${(kx + wx + 2.0).toFixed(1)},${(ky + wy + 2.4).toFixed(1)} ` +
          `${(kx - 6.28 * ux + wx + 0.4).toFixed(1)},${(ky - 6.28 * uy + wy + 2.8).toFixed(1)}`
      );
    }
    let svgMarkup = '';
    const pad = 0.13;
    for (let s = 0; s < 6; s++) {
      const p0x = kx - (6 - (s + pad)) * ux, p0y = ky - (6 - (s + pad)) * uy;
      const p1x = kx - (6 - (s + 1 - pad)) * ux, p1y = ky - (6 - (s + 1 - pad)) * uy;
      svgMarkup += `<polygon id="speedo-seg-${s}" class="speedo-seg" points="${p0x.toFixed(1)},${p0y.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${(p1x + wx).toFixed(1)},${(p1y + wy).toFixed(1)} ${(p0x + wx).toFixed(1)},${(p0y + wy).toFixed(1)}" />`;
    }
    for (let t = 0; t < 12; t++) {
      const p0x = kx + (t + pad) * vx, p0y = ky + (t + pad) * vy;
      const p1x = kx + (t + 1 - pad) * vx, p1y = ky + (t + 1 - pad) * vy;
      svgMarkup += `<polygon id="speedo-seg-${6 + t}" class="speedo-seg" points="${p0x.toFixed(1)},${p0y.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${(p1x + wx).toFixed(1)},${(p1y + wy).toFixed(1)} ${(p0x + wx).toFixed(1)},${(p0y + wy).toFixed(1)}" />`;
    }
    ticksGroup.innerHTML = svgMarkup;
    for (let i = 0; i < 18; i++) speedoSegEls.push(document.getElementById(`speedo-seg-${i}`));
  }

  // Minimap dynamic builder (re-bakes offscreen ribbon cleanly whenever switching levels!)
  const radarCanvas = document.getElementById('minimap-canvas');
  const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;
  let radarBgCanvas = null;
  let mapMinimapX = (x) => x;
  let mapMinimapY = (_x, _y, z) => z;

  function rebuildMinimap(splineData) {
    if (!radarCanvas) return;
    radarBgCanvas = document.createElement('canvas');
    radarBgCanvas.width = radarCanvas.width;
    radarBgCanvas.height = radarCanvas.height;
    const bgCtx = radarBgCanvas.getContext('2d');
    const w = radarBgCanvas.width;
    const h = radarBgCanvas.height;
    const pts = splineData.samples;
    const nPts = pts.length;

    const projX = (x, y, z) => x - y * 0.34 + z * 0.08;
    const projY = (_x, y, z) => z * 1.06 - y * 1.42;
    let minPX = Infinity, maxPX = -Infinity, minPY = Infinity, maxPY = -Infinity;
    for (let i = 0; i < nPts; i++) {
      const p = pts[i].position;
      const px = projX(p[0], p[1], p[2]);
      const py = projY(p[0], p[1], p[2]);
      if (px < minPX) minPX = px;
      if (px > maxPX) maxPX = px;
      if (py < minPY) minPY = py;
      if (py > maxPY) maxPY = py;
    }
    const padX = 46, padY = 40;
    const spanX = Math.max(1e-4, maxPX - minPX);
    const spanY = Math.max(1e-4, maxPY - minPY);
    const scale = Math.min((w - padX * 2) / spanX, (h - padY * 2) / spanY);
    const offsetX = (w - spanX * scale) * 0.5 - minPX * scale;
    const offsetY = (h - spanY * scale) * 0.5 - minPY * scale;

    mapMinimapX = (x, y, z) => projX(x, y, z) * scale + offsetX;
    mapMinimapY = (x, y, z) => projY(x, y, z) * scale + offsetY;

    bgCtx.lineJoin = 'round';
    bgCtx.lineCap = 'round';
    const trace = (yOff = 0) => {
      bgCtx.beginPath();
      for (let i = 0; i < nPts; i++) {
        const p = pts[i].position;
        const x = mapMinimapX(p[0], p[1], p[2]);
        const y = mapMinimapY(p[0], p[1], p[2]) + yOff;
        if (i === 0) bgCtx.moveTo(x, y);
        else bgCtx.lineTo(x, y);
      }
      bgCtx.closePath();
    };

    bgCtx.strokeStyle = 'rgba(0, 0, 0, 0.86)';
    bgCtx.lineWidth = 18;
    trace(3);
    bgCtx.stroke();

    bgCtx.strokeStyle = '#52637a';
    bgCtx.lineWidth = 12;
    trace(4);
    bgCtx.stroke();

    bgCtx.strokeStyle = '#dce7f5';
    bgCtx.lineWidth = 11.5;
    trace(0);
    bgCtx.stroke();
  }

  function drawMinimapRadar(st, ghostPose, opponentEntries = []) {
    if (!radarCtx || !radarCanvas) return;
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    radarCtx.clearRect(0, 0, w, h);
    if (radarBgCanvas) radarCtx.drawImage(radarBgCanvas, 0, 0);

    // Draw AI Opponents
    for (const entry of opponentEntries) {
      const p = entry.ctrl?.state?.position;
      if (!p) continue;
      const ox = mapMinimapX(p.x, p.y, p.z);
      const oy = mapMinimapY(p.x, p.y, p.z);
      radarCtx.fillStyle = `#${new THREE.Color(entry.ctrl.colorHex || 0xf59e0b).getHexString()}`;
      radarCtx.strokeStyle = '#090d16';
      radarCtx.lineWidth = 2;
      radarCtx.beginPath();
      radarCtx.arc(ox, oy, 6.2, 0, Math.PI * 2);
      radarCtx.fill();
      radarCtx.stroke();
    }

    // Ghost dot
    if (ghostPose?.visible) {
      const gx = mapMinimapX(ghostPose.position.x, ghostPose.position.y, ghostPose.position.z);
      const gy = mapMinimapY(ghostPose.position.x, ghostPose.position.y, ghostPose.position.z);
      radarCtx.strokeStyle = 'rgba(0, 240, 255, 0.85)';
      radarCtx.lineWidth = 2.2;
      radarCtx.beginPath();
      radarCtx.arc(gx, gy, 8, 0, Math.PI * 2);
      radarCtx.stroke();
    }

    // Player cyan glowing dot
    const kx = mapMinimapX(st.position.x, st.position.y, st.position.z);
    const ky = mapMinimapY(st.position.x, st.position.y, st.position.z);
    radarCtx.fillStyle = 'rgba(0, 12, 22, 0.72)';
    radarCtx.beginPath();
    radarCtx.arc(kx, ky, 12, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.fillStyle = '#00e8ff';
    radarCtx.beginPath();
    radarCtx.arc(kx, ky, 9.2, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.fillStyle = '#ffffff';
    radarCtx.beginPath();
    radarCtx.arc(kx, ky, 4.2, 0, Math.PI * 2);
    radarCtx.fill();
  }

  // -------------------------------------------------------------------------
  // 5. UI HELPERS, TOASTS, BANNERS & SETTINGS SYNC
  // -------------------------------------------------------------------------
  function formatClock(sec) {
    const totalCentis = Math.max(0, Math.floor((sec || 0) * 100));
    const mins = Math.floor(totalCentis / 6000);
    const secs = Math.floor((totalCentis % 6000) / 100);
    const centis = totalCentis % 100;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
  }

  function rankLabel(rank) {
    if (rank === 1) return '1ST';
    if (rank === 2) return '2ND';
    if (rank === 3) return '3RD';
    return `${rank}TH`;
  }

  function updateAudioButtonUI(on) {
    const enabled = Boolean(on);
    btnMuteSound?.classList.toggle('is-muted', !enabled);
    iconSoundOn?.classList.toggle('hidden', !enabled);
    iconSoundOff?.classList.toggle('hidden', enabled);
  }

  function showBannerEvent(text, duration = 2200) {
    if (!elEventBanner) return;
    if (eventBannerTimeout) clearTimeout(eventBannerTimeout);
    elEventBanner.textContent = text;
    elEventBanner.classList.remove('hidden');
    eventBannerTimeout = setTimeout(() => elEventBanner.classList.add('hidden'), duration);
  }

  function showStuntPopup(text, combo = 1, points = 0) {
    if (!elStuntBanner) return;
    if (stuntBannerTimeout) clearTimeout(stuntBannerTimeout);
    if (elStuntText) elStuntText.textContent = `${text}${points > 0 ? ` +${points}` : ''}`;
    if (elStuntCombo) elStuntCombo.textContent = `x${combo}`;
    elStuntBanner.classList.remove('hidden');
    stuntBannerTimeout = setTimeout(() => elStuntBanner.classList.add('hidden'), 1800);
  }

  function showAchievementToast(def) {
    const stack = document.getElementById('achievement-toast-stack');
    if (!stack || !def) return;
    const toast = document.createElement('div');
    toast.className = 'achievement-toast';
    toast.innerHTML = `
      <div class="ach-toast-emblem tier-${def.tier || 'gold'}">★</div>
      <div class="ach-toast-body">
        <div class="ach-toast-kicker">BADGE UNLOCKED</div>
        <div class="ach-toast-title">${def.name}</div>
        <div class="ach-toast-desc">${def.description}</div>
      </div>
    `;
    stack.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    audioSynth.playUnlock?.();
    triggerHaptic(22);
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 220);
    }, 3400);
  }
  achievementManager.onUnlock(showAchievementToast);

  function applySettingsToEngine(settings) {
    audioSynth.setVolumes?.({
      master: settings.masterVolume,
      sfx: settings.sfxVolume,
      engine: settings.engineVolume,
    });
    ghostManager.enabled = Boolean(settings.ghostEnabled);
    if (!ghostManager.enabled) ghostKart.setVisible(false);

    const maxDpr = settings.graphicsQuality === 'low' ? 1.0 : settings.graphicsQuality === 'medium' ? 1.5 : 2.0;
    renderer.setPixelRatio(isScreenshotMode ? 1.0 : Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = settings.graphicsQuality !== 'low';

    const disablePostFx = Boolean(settings.performanceMode) || settings.graphicsQuality === 'low' || (isMobileDevice && settings.graphicsQuality !== 'high');
    bokehPass.enabled = !disablePostFx && devSettings.dofStrength > 0.01;
    bloomPass.enabled = !disablePostFx;

    activeWorldBundle?.physicsCtrl?.setSteeringSensitivity?.(settings.steeringSensitivity);

    const elTouch = document.getElementById('mobile-touch-controls');
    if (elTouch) {
      elTouch.classList.remove('size-small', 'size-medium', 'size-large');
      elTouch.classList.add(`size-${settings.mobileControlSize || 'medium'}`);
    }

    if (btnHudDev) {
      btnHudDev.classList.toggle('hidden', !settings.developerMode);
    }
  }

  // -------------------------------------------------------------------------
  // 6. WORLD LOADING & CAMERA MODE CONTROLLER
  // -------------------------------------------------------------------------
  async function activateWorld(levelId) {
    const def = getLevelDefinition(levelId);
    const activeProfile = vehicleManager.getActiveProfile();
    activeWorldBundle = await worldManager.loadWorld(def.id, activeProfile);

    const isDesk = def.id === 'desk';
    glbContainerGroup.visible = isDesk;
    if (isDesk) {
      loadDeskGlbs();
    }

    const bgHex = isDesk ? 0x181312 : def.skyBgHex || 0x14171a;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDesk ? 0.018 : 0.025);

    rebuildMinimap(activeWorldBundle.splineData);
    raceManager.bindControllers({
      physicsCtrl: activeWorldBundle.physicsCtrl,
      opponentMgr: activeWorldBundle.opponentMgr,
      ghostMgr: ghostManager,
      trackVisuals: activeWorldBundle.trackInteractives,
      levelId: def.id,
    });

    activeWorldBundle.physicsCtrl.onStunt((ev) => {
      showStuntPopup(ev.label, ev.combo, ev.points);
    });
    activeWorldBundle.physicsCtrl.onCheckpoint((cp) => {
      showBannerEvent(`CHECKPOINT ${cp.index + 1}`, 1200);
    });
    activeWorldBundle.physicsCtrl.onShortcut((sc) => {
      showBannerEvent(`SHORTCUT: ${sc.name.toUpperCase()}`, 1800);
      triggerHaptic(18);
    });
    activeWorldBundle.physicsCtrl.onRailImpact((sev) => {
      if (saveManager.getSettings().screenShake && sev >= 0.3) {
        camShakeTimer = 0.18;
        camShakeIntensity = THREE.MathUtils.clamp(sev, 0.35, 1.0);
      }
      if (sev >= 0.45) triggerHaptic(16);
    });
    activeWorldBundle.physicsCtrl.onBoost(() => {
      triggerHaptic(12);
    });
    activeWorldBundle.physicsCtrl.onLapComplete((lapTime, _bestLap, lapIdx, _total, isFinish) => {
      if (!isFinish) {
        audioSynth.playLapChime?.();
        if (elLapSplit) {
          elLapSplit.textContent = `LAP ${lapIdx}  ${formatClock(lapTime)}`;
          elLapSplit.classList.remove('hidden');
          if (lapSplitTimeout) clearTimeout(lapSplitTimeout);
          lapSplitTimeout = setTimeout(() => elLapSplit.classList.add('hidden'), 2400);
        }
        if (lapIdx + 1 === def.laps && def.lap3Escalation) {
          showBannerEvent('FINAL LAP — HAZARD PACE ESCALATED!', 3000);
        } else {
          showBannerEvent(`LAP ${lapIdx + 1} / ${def.laps}`, 1800);
        }
      }
    });

    applySettingsToEngine(saveManager.getSettings());
    return activeWorldBundle;
  }

  function syncKartScaleForMode(mode) {
    const scale = mode === 'garage_turntable' ? 1.0 : (mode === 1 || mode === 2) ? 0.38 : 0.85;
    microKart.kartRoot.scale.setScalar(scale);
    ghostKart.setScale(scale);
  }

  function setCameraMode(mode) {
    activeCameraMode = mode;
    syncKartScaleForMode(mode);
    microKart.setCockpitRoadOnly?.(mode === 2);

    const targetNear = mode === 3 ? 0.0005 : mode === 'garage_turntable' ? 0.002 : 0.0018;
    const targetFov = mode === 1 || mode === 2 ? 42 : mode === 'garage_turntable' ? 38 : 48;
    camera.near = targetNear;
    camera.fov = targetFov;
    camera.updateProjectionMatrix();

    camButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.cam) === mode);
    });

    const isRacing = uiState === 'race' || uiState === 'paused';
    const showVisor = isRacing && mode === 2;
    visorOverlay?.classList.toggle('hidden', !showVisor);
    hudCornerVignette?.classList.toggle('hidden', !isRacing);

    if (atmosphere.godRayCurtainGroup) {
      atmosphere.godRayCurtainGroup.visible = mode !== 1 && mode !== 2;
    }

    if (mode === 3 && activeWorldBundle) {
      orbitControls.enabled = true;
      const isDesk = activeWorldBundle.levelDef.id === 'desk';
      camera.up.set(0, 1, 0);
      camera.position.set(isDesk ? 0.015 : 0.25, isDesk ? 0.43 : 1.15, isDesk ? 0.55 : 1.35);
      orbitControls.target.set(0, isDesk ? 0.075 : 0.15, 0);
      orbitControls.update();
    } else {
      orbitControls.enabled = false;
    }
  }

  // -------------------------------------------------------------------------
  // 7. SCREENS, MODALS & STATE NAVIGATION
  // -------------------------------------------------------------------------
  function syncHudVisibility() {
    const showHud = uiState === 'race' || uiState === 'paused';
    hudRoot?.classList.toggle('hidden', !showHud);
    hudCornerVignette?.classList.toggle('hidden', !showHud);
    const elTouch = document.getElementById('mobile-touch-controls');
    if (elTouch) {
      elTouch.classList.toggle('hidden', !showHud || uiState === 'paused' || !isMobileDevice);
    }
  }

  function hideAllScreens() {
    mainMenu.hide();
    worldSelect.hide();
    garageScreen.hide();
  }

  function closeAllModals() {
    pauseMenu.hide();
    resultsScreen.hide();
    settingsModal.hide();
    challengesModal.hide();
    achievementsModal.hide();
    developerModal.hide();
  }

  function openMainMenu() {
    uiState = 'menu';
    closeAllModals();
    hideAllScreens();
    elF1Countdown?.classList.add('hidden');
    elWrongWayBanner?.classList.add('hidden');
    activeWorldBundle?.physicsCtrl?.setPaused(false);
    activeWorldBundle?.physicsCtrl?.setAutopilot(true);
    setCameraMode('menu_hero');
    syncHudVisibility();
    mainMenu.show({
      saveData: saveManager.getData(),
      levelProgress: progressionManager.getAllLevelProgress(),
    });
  }

  function openWorldSelect() {
    uiState = 'worlds';
    closeAllModals();
    hideAllScreens();
    setCameraMode('menu_hero');
    syncHudVisibility();
    worldSelect.show({
      levelProgress: progressionManager.getAllLevelProgress(),
      selectedLevelId: saveManager.getData().progression.lastPlayedLevel,
      profile: saveManager.getData().profile,
    });
  }

  function openGarage(returnTo = 'menu') {
    garageScreen._returnTo = returnTo;
    uiState = 'garage';
    closeAllModals();
    hideAllScreens();
    activeWorldBundle?.physicsCtrl?.setPaused(true);
    setCameraMode('garage_turntable');
    syncHudVisibility();
    renderGarage();
  }

  function renderGarage() {
    const vehId = vehicleManager.getSelectedVehicleId();
    garageScreen.show({
      vehicles: vehicleManager.getAllVehicles(),
      activeProfile: vehicleManager.getActiveProfile(),
      customCatalog: vehicleManager.getCustomizationCatalog(vehId),
      profile: saveManager.getData().profile,
    });
  }

  async function startRaceFlow(levelId, { skipCountdown = false } = {}) {
    audioSynth.setEnabled?.(true);
    updateAudioButtonUI(true);
    saveManager.setLastPlayedLevel(levelId);

    if (!activeWorldBundle || activeWorldBundle.levelDef.id !== levelId) {
      await activateWorld(levelId);
    }
    closeAllModals();
    hideAllScreens();
    uiState = 'race';
    activeWorldBundle.physicsCtrl.setVehicleProfile(vehicleManager.getActiveProfile());
    microKart.applyVehicleProfile(vehicleManager.getActiveProfile());

    setCameraMode(preferredRaceCam);
    syncHudVisibility();
    elColCount.textContent = `0/${(activeWorldBundle.levelDef.collectibleLapPs || []).length}`;
    raceManager.startRace({ skipCountdown });
  }

  function pauseRace() {
    if (uiState !== 'race') return;
    uiState = 'paused';
    raceManager.pause();
    syncHudVisibility();
    pauseMenu.show({
      levelName: activeWorldBundle?.levelDef?.name || 'Desk Circuit',
      activeCam: typeof activeCameraMode === 'number' ? activeCameraMode : preferredRaceCam,
      devMode: Boolean(saveManager.getSettings().developerMode),
    });
  }

  function resumeRace() {
    if (uiState !== 'paused') return;
    closeAllModals();
    uiState = 'race';
    raceManager.resume();
    setCameraMode(preferredRaceCam);
    syncHudVisibility();
  }

  function openSettings() {
    settingsModal.show(saveManager.getSettings());
  }

  function openChallenges() {
    challengesModal.show(
      challengeManager.getAllLevelsChallengesSummary(),
      activeWorldBundle?.levelDef?.id || 'desk'
    );
  }

  function openAchievements() {
    achievementsModal.show(achievementManager.getSnapshot(), saveManager.getData().profile.totalStars || 0);
  }

  function openDeveloperTools() {
    if (!saveManager.getSettings().developerMode) return;
    developerModal.show({
      levelId: activeWorldBundle?.levelDef?.id || 'desk',
      autopilot: Boolean(activeWorldBundle?.physicsCtrl?.state?.autopilot),
      devSettings,
    });
  }

  // Instantiate UI Screens & Modals
  const mainMenu = new MainMenu(screensRoot, {
    onPlay: (lvlId) => { audioSynth.playMenuClick?.(); startRaceFlow(lvlId); },
    onOpenWorlds: () => { audioSynth.playMenuClick?.(); openWorldSelect(); },
    onOpenGarage: () => { audioSynth.playMenuClick?.(); openGarage('menu'); },
    onOpenChallenges: () => { audioSynth.playMenuClick?.(); openChallenges(); },
    onOpenAchievements: () => { audioSynth.playMenuClick?.(); openAchievements(); },
    onOpenSettings: () => { audioSynth.playMenuClick?.(); openSettings(); },
    onOpenDev: () => { audioSynth.playMenuClick?.(); openDeveloperTools(); },
  });

  const worldSelect = new WorldSelect(screensRoot, {
    onBack: () => { audioSynth.playMenuClick?.(); openMainMenu(); },
    onOpenGarage: () => { audioSynth.playMenuClick?.(); openGarage('worlds'); },
    onSelectAndRace: (lvlId) => { audioSynth.playMenuClick?.(); startRaceFlow(lvlId); },
  });

  const garageScreen = new GarageScreen(screensRoot, {
    onBack: () => {
      audioSynth.playMenuClick?.();
      activeWorldBundle?.physicsCtrl?.setPaused(false);
      if (garageScreen._returnTo === 'worlds') openWorldSelect();
      else openMainMenu();
    },
    onRace: () => {
      audioSynth.playMenuClick?.();
      startRaceFlow(saveManager.getData().progression.lastPlayedLevel || 'desk');
    },
    onSelectVehicle: (vehId) => {
      audioSynth.playMenuClick?.();
      if (vehicleManager.isVehicleUnlocked(vehId)) {
        vehicleManager.selectVehicle(vehId);
        microKart.applyVehicleProfile(vehicleManager.getActiveProfile());
      } else {
        // Preview locked vehicle visuals on turntable while showing unlock button
        microKart.applyVehicleProfile(vehicleManager.getProfileFor(vehId));
        garageScreen.show({
          vehicles: vehicleManager.getAllVehicles().map((v) => ({ ...v, selected: v.id === vehId })),
          activeProfile: vehicleManager.getProfileFor(vehId),
          customCatalog: vehicleManager.getCustomizationCatalog(vehId),
          profile: saveManager.getData().profile,
        });
        return;
      }
      renderGarage();
    },
    onPurchaseVehicle: (vehId) => {
      if (vehicleManager.purchaseVehicle(vehId)) {
        audioSynth.playUnlock?.();
        triggerHaptic(24);
        microKart.applyVehicleProfile(vehicleManager.getActiveProfile());
        renderGarage();
      }
    },
    onSelectPart: (vehId, slot, partId) => {
      if (vehicleManager.purchasePart(vehId, slot, partId)) {
        audioSynth.playMenuClick?.();
        microKart.applyVehicleProfile(vehicleManager.getActiveProfile());
        renderGarage();
      }
    },
    onRefresh: () => renderGarage(),
  });

  const pauseMenu = new PauseMenu(modalsRoot, {
    onResume: () => resumeRace(),
    onRecover: () => {
      resumeRace();
      activeWorldBundle?.physicsCtrl?.recoverToCheckpoint();
    },
    onRestart: () => startRaceFlow(activeWorldBundle?.levelDef?.id || 'desk'),
    onOpenSettings: () => openSettings(),
    onOpenDev: () => openDeveloperTools(),
    onQuitToMenu: () => openMainMenu(),
    onChangeCam: (cam) => {
      preferredRaceCam = cam;
      setCameraMode(cam);
    },
  });

  const resultsScreen = new ResultsScreen(modalsRoot, {
    onNextLevel: (nextId) => startRaceFlow(nextId),
    onRetry: (lvlId) => startRaceFlow(lvlId),
    onOpenGarage: () => openGarage('menu'),
    onOpenWorlds: () => openWorldSelect(),
    onMainMenu: () => openMainMenu(),
  });

  const settingsModal = new SettingsModal(modalsRoot, {
    onUpdateSettings: (partial) => {
      const updated = saveManager.updateSettings(partial);
      applySettingsToEngine(updated);
      if (uiState === 'menu') {
        mainMenu.render({
          saveData: saveManager.getData(),
          levelProgress: progressionManager.getAllLevelProgress(),
        });
      }
    },
    onClose: () => settingsModal.hide(),
  });

  const challengesModal = new ChallengesModal(modalsRoot, {
    onRaceLevel: (lvlId) => startRaceFlow(lvlId),
    onClose: () => challengesModal.hide(),
  });

  const achievementsModal = new AchievementsModal(modalsRoot, {
    onResetProgress: () => {
      saveManager.resetAll();
      achievementManager.resetAllProgress();
      applySettingsToEngine(saveManager.getSettings());
      achievementsModal.render(achievementManager.getSnapshot(), 0);
      if (uiState === 'menu') {
        mainMenu.render({
          saveData: saveManager.getData(),
          levelProgress: progressionManager.getAllLevelProgress(),
        });
      }
    },
    onClose: () => achievementsModal.hide(),
  });

  const developerModal = new DeveloperToolsModal(modalsRoot, {
    onToggleAutopilot: () => {
      if (!activeWorldBundle?.physicsCtrl) return;
      const next = !activeWorldBundle.physicsCtrl.state.autopilot;
      activeWorldBundle.physicsCtrl.setAutopilot(next);
    },
    onToggleSplineDebug: (on) => {
      devSettings.splineDebug = on;
      coasterTrack.debugGroup.visible = on;
    },
    onTeleportSector: (sec) => {
      activeWorldBundle?.physicsCtrl?.teleportToSector(sec);
    },
    onScatterProps: () => activeWorldBundle?.fallingProps?.scatterAllProps?.(),
    onResetProps: () => activeWorldBundle?.fallingProps?.resetAllProps?.(),
    onUnlockAll: () => {
      progressionManager.unlockAllForDev();
      audioSynth.playUnlock?.();
      if (uiState === 'menu') openMainMenu();
      else if (uiState === 'worlds') openWorldSelect();
      else if (uiState === 'garage') renderGarage();
    },
    onReloadGlb: () => {
      loadedGlbStatus.desk = false;
      loadedGlbStatus.track = false;
      loadedGlbStatus.kart = false;
      loadedGlbStatus.room = false;
      loadDeskGlbs();
    },
    onChangeVisual: (key, val) => {
      devSettings[key] = val;
      if (key === 'bloomStrength') bloomPass.strength = val;
      if (key === 'dofStrength') applySettingsToEngine(saveManager.getSettings());
      if (key === 'lampIntensity') {
        diorama.updateLightingMaterials?.(devSettings.sunIntensity, val);
        roomEnv.updateRoomLighting?.(devSettings.sunIntensity, val);
      }
    },
    onClose: () => developerModal.hide(),
  });

  // Wire RaceManager UI Events
  raceManager.onEvent((type, payload) => {
    if (type === 'countdown_start') {
      elF1Countdown?.classList.remove('hidden');
      if (elF1Num) elF1Num.textContent = '5';
      f1LedEls.forEach((led) => led?.classList.remove('is-lit'));
    } else if (type === 'countdown_light') {
      elF1Countdown?.classList.remove('hidden');
      if (elF1Num) elF1Num.textContent = String(Math.max(1, 6 - payload.lights));
      f1LedEls.forEach((led, idx) => led?.classList.toggle('is-lit', idx < payload.lights));
    } else if (type === 'lights_out') {
      elF1Countdown?.classList.add('hidden');
      f1LedEls.forEach((led) => led?.classList.remove('is-lit'));
      showBannerEvent('LIGHTS OUT — GO!', 1200);
      triggerHaptic(18);
    } else if (type === 'collectible') {
      elColCount.textContent = `${raceManager.collectedIds.length}/${(activeWorldBundle?.levelDef?.collectibleLapPs || []).length}`;
      triggerHaptic(10);
    } else if (type === 'hazard_hit') {
      showBannerEvent('HAZARD HIT!', 1000);
      if (saveManager.getSettings().screenShake) {
        camShakeTimer = 0.2;
        camShakeIntensity = 0.75;
      }
      triggerHaptic(26);
    }
  });

  raceManager.onFinish((results) => {
    uiState = 'results';
    elWrongWayBanner?.classList.add('hidden');
    syncHudVisibility();
    resultsScreen.show(results);
    triggerHaptic(35);
  });

  // -------------------------------------------------------------------------
  // 8. HUD BUTTONS, MOBILE TOUCH CONTROLS & KEYBOARD BINDINGS
  // -------------------------------------------------------------------------
  btnMuteSound?.addEventListener('click', (e) => {
    e.stopPropagation();
    updateAudioButtonUI(audioSynth.toggle());
  });
  btnHudPause?.addEventListener('click', (e) => {
    e.stopPropagation();
    pauseRace();
  });
  btnHudDev?.addEventListener('click', (e) => {
    e.stopPropagation();
    openDeveloperTools();
  });
  hudBrandLogo?.addEventListener('click', () => pauseRace());
  btnHudRecover?.addEventListener('click', () => {
    activeWorldBundle?.physicsCtrl?.recoverToCheckpoint();
  });
  camButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cam = Number(btn.dataset.cam);
      preferredRaceCam = cam;
      setCameraMode(cam);
    });
  });

  // Mobile Touch Controls
  const elTouchControls = document.getElementById('mobile-touch-controls');
  const touchButtons = elTouchControls ? Array.from(elTouchControls.querySelectorAll('.mobile-ctrl-btn')) : [];
  const activePointerDirs = new Map();

  function syncTouchKeys() {
    const phys = activeWorldBundle?.physicsCtrl;
    if (!phys) return;
    for (const dir of ['left', 'right', 'forward', 'backward', 'boost']) {
      let pressed = false;
      for (const v of activePointerDirs.values()) {
        if (v === dir) pressed = true;
      }
      phys.setTouchKey?.(dir, pressed);
    }
    for (const btn of touchButtons) {
      const dir = btn.dataset.control;
      if (dir) {
        btn.classList.toggle('is-pressed', Boolean(phys.keys?.[dir]));
      }
    }
  }

  for (const btn of touchButtons) {
    const dir = btn.dataset.control;
    const action = btn.dataset.action;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      try { btn.setPointerCapture(e.pointerId); } catch (_err) {}
      triggerHaptic(8);
      if (action === 'jump') {
        activeWorldBundle?.physicsCtrl?.requestJump?.();
        btn.classList.add('is-pressed');
        setTimeout(() => btn.classList.remove('is-pressed'), 120);
      } else if (dir) {
        activePointerDirs.set(e.pointerId, dir);
        syncTouchKeys();
      }
    });
    const rel = (e) => {
      if (activePointerDirs.delete(e.pointerId)) syncTouchKeys();
    };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointercancel', rel);
    btn.addEventListener('lostpointercapture', rel);
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName) && !e.target.readOnly) return;
    if (e.code === 'Escape') {
      if (settingsModal.isOpen()) settingsModal.hide();
      else if (challengesModal.isOpen()) challengesModal.hide();
      else if (achievementsModal.isOpen()) achievementsModal.hide();
      else if (developerModal.isOpen()) developerModal.hide();
      else if (uiState === 'paused') resumeRace();
      else if (uiState === 'race') pauseRace();
      return;
    }

    if (e.code === 'KeyM') {
      updateAudioButtonUI(audioSynth.toggle());
    } else if (e.code === 'KeyG') {
      const nextGhost = !ghostManager.enabled;
      saveManager.updateSettings({ ghostEnabled: nextGhost });
      ghostManager.enabled = nextGhost;
      if (!nextGhost) ghostKart.setVisible(false);
    } else if (e.code === 'KeyR' && uiState === 'race') {
      activeWorldBundle?.physicsCtrl?.recoverToCheckpoint();
      showBannerEvent('RECOVERED TO CHECKPOINT', 1100);
    } else if (e.code === 'KeyP' && saveManager.getSettings().developerMode && uiState === 'race') {
      const phys = activeWorldBundle?.physicsCtrl;
      if (phys) phys.setAutopilot(!phys.state.autopilot);
    } else if (e.code === 'KeyO' && saveManager.getSettings().developerMode) {
      activeWorldBundle?.fallingProps?.scatterAllProps?.();
    } else if (/^[1234]$/.test(e.key) && !e.repeat && uiState === 'race') {
      const cam = Number(e.key);
      preferredRaceCam = cam;
      setCameraMode(cam);
    }
  });

  // -------------------------------------------------------------------------
  // 9. CAMERA UPDATE + HUD UPDATE + 60FPS MAIN LOOP
  // -------------------------------------------------------------------------
  const camCurrentPos = new THREE.Vector3();
  const camCurrentLookAt = new THREE.Vector3();
  const camCurrentUp = new THREE.Vector3(0, 1, 0);
  const camForward = new THREE.Vector3(0, 0, 1);
  const _camTargetForward = new THREE.Vector3();
  const _camDesiredPos = new THREE.Vector3();
  const _camDesiredLook = new THREE.Vector3();
  const _camBlendedUp = new THREE.Vector3();
  const _dofCamDir = new THREE.Vector3();
  const _dofVec = new THREE.Vector3();
  const _dofKartPos = new THREE.Vector3();
  const _garageQuat = new THREE.Quaternion();
  const _garageUp = new THREE.Vector3(0, 1, 0);

  let currentFocusDistance = 0.12;
  let lastScaleKmh = -1;
  let lastActiveSegs = -1;
  let lastLapCurr = -1;
  let lastLapTimerStr = '';
  let lastRankStr = '';
  let lastSurfaceId = '';
  let lastCpStr = '';

  function updateCamera(dt, elapsedTime, st) {
    const camSens = saveManager.getSettings().cameraSensitivity || 1.0;

    if (activeCameraMode === 'garage_turntable' && activeWorldBundle) {
      garageSpinYaw += dt * 0.65;
      const startFrame = activeWorldBundle.physicsCtrl.sampleTrackAtArcLength(
        activeWorldBundle.physicsCtrl.startFinishArc
      );
      _camDesiredPos
        .copy(startFrame.position)
        .addScaledVector(startFrame.normal, 0.008);
      microKart.kartRoot.position.copy(_camDesiredPos);
      _garageQuat.setFromAxisAngle(_garageUp, garageSpinYaw);
      microKart.kartRoot.quaternion.copy(st.quaternion).multiply(_garageQuat);

      _camTargetForward.copy(_camDesiredPos).add(new THREE.Vector3(0.036, 0.018, 0.042));
      camera.up.set(0, 1, 0);
      camera.position.lerp(_camTargetForward, 1.0 - Math.exp(-dt * 8));
      camera.lookAt(_camDesiredPos.x, _camDesiredPos.y + 0.004, _camDesiredPos.z);
      return;
    }

    if (activeCameraMode === 'menu_hero') {
      const a = elapsedTime * 0.22;
      const isDesk = activeWorldBundle?.levelDef?.id === 'desk';
      const r = isDesk ? 0.44 : 1.05;
      const y = isDesk ? 0.21 : 0.42;
      _camDesiredPos.set(Math.cos(a) * r, y + Math.sin(a * 2) * 0.03, Math.sin(a) * r);
      camera.up.set(0, 1, 0);
      camera.position.lerp(_camDesiredPos, 1.0 - Math.exp(-dt * 3));
      camera.lookAt(0, isDesk ? 0.07 : 0.08, 0);
      return;
    }

    if (activeCameraMode === 3) {
      camera.up.set(0, 1, 0);
      orbitControls.update();
      return;
    }

    if (activeCameraMode === 4) {
      const heliAngle = elapsedTime * 0.34;
      _camDesiredPos.set(
        st.position.x + Math.cos(heliAngle) * 0.16,
        st.position.y + 0.15,
        st.position.z + Math.sin(heliAngle) * 0.16
      );
      const smoothPos = 1.0 - Math.exp(-dt * 6.5 * camSens);
      camCurrentPos.lerp(_camDesiredPos, smoothPos);
      camCurrentLookAt.lerp(st.position, smoothPos);
      camera.up.set(0, 1, 0);
      camera.position.copy(camCurrentPos);
      camera.lookAt(camCurrentLookAt);
      return;
    }

    _camTargetForward
      .copy(st.tangent)
      .applyAxisAngle(st.normal, (st.headingYaw || 0.0) * 0.4)
      .normalize();
    camForward.copy(_camTargetForward);

    let shakeRight = 0.0;
    let shakeUp = 0.0;
    if (camShakeTimer > 0.0 && !isScreenshotMode) {
      camShakeTimer = Math.max(0.0, camShakeTimer - dt);
      const shakeDecay = (camShakeTimer / 0.18) * camShakeIntensity;
      shakeRight = Math.sin(elapsedTime * 95.0) * 0.0008 * shakeDecay;
      shakeUp = Math.cos(elapsedTime * 125.0) * 0.0008 * shakeDecay;
    }

    if (activeCameraMode === 1) {
      _camDesiredPos
        .copy(st.position)
        .addScaledVector(camForward, -0.0154)
        .addScaledVector(st.normal, 0.0074 + (st.hopHeight || 0) * 0.38);
      if (shakeRight !== 0 || shakeUp !== 0) {
        _camDesiredPos.addScaledVector(st.right, shakeRight).addScaledVector(st.normal, shakeUp);
      }
      _camDesiredLook
        .copy(st.position)
        .addScaledVector(camForward, 0.024)
        .addScaledVector(st.normal, 0.003 + (st.hopHeight || 0) * 0.22);

      _camBlendedUp.set(0, 0.58, 0).addScaledVector(st.normal, 0.42).normalize();
      camCurrentUp.lerp(_camBlendedUp, 1.0 - Math.exp(-dt * 16.0 * camSens)).normalize();
      camera.up.copy(camCurrentUp);
      camera.position.copy(_camDesiredPos);
      camera.lookAt(_camDesiredLook);
    } else if (activeCameraMode === 2) {
      _camDesiredPos
        .copy(st.position)
        .addScaledVector(camForward, 0.0022)
        .addScaledVector(st.normal, 0.0034 + (st.hopHeight || 0) * 0.38);
      if (shakeRight !== 0 || shakeUp !== 0) {
        _camDesiredPos.addScaledVector(st.right, shakeRight).addScaledVector(st.normal, shakeUp);
      }
      _camDesiredLook
        .copy(st.position)
        .addScaledVector(camForward, 0.032)
        .addScaledVector(st.normal, 0.0026);
      camCurrentUp.lerp(st.normal, 1.0 - Math.exp(-dt * 24.0 * camSens)).normalize();
      camera.up.copy(camCurrentUp);
      camera.position.copy(_camDesiredPos);
      camera.lookAt(_camDesiredLook);
    }
  }

  function updateHUD(dt, st, ghostPose) {
    if (uiState !== 'race' && uiState !== 'paused') return;

    const scaleKmh = st.scaleKmh || 0;
    if (elScaleSpeed && scaleKmh !== lastScaleKmh) {
      lastScaleKmh = scaleKmh;
      elScaleSpeed.textContent = String(scaleKmh);
    }

    const activeSegs = scaleKmh <= 0 ? 0 : Math.min(18, Math.max(1, Math.round((scaleKmh / 108.0) * 18)));
    if (activeSegs !== lastActiveSegs && speedoSegEls.length === 18) {
      lastActiveSegs = activeSegs;
      for (let i = 0; i < 18; i++) {
        const segEl = speedoSegEls[i];
        if (!segEl) continue;
        if (i < activeSegs) {
          segEl.style.fill = SPEEDO_SEG_COLORS[i];
          if (i >= 10) segEl.setAttribute('filter', 'url(#speedoCyanGlow)');
          else segEl.removeAttribute('filter');
        } else {
          segEl.style.fill = 'rgba(255, 255, 255, 0.12)';
          segEl.removeAttribute('filter');
        }
      }
    }

    // Lap counter & timer
    const lapDisplay = Math.min(activeWorldBundle?.levelDef?.laps || 3, Math.max(1, st.lapCount || 1));
    if (elLapCurr && lapDisplay !== lastLapCurr) {
      lastLapCurr = lapDisplay;
      elLapCurr.textContent = String(lapDisplay);
    }
    if (elLapTimer) {
      const displayTime = st.raceFinished && st.finishTotalTime != null ? st.finishTotalTime : st.totalRaceTime || 0;
      const timerStr = formatClock(displayTime);
      if (timerStr !== lastLapTimerStr) {
        lastLapTimerStr = timerStr;
        const idxMap = [0, 1, 3, 4, 6, 7];
        for (let d = 0; d < 6; d++) {
          if (lapDigitEls[d]) lapDigitEls[d].textContent = timerStr[idxMap[d]];
        }
      }
    }

    // Position badge
    const rankStr = rankLabel(raceManager.playerPosition || 1);
    if (elPosNum && rankStr !== lastRankStr) {
      lastRankStr = rankStr;
      elPosNum.textContent = rankStr;
      if (elPosBadge) elPosBadge.className = `hud-pos-badge pos-${raceManager.playerPosition || 1}`;
    }

    // Surface, Checkpoint & Boost HUD
    const currSurface = st.surfaceId || st.surface || 'plastic';
    if (elSurfacePill && currSurface !== lastSurfaceId) {
      lastSurfaceId = currSurface;
      const sp = getSurfacePhysics(currSurface);
      elSurfacePill.textContent = `SURFACE: ${sp.label.toUpperCase()}`;
    }
    const cpStr = `CP ${Math.min(st.nextCheckpointIndex || 0, st.totalCheckpoints || 5)}/${st.totalCheckpoints || 5}`;
    if (elCpPill && cpStr !== lastCpStr) {
      lastCpStr = cpStr;
      elCpPill.textContent = cpStr;
    }

    if (elBoostPct && elBoostFill) {
      const pct = Math.round(THREE.MathUtils.clamp(st.boostCharge || 0, 0, 1) * 100);
      elBoostPct.textContent = `${pct}%`;
      elBoostFill.style.width = `${pct}%`;
    }
    if (elStuntScoreVal) {
      elStuntScoreVal.textContent = String(st.stuntScore || 0);
    }

    // Wrong-way or Stuck recovery banner
    if (elWrongWayBanner) {
      const warn = Boolean(st.isWrongWay || st.isStuck) && !st.countdownLocked && !st.raceFinished;
      elWrongWayBanner.classList.toggle('hidden', !warn);
      if (warn && elWrongWayText) {
        elWrongWayText.textContent = st.isWrongWay ? 'WRONG WAY — TURN AROUND' : 'STUCK — PRESS R TO RECOVER';
      }
      if (st.isWrongWay) {
        wrongWayAudioCooldown -= dt;
        if (wrongWayAudioCooldown <= 0) {
          wrongWayAudioCooldown = 1.25;
          audioSynth.playWrongWayPing?.();
        }
      }
    }

    // Ghost split
    if (elGhostRow && elGhostTime && elGhostDelta) {
      if (ghostManager.hasBestLap() && ghostManager.enabled) {
        elGhostRow.classList.remove('hidden');
        elGhostTime.textContent = formatClock(ghostManager.bestLapTime);
        if (ghostPose?.visible) {
          const delta = ghostPose.deltaSeconds || 0;
          elGhostDelta.textContent = `${ghostPose.isAhead ? '-' : '+'}${Math.abs(delta).toFixed(2)}s`;
          elGhostDelta.className = `ghost-delta ${ghostPose.isAhead ? 'ahead' : 'behind'}`;
        }
      } else {
        elGhostRow.classList.add('hidden');
      }
    }

    if (elVisorInline && activeCameraMode === 2) {
      elVisorInline.textContent = `${scaleKmh} KM/H | BANK ${st.bankDeg.toFixed(1)}° | ${st.downforceG.toFixed(2)}G`;
    }

    drawMinimapRadar(st, ghostPose, activeWorldBundle?.opponentMgr?.entries || []);
  }

  // -------------------------------------------------------------------------
  // 10. BOOT INITIAL WORLD & VIEWPORT RESIZE + ANIMATION LOOP
  // -------------------------------------------------------------------------
  await activateWorld(initialLevelId);
  applySettingsToEngine(saveManager.getSettings());
  updateAudioButtonUI(audioSynth.isEnabled?.() ?? false);

  if (urlWorld || urlParams.get('autostart') === '1' || isScreenshotMode) {
    await startRaceFlow(initialLevelId, { skipCountdown: isScreenshotMode });
    if (urlParams.has('cam')) setCameraMode(Number(urlParams.get('cam')) || 1);
  } else {
    openMainMenu();
  }

  const syncViewport = () => {
    const vp = window.visualViewport;
    const w = Math.max(1, Math.round(vp?.width || window.innerWidth));
    const h = Math.max(1, Math.round(vp?.height || window.innerHeight));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    const ds = renderer.getDrawingBufferSize(new THREE.Vector2());
    fxaaPass.material.uniforms['resolution'].value.set(1.0 / ds.x, 1.0 / ds.y);
  };
  window.addEventListener('resize', syncViewport, { passive: true });
  syncViewport();

  const clock = new THREE.Clock();

  function animate() {
    const rawDt = isScreenshotMode ? 1 / 60 : clock.getDelta();
    const dt = Math.min(rawDt, 1 / 30);
    const elapsedTime = clock.getElapsedTime();

    if (activeWorldBundle) {
      const { physicsCtrl, trackInteractives, fallingProps } = activeWorldBundle;
      raceManager.step(dt);
      const st = physicsCtrl.stepPhysics(dt);
      st.scaleKmh = Math.round(Math.abs(st.speed) * 102.35 * 3.6);

      const ghostPose = ghostManager.getGhostPose(st.currentLapTime, st);
      ghostKart.updatePose(ghostPose, dt);

      if (activeCameraMode !== 'garage_turntable') {
        microKart.kartRoot.position.copy(st.position);
        microKart.kartRoot.quaternion.copy(st.quaternion);
      }
      microKart.updateWheels(dt, st.speed, st.steerAngle);
      microKart.updateKartVisuals(dt, st);

      trackInteractives?.updateVisuals?.(dt, st);
      fallingProps?.update(dt, st);

      atmosphere.updateAtmosphere(elapsedTime, devSettings, renderer, bloomPass, scene, diorama);
      coasterTrack.updateUnderTrackLed?.(elapsedTime, devSettings.trackGlowIntensity);

      updateCamera(dt, elapsedTime, st);

      // Dynamic Autofocus DOF
      camera.getWorldDirection(_dofCamDir);
      _dofKartPos.copy(microKart.kartRoot.position);
      const kartDepth = _dofVec.subVectors(_dofKartPos, camera.position).dot(_dofCamDir);
      const targetFocus = activeCameraMode === 2 ? 0.042 : THREE.MathUtils.clamp(kartDepth > 0.005 ? kartDepth : 0.14, 0.01, 2.2);
      currentFocusDistance = THREE.MathUtils.lerp(currentFocusDistance, targetFocus, 0.35);
      if (bokehPass.uniforms) {
        bokehPass.uniforms['focus'].value = currentFocusDistance;
        const dofScale = devSettings.dofStrength;
        bokehPass.uniforms['aperture'].value = (activeCameraMode === 1 || activeCameraMode === 2 ? 0.0042 : 0.010) * dofScale;
        bokehPass.uniforms['maxblur'].value = 0.0036 * dofScale;
      }

      audioSynth.update(st);
      updateHUD(dt, st, ghostPose);
    }

    composer.render();
    requestAnimationFrame(animate);
  }

  animate();
}

initApp().catch((err) => {
  console.error('Failed to initialize RACES:', err);
});

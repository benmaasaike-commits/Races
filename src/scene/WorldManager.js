import * as THREE from 'three';
import { buildLevelSplineAndManifest, getLevelDefinition } from '../levels/LevelCatalog.js';
import { buildBedroomWorld } from './BedroomWorldBuilder.js';
import { buildLivingRoomWorld, buildKitchenWorld, buildWholeHouseWorld } from './InteriorWorldBuilders.js';
import { buildIndoorStuntTrack } from './IndoorStuntTrackBuilder.js';
import { buildTrackInteractives } from './TrackInteractivesBuilder.js';
import { createFallingPropsManager } from './FallingPropsManager.js';
import { createKartPhysicsController } from '../physics/KartPhysicsController.js';
import { OpponentManager } from '../ai/OpponentManager.js';

function disposeObject3D(group) {
  if (!group) return;
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m?.dispose?.());
    }
  });
}

/**
 * WorldManager
 * Dynamically loads, activates, switches, and disposes any of the 5 playable worlds
 * (`desk`, `bedroom`, `living`, `kitchen`, `wholeHouse`) without requiring page reload.
 */
export class WorldManager {
  constructor(options = {}) {
    this.scene = options.scene;
    this.deskBundle = options.deskBundle; // { diorama, roomEnv, coasterTrack, baseSplineData, baseManifest }
    this.playerKart = options.playerKart;
    this.achievementMgr = options.achievementMgr;
    this.audioSynth = options.audioSynth;
    this.settings = options.settings || {};

    this.activeLevelId = null;
    this.activeIndoorRoot = null;
    this.activeIndoorTrack = null;
    this.activeTrackInteractives = null;
    this.activeFallingProps = null;
    this.activePhysicsCtrl = null;
    this.activeOpponentMgr = null;
  }

  disposeActiveLevel() {
    if (this.activeOpponentMgr) {
      this.activeOpponentMgr.dispose();
      this.activeOpponentMgr = null;
    }
    if (this.activeTrackInteractives) {
      this.scene.remove(this.activeTrackInteractives.root);
      this.activeTrackInteractives.dispose();
      this.activeTrackInteractives = null;
    }
    if (this.activeFallingProps) {
      this.scene.remove(this.activeFallingProps.group);
      this.activeFallingProps.dispose?.();
      this.activeFallingProps = null;
    }
    if (this.activePhysicsCtrl) {
      this.activePhysicsCtrl.dispose?.();
      this.activePhysicsCtrl = null;
    }
    if (this.activeIndoorTrack) {
      this.scene.remove(this.activeIndoorTrack.trackGroup);
      disposeObject3D(this.activeIndoorTrack.trackGroup);
      this.activeIndoorTrack = null;
    }
    if (this.activeIndoorRoot) {
      this.scene.remove(this.activeIndoorRoot);
      disposeObject3D(this.activeIndoorRoot);
      this.activeIndoorRoot = null;
    }
  }

  async loadWorld(levelId, vehicleProfile) {
    this.disposeActiveLevel();

    const def = getLevelDefinition(levelId);
    this.activeLevelId = def.id;

    const { splineData, manifest } = buildLevelSplineAndManifest(
      def.id,
      this.deskBundle.baseSplineData,
      this.deskBundle.baseManifest
    );

    const isDesk = def.id === 'desk';
    // Toggle flagship Desk assets visibility cleanly
    this.deskBundle.diorama.root.visible = isDesk;
    this.deskBundle.roomEnv.roomRoot.visible = isDesk;
    this.deskBundle.coasterTrack.trackGroup.visible = isDesk;
    if (this.deskBundle.coasterTrack.underTrackLedGroup) {
      this.deskBundle.coasterTrack.underTrackLedGroup.visible = isDesk;
    }

    let trackApi = this.deskBundle.coasterTrack;
    let roadGeo = this.deskBundle.coasterTrack.roadGeo;

    if (!isDesk) {
      let indoorBuilder = null;
      if (def.id === 'bedroom') {
        indoorBuilder = buildBedroomWorld({ settings: this.settings });
      } else if (def.id === 'living') {
        indoorBuilder = buildLivingRoomWorld({ settings: this.settings });
      } else if (def.id === 'kitchen') {
        indoorBuilder = buildKitchenWorld({ settings: this.settings });
      } else {
        indoorBuilder = buildWholeHouseWorld({ settings: this.settings });
      }

      this.activeIndoorRoot = indoorBuilder.root;
      this.scene.add(this.activeIndoorRoot);

      // Merge builder physics colliders cleanly into manifest
      if (indoorBuilder.physicsManifest?.desk_objects) {
        manifest.desk_objects = indoorBuilder.physicsManifest.desk_objects;
      }

      const builtTrack = buildIndoorStuntTrack(splineData, def);
      this.activeIndoorTrack = builtTrack;
      this.scene.add(builtTrack.trackGroup);
      trackApi = builtTrack;
      roadGeo = builtTrack.roadGeo;
    }

    // Create physics controller with upgraded SurfacePhysics + VehicleProfile + Checkpoints
    const physicsCtrl = await createKartPhysicsController(splineData, manifest, roadGeo, {
      levelDef: def,
      vehicleProfile,
      steeringSensitivity: this.settings?.steeringSensitivity || 1.0,
    });
    this.activePhysicsCtrl = physicsCtrl;

    // Create interactive checkpoints, boost chevrons, shortcut ribbons, collectibles, and hazards
    const trackInteractives = buildTrackInteractives(splineData, def, physicsCtrl);
    this.scene.add(trackInteractives.root);
    this.activeTrackInteractives = trackInteractives;

    // On Desk level, wire interactive FallingPropsManager (scatterable pens, dominoes, eraser, sticky notes)
    if (isDesk) {
      const fallingProps = createFallingPropsManager({
        deskTopY: 0.0,
        kartRadius: 0.011,
        audioSynth: this.audioSynth,
        onPropTopple: (propId) => this.achievementMgr?.onPropToppled(propId),
      });
      this.scene.add(fallingProps.group);
      this.activeFallingProps = fallingProps;
    }

    // Create 5 AI opponents racing on the same circuit
    const opponentMgr = new OpponentManager(this.scene, physicsCtrl, def);
    this.activeOpponentMgr = opponentMgr;

    // Reset player pose cleanly onto grid
    physicsCtrl.resetToStart();
    if (this.playerKart?.applyVehicleProfile && vehicleProfile) {
      this.playerKart.applyVehicleProfile(vehicleProfile);
    }

    return {
      levelDef: def,
      splineData,
      manifest,
      trackApi,
      physicsCtrl,
      trackInteractives,
      fallingProps: this.activeFallingProps,
      opponentMgr,
    };
  }
}

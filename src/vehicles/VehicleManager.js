import { saveManager } from '../game/SaveManager.js';
import { VEHICLE_DEFINITIONS, getVehicleDefinition } from './VehicleDefinitions.js';
import {
  CUSTOMIZATION_SLOTS,
  VEHICLE_CUSTOMIZATION_CATALOG,
  getCustomizationPart,
  getDefaultLoadout,
} from './VehicleCustomization.js';
import { buildVehicleProfile } from '../physics/VehicleProfiles.js';

export class VehicleManager {
  constructor(saveMgr = saveManager) {
    this.saveManager = saveMgr;
    this._listeners = [];
  }

  onChange(cb) {
    if (typeof cb === 'function') this._listeners.push(cb);
  }

  _emit() {
    const active = this.getActiveProfile();
    for (const cb of this._listeners) {
      try {
        cb(active);
      } catch (_err) {
        // Ignore UI callback error
      }
    }
  }

  getAllVehicles() {
    const data = this.saveManager.getData();
    const totalStars = data.profile.totalStars || 0;
    return VEHICLE_DEFINITIONS.map((def) => {
      const unlocked =
        data.vehicles.unlockedVehicleIds.includes(def.id) ||
        (def.unlockRule?.stars && totalStars >= def.unlockRule.stars);
      if (unlocked && !data.vehicles.unlockedVehicleIds.includes(def.id)) {
        data.vehicles.unlockedVehicleIds.push(def.id);
      }
      return {
        ...def,
        unlocked,
        selected: data.vehicles.selectedVehicleId === def.id,
        loadout: this.getLoadoutForVehicle(def.id),
      };
    });
  }

  syncStarUnlocks() {
    const data = this.saveManager.getData();
    const totalStars = data.profile.totalStars || 0;
    const newlyUnlocked = [];
    for (const def of VEHICLE_DEFINITIONS) {
      if (
        !data.vehicles.unlockedVehicleIds.includes(def.id) &&
        def.unlockRule?.stars &&
        totalStars >= def.unlockRule.stars
      ) {
        data.vehicles.unlockedVehicleIds.push(def.id);
        newlyUnlocked.push(def);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.saveManager.save();
    }
    return newlyUnlocked;
  }

  getSelectedVehicleId() {
    const id = this.saveManager.getData().vehicles.selectedVehicleId;
    return getVehicleDefinition(id).id;
  }

  isVehicleUnlocked(vehicleId) {
    const data = this.saveManager.getData();
    if (data.vehicles.unlockedVehicleIds.includes(vehicleId)) return true;
    const def = getVehicleDefinition(vehicleId);
    if (def.unlockRule?.stars && (data.profile.totalStars || 0) >= def.unlockRule.stars) {
      data.vehicles.unlockedVehicleIds.push(vehicleId);
      this.saveManager.save();
      return true;
    }
    return false;
  }

  selectVehicle(vehicleId) {
    if (!this.isVehicleUnlocked(vehicleId)) return false;
    this.saveManager.getData().vehicles.selectedVehicleId = vehicleId;
    this.saveManager.save();
    this._emit();
    return true;
  }

  purchaseVehicle(vehicleId) {
    const def = getVehicleDefinition(vehicleId);
    if (this.isVehicleUnlocked(vehicleId)) {
      return this.selectVehicle(vehicleId);
    }
    if (!this.saveManager.spendCoins(def.costCoins)) {
      return false;
    }
    const data = this.saveManager.getData();
    if (!data.vehicles.unlockedVehicleIds.includes(vehicleId)) {
      data.vehicles.unlockedVehicleIds.push(vehicleId);
    }
    data.vehicles.selectedVehicleId = vehicleId;
    this.saveManager.save();
    this._emit();
    return true;
  }

  getLoadoutForVehicle(vehicleId = this.getSelectedVehicleId()) {
    const byVeh = this.saveManager.getData().vehicles.equippedByVehicle;
    return {
      ...getDefaultLoadout(),
      ...(byVeh[vehicleId] || {}),
    };
  }

  isPartUnlocked(slot, partId) {
    const list = this.saveManager.getData().vehicles.unlockedParts?.[slot] || [];
    if (list.includes(partId)) return true;
    const part = getCustomizationPart(slot, partId);
    return Boolean(part && part.costCoins === 0);
  }

  equipPart(vehicleId, slot, partId) {
    if (!this.isPartUnlocked(slot, partId)) return false;
    const data = this.saveManager.getData();
    if (!data.vehicles.equippedByVehicle[vehicleId]) {
      data.vehicles.equippedByVehicle[vehicleId] = getDefaultLoadout();
    }
    data.vehicles.equippedByVehicle[vehicleId][slot] = partId;
    this.saveManager.save();
    this._emit();
    return true;
  }

  purchasePart(vehicleId, slot, partId) {
    const part = getCustomizationPart(slot, partId);
    if (!part) return false;
    if (this.isPartUnlocked(slot, partId)) {
      return this.equipPart(vehicleId, slot, partId);
    }
    if (!this.saveManager.spendCoins(part.costCoins)) {
      return false;
    }
    const data = this.saveManager.getData();
    if (!Array.isArray(data.vehicles.unlockedParts[slot])) {
      data.vehicles.unlockedParts[slot] = [];
    }
    data.vehicles.unlockedParts[slot].push(partId);
    this.equipPart(vehicleId, slot, partId);
    return true;
  }

  getCustomizationCatalog(vehicleId = this.getSelectedVehicleId()) {
    const loadout = this.getLoadoutForVehicle(vehicleId);
    return CUSTOMIZATION_SLOTS.map((slot) => ({
      ...slot,
      equippedId: loadout[slot.id],
      items: (VEHICLE_CUSTOMIZATION_CATALOG[slot.id] || []).map((item) => ({
        ...item,
        unlocked: this.isPartUnlocked(slot.id, item.id),
        equipped: loadout[slot.id] === item.id,
      })),
    }));
  }

  getProfileFor(vehicleId = this.getSelectedVehicleId(), customLoadout = null) {
    return buildVehicleProfile(vehicleId, customLoadout || this.getLoadoutForVehicle(vehicleId));
  }

  getActiveProfile() {
    const id = this.getSelectedVehicleId();
    return this.getProfileFor(id);
  }

  unlockAllForDev() {
    const data = this.saveManager.getData();
    data.vehicles.unlockedVehicleIds = VEHICLE_DEFINITIONS.map((v) => v.id);
    for (const slot of Object.keys(VEHICLE_CUSTOMIZATION_CATALOG)) {
      data.vehicles.unlockedParts[slot] = VEHICLE_CUSTOMIZATION_CATALOG[slot].map((p) => p.id);
    }
    this.saveManager.save();
    this._emit();
  }
}

export const vehicleManager = new VehicleManager();

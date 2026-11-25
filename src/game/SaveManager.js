/**
 * SaveManager
 * Versioned persistence layer for RACES with safe migration from legacy prototype keys.
 */

export const SAVE_STORAGE_KEY = 'races_save_v1';
export const SAVE_VERSION = 1;

const LEGACY_ACHIEVEMENTS_KEY = 'desk_racer_achievements_v1';
const LEGACY_GHOST_KEY = 'desk_racer_ghost_best_lap_v1';

export function createDefaultSettings() {
  return {
    masterVolume: 0.85,
    sfxVolume: 0.9,
    engineVolume: 0.85,
    graphicsQuality: 'high', // 'high' | 'medium' | 'low'
    cameraSensitivity: 1.0,
    steeringSensitivity: 1.0,
    vibrationEnabled: true,
    mobileControlSize: 'medium', // 'small' | 'medium' | 'large'
    screenShake: true,
    performanceMode: false,
    ghostEnabled: true,
    developerMode: false,
  };
}

export function createDefaultSave() {
  return {
    version: SAVE_VERSION,
    profile: {
      playerName: 'Racer 87',
      coins: 150,
      totalStars: 0,
      totalRaces: 0,
      totalWins: 0,
      totalStuntScore: 0,
      totalCollectibles: 0,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    progression: {
      unlockedLevels: ['desk'],
      lastPlayedLevel: 'desk',
      highestUnlockedOrder: 1,
    },
    vehicles: {
      selectedVehicleId: 'beach_buggy',
      unlockedVehicleIds: ['beach_buggy'],
      unlockedParts: {
        paint: ['sunburst_orange', 'ocean_cyan', 'racing_red'],
        wheels: ['all_terrain'],
        bumper: ['standard_bar'],
        cage: ['sport_hoop'],
        lights: ['warm_xenon'],
        decal: ['num_87'],
      },
      equippedByVehicle: {
        beach_buggy: {
          paint: 'sunburst_orange',
          wheels: 'all_terrain',
          bumper: 'standard_bar',
          cage: 'sport_hoop',
          lights: 'warm_xenon',
          decal: 'num_87',
        },
      },
    },
    levels: {
      // [levelId]: { bestTime, bestLap, bestPosition, bestStuntScore, stars, collectiblesFound: [], challengesCompleted: [], completed, playCount }
    },
    achievements: {
      unlocked: {},
      stats: {
        bestSpeedKmh: 0,
        longestDriftSec: 0,
        bestCruiseSec: 0,
        cleanLapsCompleted: 0,
        totalLapsCompleted: 0,
        bestLapSec: null,
        ghostWins: 0,
        propsToppled: 0,
        racesFinished: 0,
        totalStuntScore: 0,
        maxCombo: 1,
        shortcutsTaken: 0,
        collectiblesFound: 0,
        winsCount: 0,
      },
    },
    settings: createDefaultSettings(),
  };
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class SaveManager {
  constructor(storageKey = SAVE_STORAGE_KEY) {
    this.storageKey = storageKey;
    this._listeners = [];
    this.data = this.load();
  }

  onChange(cb) {
    if (typeof cb === 'function') {
      this._listeners.push(cb);
    }
  }

  _emit() {
    for (const cb of this._listeners) {
      try {
        cb(this.data);
      } catch (_err) {
        // Ignore listener errors
      }
    }
  }

  load() {
    const base = createDefaultSave();
    let raw = null;
    try {
      const str = localStorage.getItem(this.storageKey);
      if (str) raw = JSON.parse(str);
    } catch (_err) {
      raw = null;
    }

    if (raw && typeof raw === 'object') {
      return this.migrate(raw, base);
    }

    // First-time launch: import legacy keys if present
    const migrated = this._importLegacyKeys(base);
    this.data = migrated;
    this.save();
    return migrated;
  }

  _importLegacyKeys(target) {
    try {
      const legacyAchStr = localStorage.getItem(LEGACY_ACHIEVEMENTS_KEY);
      if (legacyAchStr) {
        const parsed = JSON.parse(legacyAchStr);
        if (parsed && typeof parsed === 'object') {
          if (parsed.unlocked && typeof parsed.unlocked === 'object') {
            target.achievements.unlocked = { ...parsed.unlocked };
          }
          if (parsed.stats && typeof parsed.stats === 'object') {
            target.achievements.stats = {
              ...target.achievements.stats,
              ...parsed.stats,
            };
          }
        }
      }
    } catch (_err) {
      // Ignore legacy read error
    }

    try {
      const legacyGhostStr = localStorage.getItem(LEGACY_GHOST_KEY);
      if (legacyGhostStr) {
        const parsed = JSON.parse(legacyGhostStr);
        if (parsed && typeof parsed.bestLapTime === 'number' && Array.isArray(parsed.samples)) {
          const deskGhostKey = 'desk_racer_ghost_desk_v2';
          if (!localStorage.getItem(deskGhostKey)) {
            localStorage.setItem(deskGhostKey, legacyGhostStr);
          }
        }
      }
    } catch (_err) {
      // Ignore legacy ghost migration errors
    }

    return target;
  }

  migrate(raw, fallbackBase = createDefaultSave()) {
    const merged = deepClone(fallbackBase);

    if (raw.profile && typeof raw.profile === 'object') {
      merged.profile = { ...merged.profile, ...raw.profile };
    }
    if (raw.progression && typeof raw.progression === 'object') {
      merged.progression = {
        ...merged.progression,
        ...raw.progression,
        unlockedLevels: Array.isArray(raw.progression.unlockedLevels)
          ? Array.from(new Set(['desk', ...raw.progression.unlockedLevels]))
          : ['desk'],
      };
    }
    if (raw.vehicles && typeof raw.vehicles === 'object') {
      merged.vehicles.selectedVehicleId = raw.vehicles.selectedVehicleId || 'beach_buggy';
      merged.vehicles.unlockedVehicleIds = Array.isArray(raw.vehicles.unlockedVehicleIds)
        ? Array.from(new Set(['beach_buggy', ...raw.vehicles.unlockedVehicleIds]))
        : ['beach_buggy'];

      if (raw.vehicles.unlockedParts && typeof raw.vehicles.unlockedParts === 'object') {
        for (const slot of Object.keys(merged.vehicles.unlockedParts)) {
          const incoming = raw.vehicles.unlockedParts[slot];
          if (Array.isArray(incoming)) {
            merged.vehicles.unlockedParts[slot] = Array.from(
              new Set([...merged.vehicles.unlockedParts[slot], ...incoming])
            );
          }
        }
      }

      if (raw.vehicles.equippedByVehicle && typeof raw.vehicles.equippedByVehicle === 'object') {
        merged.vehicles.equippedByVehicle = {
          ...merged.vehicles.equippedByVehicle,
          ...raw.vehicles.equippedByVehicle,
        };
      }
    }
    if (raw.levels && typeof raw.levels === 'object') {
      merged.levels = deepClone(raw.levels);
    }
    if (raw.achievements && typeof raw.achievements === 'object') {
      if (raw.achievements.unlocked) {
        merged.achievements.unlocked = { ...raw.achievements.unlocked };
      }
      if (raw.achievements.stats) {
        merged.achievements.stats = {
          ...merged.achievements.stats,
          ...raw.achievements.stats,
        };
      }
    }
    if (raw.settings && typeof raw.settings === 'object') {
      merged.settings = {
        ...merged.settings,
        ...raw.settings,
      };
    }

    merged.version = SAVE_VERSION;
    return merged;
  }

  save() {
    this.data.profile.updatedAt = Date.now();
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch (_err) {
      // Ignore storage quota errors cleanly
    }
    this._emit();
  }

  getData() {
    return this.data;
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(partial) {
    this.data.settings = {
      ...this.data.settings,
      ...partial,
    };
    this.save();
    return this.data.settings;
  }

  getLevelRecord(levelId) {
    if (!this.data.levels[levelId]) {
      this.data.levels[levelId] = {
        bestTime: null,
        bestLap: null,
        bestPosition: null,
        bestStuntScore: 0,
        stars: 0,
        collectiblesFound: [],
        challengesCompleted: [],
        completed: false,
        playCount: 0,
      };
    }
    return this.data.levels[levelId];
  }

  recomputeTotalStars() {
    let sum = 0;
    for (const rec of Object.values(this.data.levels)) {
      sum += Number(rec?.stars || 0);
    }
    this.data.profile.totalStars = sum;
    return sum;
  }

  addCoins(amount) {
    const delta = Math.max(0, Math.round(amount || 0));
    this.data.profile.coins = Math.max(0, (this.data.profile.coins || 0) + delta);
    this.save();
    return this.data.profile.coins;
  }

  spendCoins(amount) {
    const cost = Math.max(0, Math.round(amount || 0));
    if ((this.data.profile.coins || 0) < cost) return false;
    this.data.profile.coins -= cost;
    this.save();
    return true;
  }

  unlockLevel(levelId) {
    if (!this.data.progression.unlockedLevels.includes(levelId)) {
      this.data.progression.unlockedLevels.push(levelId);
      this.save();
      return true;
    }
    return false;
  }

  isLevelUnlocked(levelId) {
    return this.data.progression.unlockedLevels.includes(levelId);
  }

  setLastPlayedLevel(levelId) {
    this.data.progression.lastPlayedLevel = levelId;
    this.save();
  }

  resetAll() {
    this.data = createDefaultSave();
    try {
      localStorage.removeItem(this.storageKey);
      localStorage.removeItem(LEGACY_ACHIEVEMENTS_KEY);
    } catch (_err) {
      // Ignore
    }
    this.save();
    return this.data;
  }
}

export const saveManager = new SaveManager();

import { saveManager } from './SaveManager.js';

/**
 * AchievementManager
 * Tracks live kart telemetry, lap records, drifting duration, stunts, shortcuts,
 * collectibles, and race wins across all 5 household worlds, persisted via SaveManager.
 */

export const ACHIEVEMENT_DEFS = [
  {
    id: 'first_victory',
    name: 'First Victory',
    category: 'Career',
    description: 'Win 1st Place in any race against AI opponents.',
    target: 1,
    unit: 'win',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} win`,
    tier: 'gold',
    icon: 'trophy',
  },
  {
    id: 'drift_king',
    name: 'Drift King',
    category: 'Drift',
    description: 'Hold a continuous high-speed drift for 1.8s without crashing.',
    target: 1.8,
    unit: 's',
    formatProgress: (v, target) => `${Math.min(v, target).toFixed(1)} / ${target.toFixed(1)}s`,
    tier: 'gold',
    icon: 'drift',
  },
  {
    id: 'speed_demon',
    name: 'Speed Demon',
    category: 'Speed',
    description: 'Reach a top scale speed of 102 km/h using turbo boost.',
    target: 102,
    unit: 'km/h',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} km/h`,
    tier: 'crimson',
    icon: 'bolt',
  },
  {
    id: 'mach_desktop',
    name: 'Mach Household',
    category: 'Speed',
    description: 'Sustain 80+ km/h for 3.0 continuous seconds with zero wall hits.',
    target: 3.0,
    unit: 's',
    formatProgress: (v, target) => `${Math.min(v, target).toFixed(1)} / ${target.toFixed(1)}s`,
    tier: 'cyan',
    icon: 'gauge',
  },
  {
    id: 'perfect_lap',
    name: 'Clean Racer',
    category: 'Precision',
    description: 'Complete a manual lap cleanly with zero guardrail crashes.',
    target: 1,
    unit: 'lap',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} lap`,
    tier: 'emerald',
    icon: 'shield',
  },
  {
    id: 'stunt_master',
    name: 'Stunt Master',
    category: 'Stunts',
    description: 'Score 2,000+ stunt points or hit a 4x trick combo in one race.',
    target: 2000,
    unit: 'pts',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} pts`,
    tier: 'gold',
    icon: 'sparkles',
  },
  {
    id: 'shortcut_specialist',
    name: 'Shortcut Specialist',
    category: 'Trackcraft',
    description: 'Discover and carve through 3 track shortcuts.',
    target: 3,
    unit: 'cuts',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} cuts`,
    tier: 'cyan',
    icon: 'bolt',
  },
  {
    id: 'collector',
    name: 'Household Collector',
    category: 'Collectibles',
    description: 'Collect 15 coins or stars scattered across tracks and ramps.',
    target: 15,
    unit: 'items',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} items`,
    tier: 'amber',
    icon: 'sparkles',
  },
  {
    id: 'ghost_hunter',
    name: 'Ghost Hunter',
    category: 'Rivalry',
    description: 'Beat your saved Best Lap Ghost record on any circuit.',
    target: 1,
    unit: 'record',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} record`,
    tier: 'cyan',
    icon: 'ghost',
  },
  {
    id: 'desk_chaos',
    name: 'Desk Chaos',
    category: 'Desktop',
    description: 'Topple or scatter 5 stationery props across the desk.',
    target: 5,
    unit: 'props',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} props`,
    tier: 'amber',
    icon: 'sparkles',
  },
  {
    id: 'bedroom_master',
    name: 'Bedroom Master',
    category: 'Worlds',
    description: 'Win 1st Place on Bedroom Stunt.',
    target: 1,
    unit: 'win',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} win`,
    tier: 'cyan',
    icon: 'trophy',
  },
  {
    id: 'living_legend',
    name: 'Living Room Legend',
    category: 'Worlds',
    description: 'Win 1st Place on Living Room GP.',
    target: 1,
    unit: 'win',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} win`,
    tier: 'amber',
    icon: 'trophy',
  },
  {
    id: 'kitchen_king',
    name: 'Kitchen King',
    category: 'Worlds',
    description: 'Win 1st Place on Kitchen Tile Dash.',
    target: 1,
    unit: 'win',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} win`,
    tier: 'emerald',
    icon: 'trophy',
  },
  {
    id: 'whole_house_champion',
    name: 'Whole House Champion',
    category: 'Finale',
    description: 'Win 1st Place on Whole House Tour.',
    target: 1,
    unit: 'win',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} win`,
    tier: 'platinum',
    icon: 'trophy',
  },
  {
    id: 'completionist',
    name: 'Completionist',
    category: 'Mastery',
    description: 'Earn at least 15 Stars across all 5 household worlds.',
    target: 15,
    unit: 'stars',
    formatProgress: (v, target) => `${Math.min(Math.round(v), target)} / ${target} stars`,
    tier: 'platinum',
    icon: 'trophy',
  },
];

export class AchievementManager {
  constructor(options = {}) {
    this.saveManager = options.saveManager || saveManager;
    this.currentDriftDuration = 0;
    this.currentFastCruiseDuration = 0;
    this.currentLapRailHits = 0;
    this.toppledPropIds = new Set();
    this.sessionRaceUnlocked = [];
    this._onUnlockCallbacks = [];
    this._onUpdateCallbacks = [];
  }

  get unlocked() {
    return this.saveManager.getData().achievements.unlocked;
  }

  get stats() {
    return this.saveManager.getData().achievements.stats;
  }

  save() {
    this.saveManager.save();
  }

  onUnlock(cb) {
    if (typeof cb === 'function') this._onUnlockCallbacks.push(cb);
  }

  onUpdate(cb) {
    if (typeof cb === 'function') this._onUpdateCallbacks.push(cb);
  }

  _notifyUpdate() {
    const snap = this.getSnapshot();
    for (const cb of this._onUpdateCallbacks) {
      try {
        cb(snap);
      } catch (_err) {
        // Ignore
      }
    }
  }

  _unlock(id) {
    const unlocked = this.unlocked;
    if (unlocked[id]) return false;
    const def = ACHIEVEMENT_DEFS.find((d) => d.id === id);
    if (!def) return false;

    unlocked[id] = { unlockedAt: Date.now() };
    this.sessionRaceUnlocked.push(id);
    this.save();

    const snap = this.getSnapshot();
    for (const cb of this._onUnlockCallbacks) {
      try {
        cb(def, snap);
      } catch (_err) {
        // Ignore
      }
    }
    this._notifyUpdate();
    return true;
  }

  resetRaceSession() {
    this.currentDriftDuration = 0;
    this.currentFastCruiseDuration = 0;
    this.currentLapRailHits = 0;
    this.sessionRaceUnlocked = [];
  }

  resetAllProgress() {
    this.saveManager.getData().achievements.unlocked = {};
    this.saveManager.getData().achievements.stats = {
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
    };
    this.toppledPropIds.clear();
    this.resetRaceSession();
    this.save();
    this._notifyUpdate();
  }

  updateTelemetry(dt, st) {
    if (!st || dt <= 0) return;

    const clampedDt = Math.min(dt, 0.1);
    const scaleKmh =
      typeof st.scaleKmh === 'number'
        ? st.scaleKmh
        : Math.round(Math.abs(st.speed || 0) * 102.35 * 3.6);

    const isManualLive = !st.autopilot && !st.countdownLocked && !st.victoryCruise && !st.paused;
    if (!isManualLive) return;

    let statsChanged = false;
    const stats = this.stats;

    if (scaleKmh > (stats.bestSpeedKmh || 0)) {
      stats.bestSpeedKmh = scaleKmh;
      statsChanged = true;
    }
    if (scaleKmh >= 102) this._unlock('speed_demon');

    const steerMag = Math.abs(st.steerInput !== undefined ? st.steerInput : st.turnRight || 0);
    const isActivelyDrifting =
      (st.isDrifting || steerMag > 0.35) &&
      Math.abs(st.speed || 0) > 0.08 &&
      !st.railImpactActive &&
      !st.airborne;

    if (isActivelyDrifting) {
      this.currentDriftDuration += clampedDt;
      if (this.currentDriftDuration > (stats.longestDriftSec || 0)) {
        stats.longestDriftSec = this.currentDriftDuration;
        statsChanged = true;
      }
      if (this.currentDriftDuration >= 1.8) this._unlock('drift_king');
    } else {
      this.currentDriftDuration = Math.max(0, this.currentDriftDuration - clampedDt * 2.5);
    }

    if (scaleKmh >= 80 && !st.railImpactActive) {
      this.currentFastCruiseDuration += clampedDt;
      if (this.currentFastCruiseDuration > (stats.bestCruiseSec || 0)) {
        stats.bestCruiseSec = this.currentFastCruiseDuration;
        statsChanged = true;
      }
      if (this.currentFastCruiseDuration >= 3.0) this._unlock('mach_desktop');
    } else if (st.railImpactActive || scaleKmh < 74) {
      this.currentFastCruiseDuration = 0;
    }

    if ((st.stuntScore || 0) >= 2000 || (st.stuntCombo || 1) >= 4) {
      this._unlock('stunt_master');
    }

    if (statsChanged) this.save();
  }

  onRailImpact(severity = 0.5) {
    if (severity >= 0.25) {
      this.currentLapRailHits += 1;
      this.currentFastCruiseDuration = 0;
    }
  }

  onShortcutTaken() {
    this.stats.shortcutsTaken = (this.stats.shortcutsTaken || 0) + 1;
    if (this.stats.shortcutsTaken >= 3) {
      this._unlock('shortcut_specialist');
    }
    this.save();
  }

  onCollectiblePicked() {
    this.stats.collectiblesFound = (this.stats.collectiblesFound || 0) + 1;
    if (this.stats.collectiblesFound >= 15) {
      this._unlock('collector');
    }
    this.save();
  }

  onLapComplete(lapTime, hadPreviousGhost, isNewGhostRecord) {
    if (typeof lapTime !== 'number' || lapTime <= 1.0) return false;
    const stats = this.stats;
    stats.totalLapsCompleted = (stats.totalLapsCompleted || 0) + 1;
    if (stats.bestLapSec === null || lapTime < stats.bestLapSec) {
      stats.bestLapSec = lapTime;
    }

    const wasCleanLap = this.currentLapRailHits === 0;
    if (wasCleanLap) {
      stats.cleanLapsCompleted = (stats.cleanLapsCompleted || 0) + 1;
      this._unlock('perfect_lap');
    }
    if (hadPreviousGhost && isNewGhostRecord) {
      stats.ghostWins = (stats.ghostWins || 0) + 1;
      this._unlock('ghost_hunter');
    }

    this.currentLapRailHits = 0;
    this.save();
    this._notifyUpdate();
    return wasCleanLap;
  }

  onRaceFinish(levelId, position, stuntScore = 0) {
    const stats = this.stats;
    stats.racesFinished = (stats.racesFinished || 0) + 1;
    stats.totalStuntScore = (stats.totalStuntScore || 0) + stuntScore;
    if (stuntScore >= 2000) this._unlock('stunt_master');

    if (position === 1) {
      stats.winsCount = (stats.winsCount || 0) + 1;
      this._unlock('first_victory');
      if (levelId === 'bedroom') this._unlock('bedroom_master');
      if (levelId === 'living') this._unlock('living_legend');
      if (levelId === 'kitchen') this._unlock('kitchen_king');
      if (levelId === 'wholeHouse') this._unlock('whole_house_champion');
    }

    const totalStars = this.saveManager.getData().profile.totalStars || 0;
    if (totalStars >= 15) {
      this._unlock('completionist');
    }

    this.save();
    this._notifyUpdate();
  }

  onPropToppled(propId) {
    if (propId && this.toppledPropIds.has(propId)) return;
    if (propId) this.toppledPropIds.add(propId);
    this.stats.propsToppled = Math.max((this.stats.propsToppled || 0) + 1, this.toppledPropIds.size);
    if (this.stats.propsToppled >= 5) this._unlock('desk_chaos');
    this.save();
    this._notifyUpdate();
  }

  getProgressValue(id) {
    const stats = this.stats;
    const totalStars = this.saveManager.getData().profile.totalStars || 0;
    switch (id) {
      case 'first_victory': return stats.winsCount || 0;
      case 'drift_king': return stats.longestDriftSec || 0;
      case 'speed_demon': return stats.bestSpeedKmh || 0;
      case 'mach_desktop': return stats.bestCruiseSec || 0;
      case 'perfect_lap': return stats.cleanLapsCompleted || 0;
      case 'stunt_master': return this.unlocked[id] ? 2000 : 0;
      case 'shortcut_specialist': return stats.shortcutsTaken || 0;
      case 'collector': return stats.collectiblesFound || 0;
      case 'ghost_hunter': return stats.ghostWins || 0;
      case 'desk_chaos': return stats.propsToppled || 0;
      case 'completionist': return totalStars;
      default: return this.unlocked[id] ? 1 : 0;
    }
  }

  getSnapshot() {
    const items = ACHIEVEMENT_DEFS.map((def) => {
      const record = this.unlocked[def.id] || null;
      const value = this.getProgressValue(def.id);
      const pct = record
        ? 100
        : Math.min(99, Math.max(0, Math.round((value / Math.max(0.001, def.target)) * 100)));
      return {
        ...def,
        isUnlocked: Boolean(record),
        unlockedAt: record ? record.unlockedAt : null,
        progressValue: value,
        progressPct: pct,
        progressLabel: record ? 'Unlocked' : def.formatProgress(value, def.target, this.stats),
      };
    });

    const unlockedCount = items.filter((i) => i.isUnlocked).length;
    return {
      items,
      unlockedCount,
      totalCount: items.length,
      stats: { ...this.stats },
      sessionRaceUnlocked: this.sessionRaceUnlocked.slice(),
    };
  }
}

export const achievementManager = new AchievementManager();

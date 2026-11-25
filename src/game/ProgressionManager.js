import { saveManager } from './SaveManager.js';
import { getAllLevels, getLevelDefinition } from '../levels/LevelCatalog.js';
import { vehicleManager } from '../vehicles/VehicleManager.js';
import { challengeManager } from './ChallengeManager.js';

export class ProgressionManager {
  constructor(saveMgr = saveManager, vehMgr = vehicleManager, chalMgr = challengeManager) {
    this.saveManager = saveMgr;
    this.vehicleManager = vehMgr;
    this.challengeManager = chalMgr;
  }

  getAllLevelProgress() {
    const levels = getAllLevels();
    const data = this.saveManager.getData();
    const totalStars = data.profile.totalStars || 0;

    return levels.map((lvl) => {
      const rec = this.saveManager.getLevelRecord(lvl.id);
      const unlocked =
        this.saveManager.isLevelUnlocked(lvl.id) ||
        (lvl.unlockRequirements?.minStars !== undefined && totalStars >= lvl.unlockRequirements.minStars);
      if (unlocked) {
        this.saveManager.unlockLevel(lvl.id);
      }
      return {
        ...lvl,
        unlocked,
        record: rec,
        challengesCompletedCount: (rec.challengesCompleted || []).length,
        challengesTotalCount: (lvl.challenges || []).length,
        collectiblesTotalCount: (lvl.collectibleLapPs || []).length,
      };
    });
  }

  computeStarsEarned(levelDef, position, stuntScore, challengesDoneCount) {
    const t = levelDef.starThresholds || {};
    let stars = 1;
    for (let s = 5; s >= 1; s--) {
      const req = t[s];
      if (!req) continue;
      const rankOk = req.rankMax === undefined || position <= req.rankMax;
      const stuntsOk = req.minStunts === undefined || stuntScore >= req.minStunts;
      const chalOk = req.minChallenges === undefined || challengesDoneCount >= req.minChallenges;
      if (rankOk && stuntsOk && chalOk) {
        stars = s;
        break;
      }
    }
    return Math.max(1, Math.min(5, stars));
  }

  recordRaceOutcome(levelId, summary) {
    const levelDef = getLevelDefinition(levelId);
    const rec = this.saveManager.getLevelRecord(levelId);
    const data = this.saveManager.getData();

    rec.playCount = (rec.playCount || 0) + 1;
    rec.completed = true;

    if (summary.totalTime > 0 && (rec.bestTime === null || summary.totalTime < rec.bestTime)) {
      rec.bestTime = summary.totalTime;
    }
    if (summary.bestLap > 0 && (rec.bestLap === null || summary.bestLap < rec.bestLap)) {
      rec.bestLap = summary.bestLap;
    }
    if (rec.bestPosition === null || summary.position < rec.bestPosition) {
      rec.bestPosition = summary.position;
    }
    if (summary.stuntScore > (rec.bestStuntScore || 0)) {
      rec.bestStuntScore = summary.stuntScore;
    }

    // Track unique collectibles found in this level
    const foundSet = new Set(rec.collectiblesFound || []);
    let newCollectiblesCount = 0;
    for (const cid of summary.collectedIds || []) {
      if (!foundSet.has(cid)) {
        foundSet.add(cid);
        newCollectiblesCount += 1;
      }
    }
    rec.collectiblesFound = Array.from(foundSet);

    // Evaluate challenges first so star-5 check can use completed challenges
    const challengeOutcome = this.challengeManager.evaluateRaceChallenges(levelId, summary);

    const starsEarned = this.computeStarsEarned(
      levelDef,
      summary.position,
      summary.stuntScore,
      challengeOutcome.totalCompletedForLevel
    );
    const prevStars = rec.stars || 0;
    rec.stars = Math.max(prevStars, starsEarned);
    const newStarsDelta = Math.max(0, rec.stars - prevStars);

    // Compute Coins reward
    const r = levelDef.rewards || { baseCoins: 80, firstPlaceBonus: 60, perStarCoins: 25 };
    let coinsEarned = r.baseCoins || 80;
    if (summary.position === 1) coinsEarned += r.firstPlaceBonus || 60;
    else if (summary.position <= 3) coinsEarned += Math.round((r.firstPlaceBonus || 60) * 0.45);
    coinsEarned += starsEarned * (r.perStarCoins || 20);
    coinsEarned += (summary.collectiblesThisRace || 0) * 10;
    for (const ch of challengeOutcome.newlyCompleted) {
      coinsEarned += ch.rewardCoins || 50;
    }

    // Update profile totals
    data.profile.coins = (data.profile.coins || 0) + coinsEarned;
    data.profile.totalRaces = (data.profile.totalRaces || 0) + 1;
    if (summary.position === 1) {
      data.profile.totalWins = (data.profile.totalWins || 0) + 1;
    }
    data.profile.totalStuntScore = (data.profile.totalStuntScore || 0) + (summary.stuntScore || 0);
    data.profile.totalCollectibles = (data.profile.totalCollectibles || 0) + newCollectiblesCount;
    const totalStars = this.saveManager.recomputeTotalStars();

    // Check Level Unlocks
    const newlyUnlockedLevels = [];
    if (r.unlocksNextLevel && this.saveManager.unlockLevel(r.unlocksNextLevel)) {
      newlyUnlockedLevels.push(getLevelDefinition(r.unlocksNextLevel));
    }
    for (const lvl of getAllLevels()) {
      if (
        lvl.unlockRequirements?.minStars !== undefined &&
        totalStars >= lvl.unlockRequirements.minStars &&
        this.saveManager.unlockLevel(lvl.id)
      ) {
        if (!newlyUnlockedLevels.some((x) => x.id === lvl.id)) {
          newlyUnlockedLevels.push(lvl);
        }
      }
    }

    // Check Star-based Vehicle Unlocks
    const newlyUnlockedVehicles = this.vehicleManager.syncStarUnlocks();

    this.saveManager.save();

    return {
      starsEarned,
      bestStars: rec.stars,
      newStarsDelta,
      coinsEarned,
      totalCoins: data.profile.coins,
      totalStars,
      challengeOutcome,
      newlyUnlockedLevels,
      newlyUnlockedVehicles,
    };
  }

  unlockAllForDev() {
    for (const lvl of getAllLevels()) {
      this.saveManager.unlockLevel(lvl.id);
    }
    this.vehicleManager.unlockAllForDev();
    this.saveManager.addCoins(2500);
  }
}

export const progressionManager = new ProgressionManager();

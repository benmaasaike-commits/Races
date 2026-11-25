import { getLevelDefinition } from '../levels/LevelCatalog.js';
import { saveManager } from './SaveManager.js';

export class ChallengeManager {
  constructor(saveMgr = saveManager) {
    this.saveManager = saveMgr;
  }

  getChallengesForLevel(levelId) {
    const level = getLevelDefinition(levelId);
    const rec = this.saveManager.getLevelRecord(levelId);
    const doneSet = new Set(rec.challengesCompleted || []);
    return (level.challenges || []).map((ch) => ({
      ...ch,
      completedPreviously: doneSet.has(ch.id),
      completedThisRun: false,
    }));
  }

  getAllLevelsChallengesSummary() {
    const levels = ['desk', 'bedroom', 'living', 'kitchen', 'wholeHouse'];
    return levels.map((id) => {
      const def = getLevelDefinition(id);
      const items = this.getChallengesForLevel(id);
      const completedCount = items.filter((c) => c.completedPreviously).length;
      return {
        levelId: id,
        levelName: def.name,
        themeColor: def.themeColor,
        unlocked: this.saveManager.isLevelUnlocked(id),
        items,
        completedCount,
        totalCount: items.length,
      };
    });
  }

  evaluateRaceChallenges(levelId, raceSummary) {
    const level = getLevelDefinition(levelId);
    const rec = this.saveManager.getLevelRecord(levelId);
    const doneSet = new Set(rec.challengesCompleted || []);
    const newlyCompleted = [];
    const results = [];

    for (const ch of level.challenges || []) {
      const alreadyDone = doneSet.has(ch.id);
      let met = false;
      switch (ch.type) {
        case 'finish_rank':
          met = (raceSummary.position || 99) <= ch.target;
          break;
        case 'stunt_score':
          met = (raceSummary.stuntScore || 0) >= ch.target;
          break;
        case 'collect_count':
          met = (raceSummary.collectiblesThisRace || 0) >= ch.target;
          break;
        case 'clean_laps':
          met = (raceSummary.cleanLapsInRace || 0) >= ch.target;
          break;
        case 'shortcut':
          met = (raceSummary.shortcutsUsed || 0) >= ch.target;
          break;
        default:
          met = false;
      }

      if (met && !alreadyDone) {
        doneSet.add(ch.id);
        newlyCompleted.push(ch);
      }

      results.push({
        ...ch,
        metThisRace: met,
        newlyCompleted: met && !alreadyDone,
        completed: alreadyDone || met,
      });
    }

    rec.challengesCompleted = Array.from(doneSet);
    this.saveManager.save();

    return {
      results,
      newlyCompleted,
      totalCompletedForLevel: rec.challengesCompleted.length,
    };
  }
}

export const challengeManager = new ChallengeManager();

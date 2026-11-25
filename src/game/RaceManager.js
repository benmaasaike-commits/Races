import { progressionManager } from './ProgressionManager.js';
import { achievementManager } from './AchievementManager.js';
import { getLevelDefinition } from '../levels/LevelCatalog.js';

/**
 * RaceManager
 * Coordinates an individual 3-lap race instance across any of the 5 worlds:
 * countdown -> racing -> pause/resume -> lap events & Lap-3 escalation -> collectibles/hazards -> finish results.
 */
export class RaceManager {
  constructor(options = {}) {
    this.levelId = options.levelId || 'desk';
    this.levelDef = getLevelDefinition(this.levelId);
    this.physicsCtrl = options.physicsCtrl || null;
    this.opponentMgr = options.opponentMgr || null;
    this.ghostMgr = options.ghostMgr || null;
    this.trackVisuals = options.trackVisuals || null;
    this.audioSynth = options.audioSynth || null;
    this.achievementMgr = options.achievementMgr || achievementManager;
    this.progressionMgr = options.progressionMgr || progressionManager;

    this.phase = 'idle'; // 'idle' | 'countdown' | 'racing' | 'paused' | 'finished'
    this.countdownTimer = 0;
    this.countdownStage = 0; // 1..5 lights, 6 = lights out
    this.lap3Escalated = false;

    this.collectedIds = [];
    this.cleanLapsInRace = 0;
    this.playerPosition = 6;
    this.standings = [];
    this.lastResults = null;

    this._onFinishCallbacks = [];
    this._onEventCallbacks = [];
  }

  onFinish(cb) {
    if (typeof cb === 'function') this._onFinishCallbacks.push(cb);
  }

  onEvent(cb) {
    if (typeof cb === 'function') this._onEventCallbacks.push(cb);
  }

  _emitEvent(type, payload = {}) {
    for (const cb of this._onEventCallbacks) {
      try {
        cb(type, payload);
      } catch (_err) {
        // Ignore
      }
    }
  }

  bindControllers({ physicsCtrl, opponentMgr, ghostMgr, trackVisuals, levelId }) {
    this.levelId = levelId || this.levelId;
    this.levelDef = getLevelDefinition(this.levelId);
    this.physicsCtrl = physicsCtrl;
    this.opponentMgr = opponentMgr;
    this.ghostMgr = ghostMgr;
    this.trackVisuals = trackVisuals;

    if (this.ghostMgr) {
      this.ghostMgr.setLevel(this.levelId);
    }

    if (this.physicsCtrl) {
      this.physicsCtrl.onLapComplete((lastLapTime, bestLapTime, lapIdx, totalTime, isFinish) => {
        const hadPrevGhost = this.ghostMgr ? this.ghostMgr.hasBestLap() : false;
        const isNewGhost = this.ghostMgr ? this.ghostMgr.onLapComplete(lastLapTime) : false;
        const wasClean = this.achievementMgr.onLapComplete(lastLapTime, hadPrevGhost, isNewGhost);
        if (wasClean) this.cleanLapsInRace += 1;

        if (!isFinish && lapIdx + 1 === this.levelDef.laps && !this.lap3Escalated) {
          this.lap3Escalated = true;
          this._emitEvent('final_lap', {
            lap: lapIdx + 1,
            escalated: Boolean(this.levelDef.lap3Escalation),
          });
        }

        this._emitEvent('lap_complete', {
          lapIdx,
          lastLapTime,
          bestLapTime,
          totalTime,
          isFinish,
          isNewGhost,
        });
      });

      this.physicsCtrl.onRaceFinish((finishTotalTime, lapTimes, bestLapTime) => {
        this._handleRaceFinish(finishTotalTime, lapTimes, bestLapTime);
      });

      this.physicsCtrl.onRailImpact((sev) => {
        this.achievementMgr.onRailImpact(sev);
        this.audioSynth?.playRailImpact?.(sev);
      });

      this.physicsCtrl.onJump((launchPower) => {
        this.audioSynth?.playJump?.(launchPower);
      });

      this.physicsCtrl.onLand((clean, impulse) => {
        this.audioSynth?.playLanding?.(clean, impulse);
      });

      this.physicsCtrl.onBoost((source) => {
        this.audioSynth?.playBoost?.(source);
      });

      this.physicsCtrl.onStunt((stuntEvent, totalStuntScore) => {
        this.audioSynth?.playStunt?.(stuntEvent.combo);
        this._emitEvent('stunt', { ...stuntEvent, totalStuntScore });
      });

      this.physicsCtrl.onCheckpoint((cp) => {
        this.audioSynth?.playCheckpoint?.();
        this._emitEvent('checkpoint', cp);
      });

      this.physicsCtrl.onShortcut((sc) => {
        this.achievementMgr.onShortcutTaken();
        this._emitEvent('shortcut', sc);
      });

      this.physicsCtrl.onHazard((sev) => {
        this.audioSynth?.playHazardHit?.(sev);
        this._emitEvent('hazard_hit', { severity: sev });
      });
    }
  }

  startRace({ skipCountdown = false } = {}) {
    if (!this.physicsCtrl) return;
    this.physicsCtrl.setAutopilot(false);
    this.physicsCtrl.setPaused(false);
    this.physicsCtrl.resetToStart();
    this.opponentMgr?.resetAll();
    this.trackVisuals?.resetInteractives?.();
    this.achievementMgr.resetRaceSession();

    this.collectedIds = [];
    this.cleanLapsInRace = 0;
    this.lap3Escalated = false;
    this.lastResults = null;

    if (this.ghostMgr) {
      this.ghostMgr.startRecording();
    }

    if (skipCountdown) {
      this.phase = 'racing';
      this.countdownTimer = 0;
      this.countdownStage = 6;
      this.physicsCtrl.notifyLightsOut();
      this._emitEvent('lights_out');
    } else {
      this.phase = 'countdown';
      this.countdownTimer = 0;
      this.countdownStage = 0;
      this.physicsCtrl.state.countdownLocked = true;
      this._emitEvent('countdown_start');
    }
  }

  pause() {
    if (this.phase !== 'racing' && this.phase !== 'countdown') return;
    this._phaseBeforePause = this.phase;
    this.phase = 'paused';
    this.physicsCtrl?.setPaused(true);
    this._emitEvent('paused');
  }

  resume() {
    if (this.phase !== 'paused') return;
    this.phase = this._phaseBeforePause || 'racing';
    this.physicsCtrl?.setPaused(false);
    this._emitEvent('resumed');
  }

  step(dt) {
    if (!this.physicsCtrl || this.phase === 'paused' || this.phase === 'idle') return;

    const clampedDt = Math.min(dt, 0.05);

    // Handle 5-light F1 Countdown
    if (this.phase === 'countdown') {
      this.countdownTimer += clampedDt;
      const targetStage = Math.min(6, Math.floor(this.countdownTimer / 0.55) + 1);
      if (targetStage > this.countdownStage) {
        this.countdownStage = targetStage;
        if (targetStage <= 5) {
          this.audioSynth?.playF1CountdownBeep?.(false);
          this._emitEvent('countdown_light', { lights: targetStage });
        } else {
          this.audioSynth?.playF1CountdownBeep?.(true);
          this.phase = 'racing';
          this.physicsCtrl.notifyLightsOut();
          this._emitEvent('lights_out');
        }
      }
    }

    const playerState = this.physicsCtrl.state;

    // Step Opponent racers
    this.opponentMgr?.step(clampedDt, playerState, this.lap3Escalated);

    // Update live standings (1st - 6th)
    if (this.opponentMgr) {
      this.standings = this.opponentMgr.getStandings(playerState);
      const playerEntry = this.standings.find((s) => s.isPlayer);
      this.playerPosition = playerEntry ? playerEntry.rank : 1;
    } else {
      this.playerPosition = 1;
    }

    // Track collectibles & active hazards
    if (this.trackVisuals && this.phase === 'racing' && !playerState.autopilot) {
      const picked = this.trackVisuals.checkCollectibles(playerState, this.collectedIds);
      for (const item of picked) {
        this.collectedIds.push(item.id);
        this.achievementMgr.onCollectiblePicked();
        this.audioSynth?.playCollectible?.(item.type);
        playerState.boostCharge = Math.min(1.0, playerState.boostCharge + 0.18);
        this.physicsCtrl.awardStunt(item.type === 'star' ? 'STAR PICKUP' : 'COIN PICKUP', item.type === 'star' ? 150 : 75);
        this._emitEvent('collectible', item);
      }

      this.trackVisuals.updateHazards(clampedDt, playerState, this.lap3Escalated, (hazard) => {
        const didHit = this.physicsCtrl.applyHazardHit(0.65, hazard.lateral >= 0 ? -0.0025 : 0.0025);
        if (didHit) {
          this._emitEvent('hazard_hit', { hazard });
        }
      });
    }

    // Record Ghost sample
    if (this.ghostMgr && this.phase === 'racing' && !playerState.autopilot && playerState.raceClockActive) {
      this.ghostMgr.recordSample(playerState.currentLapTime, playerState);
    }

    // Telemetry achievements
    this.achievementMgr.updateTelemetry(clampedDt, playerState);
  }

  _handleRaceFinish(finishTotalTime, lapTimes, bestLapTime) {
    if (this.phase === 'finished') return;
    this.phase = 'finished';

    const playerState = this.physicsCtrl.state;
    const ghostBest = this.ghostMgr?.bestLapTime || null;
    const summary = {
      levelId: this.levelId,
      levelDef: this.levelDef,
      position: this.playerPosition || 1,
      totalRacesCount: this.standings.length || 6,
      totalTime: finishTotalTime,
      bestLap: bestLapTime || lapTimes[0] || finishTotalTime,
      lapTimes: lapTimes.slice(),
      stuntScore: playerState.stuntScore || 0,
      collectiblesThisRace: this.collectedIds.length,
      collectiblesTotal: (this.levelDef.collectibleLapPs || []).length,
      collectedIds: this.collectedIds.slice(),
      cleanLapsInRace: this.cleanLapsInRace,
      shortcutsUsed: playerState.shortcutsUsedCount || 0,
      ghostBestLap: ghostBest,
      standings: this.standings.slice(),
    };

    const progressionOutcome = this.progressionMgr.recordRaceOutcome(this.levelId, summary);
    this.achievementMgr.onRaceFinish(this.levelId, summary.position, summary.stuntScore);

    this.lastResults = {
      ...summary,
      ...progressionOutcome,
      sessionAchievements: this.achievementMgr.sessionRaceUnlocked.slice(),
    };

    this.audioSynth?.playRaceFinishFanfare?.();
    this._emitEvent('race_finished', this.lastResults);

    for (const cb of this._onFinishCallbacks) {
      try {
        cb(this.lastResults);
      } catch (_err) {
        // Ignore
      }
    }
  }
}

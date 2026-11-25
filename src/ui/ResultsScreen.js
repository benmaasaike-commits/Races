import { getNextLevel } from '../levels/LevelCatalog.js';

function formatClock(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return '00:00.00';
  const totalCs = Math.floor(sec * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function rankOrdinal(rank) {
  if (rank === 1) return '1ST PLACE';
  if (rank === 2) return '2ND PLACE';
  if (rank === 3) return '3RD PLACE';
  return `${rank}TH PLACE`;
}

export class ResultsScreen {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'screen-results';
    this.root.className = 'ui-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.container.appendChild(this.root);
  }

  render(res) {
    const nextLvl = getNextLevel(res.levelId);
    const starsStr = Array.from({ length: 5 }, (_, i) => (i < (res.starsEarned || 1) ? '★' : '☆')).join('');

    const challengesHtml = (res.challengeOutcome?.results || [])
      .map(
        (ch) => `
        <div class="res-ch-row ${ch.completed ? 'is-done' : ''}">
          <span class="res-ch-icon">${ch.completed ? '✓' : '○'}</span>
          <span class="res-ch-name">${ch.name}</span>
          <span class="res-ch-desc">${ch.description}</span>
          <span class="res-ch-tag">${ch.newlyCompleted ? `+${ch.rewardCoins} COINS` : ch.completed ? 'DONE' : 'OPEN'}</span>
        </div>
      `
      )
      .join('');

    const unlocks = [];
    for (const lvl of res.newlyUnlockedLevels || []) {
      unlocks.push(`TRACK UNLOCKED: ${lvl.name.toUpperCase()}`);
    }
    for (const veh of res.newlyUnlockedVehicles || []) {
      unlocks.push(`VEHICLE UNLOCKED: ${veh.name.toUpperCase()}`);
    }

    const ghostCompare = res.ghostBestLap
      ? `BEST GHOST LAP: ${formatClock(res.ghostBestLap)}`
      : 'GHOST RECORD ESTABLISHED';

    this.root.innerHTML = `
      <div class="ui-modal-card res-card">
        <div class="screen-eyebrow">${res.levelDef?.name?.toUpperCase() || 'RACE COMPLETE'} · 3 LAPS</div>
        <h2 class="res-rank-headline ${res.position <= 3 ? 'is-podium' : ''}">${rankOrdinal(res.position || 1)}</h2>
        <div class="res-stars-row">${starsStr}</div>

        <div class="res-telemetry-grid">
          <div class="res-stat-box">
            <span class="res-stat-k">TOTAL TIME</span>
            <span class="res-stat-v">${formatClock(res.totalTime)}</span>
          </div>
          <div class="res-stat-box">
            <span class="res-stat-k">BEST LAP</span>
            <span class="res-stat-v">${formatClock(res.bestLap)}</span>
          </div>
          <div class="res-stat-box">
            <span class="res-stat-k">STUNT SCORE</span>
            <span class="res-stat-v">${res.stuntScore || 0}</span>
          </div>
          <div class="res-stat-box">
            <span class="res-stat-k">COLLECTIBLES</span>
            <span class="res-stat-v">${res.collectiblesThisRace || 0}/${res.collectiblesTotal || 0}</span>
          </div>
          <div class="res-stat-box">
            <span class="res-stat-k">REWARD</span>
            <span class="res-stat-v mm-coin">+${res.coinsEarned || 0} COINS</span>
          </div>
          <div class="res-stat-box">
            <span class="res-stat-k">TOTAL STARS</span>
            <span class="res-stat-v">★ ${res.totalStars || 0}/25</span>
          </div>
        </div>

        <div class="res-ghost-bar">${ghostCompare}</div>

        ${
          unlocks.length > 0
            ? `<div class="res-unlocks-box">${unlocks.map((u) => `<div class="res-unlock-pill">${u}</div>`).join('')}</div>`
            : ''
        }

        <div class="res-challenges-list">
          <div class="gar-section-title">LEVEL CHALLENGES</div>
          ${challengesHtml}
        </div>

        <div class="res-actions-row">
          ${
            nextLvl
              ? `<button id="res-btn-next" class="ui-btn ui-btn-primary" type="button">NEXT: ${nextLvl.name.toUpperCase()}</button>`
              : ''
          }
          <button id="res-btn-retry" class="ui-btn ${nextLvl ? 'ui-btn-secondary' : 'ui-btn-primary'}" type="button">RACE AGAIN</button>
          <button id="res-btn-garage" class="ui-btn ui-btn-secondary" type="button">GARAGE</button>
          <button id="res-btn-worlds" class="ui-btn ui-btn-secondary" type="button">WORLD SELECT</button>
          <button id="res-btn-menu" class="ui-btn ui-btn-secondary" type="button">MAIN MENU</button>
        </div>
      </div>
    `;

    this.root.querySelector('#res-btn-next')?.addEventListener('click', () => {
      if (nextLvl) this.callbacks.onNextLevel?.(nextLvl.id);
    });
    this.root.querySelector('#res-btn-retry')?.addEventListener('click', () => this.callbacks.onRetry?.(res.levelId));
    this.root.querySelector('#res-btn-garage')?.addEventListener('click', () => this.callbacks.onOpenGarage?.());
    this.root.querySelector('#res-btn-worlds')?.addEventListener('click', () => this.callbacks.onOpenWorlds?.());
    this.root.querySelector('#res-btn-menu')?.addEventListener('click', () => this.callbacks.onMainMenu?.());
  }

  show(results) {
    this.render(results);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }
}

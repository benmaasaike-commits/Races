function formatRaceClock(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '--:--.--';
  const totalCs = Math.floor(sec * 100);
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const s = totalSec % 60;
  const m = Math.floor(totalSec / 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function buildTrackSvgPath(lvl) {
  if (!lvl.controlPoints || lvl.controlPoints.length < 3) {
    // Desk circuit stylized closed path
    return 'M 18 42 C 16 14, 48 12, 52 24 C 55 34, 72 16, 86 24 C 95 30, 88 52, 68 52 L 24 52 Z';
  }
  const pts = lvl.controlPoints;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[2] < minZ) minZ = p[2];
    if (p[2] > maxZ) maxZ = p[2];
  }
  const spanX = Math.max(0.2, maxX - minX);
  const spanZ = Math.max(0.2, maxZ - minZ);
  const norm = pts.map((p) => [
    10 + ((p[0] - minX) / spanX) * 80,
    10 + ((p[2] - minZ) / spanZ) * 44,
  ]);
  return norm.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`).join(' ') + ' Z';
}

export class WorldSelect {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'screen-world-select';
    this.root.className = 'ui-screen ui-world-select hidden';
    this.container.appendChild(this.root);
  }

  render({ levelProgress, selectedLevelId, profile }) {
    const cardsHtml = levelProgress
      .map((lvl) => {
        const rec = lvl.record || {};
        const stars = rec.stars || 0;
        const starIcons = Array.from({ length: 5 }, (_, i) => (i < stars ? '★' : '☆')).join('');
        const isSelected = lvl.id === selectedLevelId;
        const diffClass = `diff-${(lvl.difficulty || 'EASY').toLowerCase()}`;
        const svgPath = buildTrackSvgPath(lvl);

        return `
          <div class="ws-card ${lvl.unlocked ? 'is-unlocked' : 'is-locked'} ${isSelected ? 'is-selected' : ''}" data-level-id="${lvl.id}">
            <div class="ws-card-top">
              <span class="ws-world-tag" style="--lvl-color: ${lvl.themeColor}">${lvl.order}. ${lvl.world.toUpperCase()}</span>
              <span class="ws-diff-badge ${diffClass}">${lvl.difficulty}</span>
            </div>

            <div class="ws-track-preview">
              <svg viewBox="0 0 100 64" class="ws-track-svg" aria-hidden="true">
                <path d="${svgPath}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>
                <path d="${svgPath}" fill="none" stroke="${lvl.themeColor}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
              </svg>
              ${!lvl.unlocked ? `<div class="ws-lock-overlay"><span class="ws-lock-icon">🔒</span><span class="ws-lock-text">${lvl.unlockRequirements?.label || 'Locked'}</span></div>` : ''}
            </div>

            <h3 class="ws-card-title">${lvl.name}</h3>
            <p class="ws-card-desc">${lvl.description}</p>

            <div class="ws-stats-grid">
              <div class="ws-stat">
                <span class="ws-stat-k">STARS</span>
                <span class="ws-stat-v ws-stars">${starIcons}</span>
              </div>
              <div class="ws-stat">
                <span class="ws-stat-k">BEST TIME</span>
                <span class="ws-stat-v">${formatRaceClock(rec.bestTime)}</span>
              </div>
              <div class="ws-stat">
                <span class="ws-stat-k">CHALLENGES</span>
                <span class="ws-stat-v">${lvl.challengesCompletedCount}/${lvl.challengesTotalCount}</span>
              </div>
              <div class="ws-stat">
                <span class="ws-stat-k">COLLECTIBLES</span>
                <span class="ws-stat-v">${(rec.collectiblesFound || []).length}/${lvl.collectiblesTotalCount}</span>
              </div>
            </div>

            <div class="ws-card-footer">
              <button
                class="ui-btn ${lvl.unlocked ? 'ui-btn-primary' : 'ui-btn-disabled'} ws-race-btn"
                data-race-level="${lvl.id}"
                type="button"
                ${lvl.unlocked ? '' : 'disabled'}
              >
                ${lvl.unlocked ? 'RACE THIS TRACK' : 'LOCKED'}
              </button>
            </div>
          </div>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="screen-panel ws-panel">
        <div class="screen-header">
          <div>
            <div class="screen-eyebrow">5 HOUSEHOLD CIRCUITS · 3 LAPS EACH</div>
            <h2 class="screen-title">WORLD &amp; TRACK SELECT</h2>
          </div>
          <div class="screen-header-right">
            <div class="header-currency">★ ${profile.totalStars || 0}/25 &nbsp;·&nbsp; <span class="mm-coin">${profile.coins || 0} COINS</span></div>
            <button id="ws-btn-garage" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">GARAGE</button>
            <button id="ws-btn-back" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">BACK</button>
          </div>
        </div>
        <div class="ws-grid">${cardsHtml}</div>
      </div>
    `;

    this.root.querySelector('#ws-btn-back')?.addEventListener('click', () => this.callbacks.onBack?.());
    this.root.querySelector('#ws-btn-garage')?.addEventListener('click', () => this.callbacks.onOpenGarage?.());

    this.root.querySelectorAll('[data-race-level]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lvlId = btn.getAttribute('data-race-level');
        if (lvlId) this.callbacks.onSelectAndRace?.(lvlId);
      });
    });
  }

  show(context) {
    this.render(context);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }
}

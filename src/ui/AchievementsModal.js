export class AchievementsModal {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.confirmingReset = false;
    this.root = document.createElement('div');
    this.root.id = 'achievements-modal-overlay';
    this.root.className = 'ui-modal-overlay achievements-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'achievements-modal-title');
    this.container.appendChild(this.root);
  }

  render(snapshot, totalStars = 0) {
    const stats = snapshot.stats || {};
    const itemsHtml = (snapshot.items || [])
      .map(
        (item) => `
        <div class="ach-badge-card ${item.isUnlocked ? 'is-unlocked' : ''} tier-${item.tier || 'gold'}">
          <div class="ach-badge-icon">${item.isUnlocked ? '★' : '☆'}</div>
          <div class="ach-badge-content">
            <div class="ach-badge-top-row">
              <span class="ach-badge-name">${item.name}</span>
              <span class="ach-badge-meta">${item.category}</span>
            </div>
            <p class="ach-badge-desc">${item.description}</p>
            <div class="ach-badge-progress-row">
              <div class="ach-progress-track">
                <div class="ach-progress-fill" style="width: ${item.progressPct}%"></div>
              </div>
              <span class="ach-progress-text">${item.progressLabel}</span>
            </div>
          </div>
        </div>
      `
      )
      .join('');

    this.root.innerHTML = `
      <div class="ui-modal-card achievements-dialog-card">
        <div class="ach-modal-header">
          <div class="ach-modal-title-group">
            <div class="screen-eyebrow">CAREER MILESTONES · TELEMETRY</div>
            <h2 id="achievements-modal-title" class="ach-modal-title">BADGES &amp; MILESTONES</h2>
            <div id="ach-modal-summary" class="ach-modal-summary">
              ${snapshot.unlockedCount} of ${snapshot.totalCount} unlocked · Top ${Math.round(stats.bestSpeedKmh || 0)} km/h · Drift ${(stats.longestDriftSec || 0).toFixed(1)}s · Stars ${totalStars}/25
            </div>
          </div>
          <div class="ach-modal-actions">
            ${
              this.confirmingReset
                ? `<button id="btn-ach-confirm-reset" class="ui-btn ui-btn-danger ui-btn-sm" type="button">CONFIRM RESET</button>
                   <button id="btn-ach-cancel-reset" class="ach-reset-btn" type="button">Cancel</button>`
                : `<button id="btn-ach-reset" class="ach-reset-btn" type="button">Reset Progress</button>`
            }
            <button id="btn-ach-close" class="ach-close-btn" type="button" aria-label="Close Achievements">×</button>
          </div>
        </div>
        <div id="achievements-grid" class="achievements-grid">${itemsHtml}</div>
      </div>
    `;

    this.root.querySelector('#btn-ach-close')?.addEventListener('click', () => {
      this.confirmingReset = false;
      this.callbacks.onClose?.();
    });
    this.root.querySelector('#btn-ach-reset')?.addEventListener('click', () => {
      this.confirmingReset = true;
      this.render(snapshot, totalStars);
    });
    this.root.querySelector('#btn-ach-cancel-reset')?.addEventListener('click', () => {
      this.confirmingReset = false;
      this.render(snapshot, totalStars);
    });
    this.root.querySelector('#btn-ach-confirm-reset')?.addEventListener('click', () => {
      this.confirmingReset = false;
      this.callbacks.onResetProgress?.();
    });

    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) {
        this.confirmingReset = false;
        this.callbacks.onClose?.();
      }
    });
  }

  show(snapshot, totalStars = 0) {
    this.confirmingReset = false;
    this.render(snapshot, totalStars);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.confirmingReset = false;
    this.root.classList.add('hidden');
  }

  isOpen() {
    return !this.root.classList.contains('hidden');
  }
}

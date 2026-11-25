export class ChallengesModal {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'modal-challenges';
    this.root.className = 'ui-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'challenges-modal-title');
    this.container.appendChild(this.root);
    this.activeLevelId = 'desk';
  }

  render(summaryList = []) {
    if (!summaryList.length) return;
    if (!summaryList.some((s) => s.levelId === this.activeLevelId)) {
      this.activeLevelId = summaryList[0].levelId;
    }

    const totalDone = summaryList.reduce((acc, s) => acc + s.completedCount, 0);
    const totalAll = summaryList.reduce((acc, s) => acc + s.totalCount, 0);
    const activeWorld = summaryList.find((s) => s.levelId === this.activeLevelId) || summaryList[0];

    const tabsHtml = summaryList
      .map(
        (s) => `
        <button
          class="gar-slot-tab ${s.levelId === activeWorld.levelId ? 'active' : ''}"
          data-chal-lvl="${s.levelId}"
          type="button"
        >
          ${s.levelName} (${s.completedCount}/${s.totalCount})
        </button>
      `
      )
      .join('');

    const itemsHtml = (activeWorld.items || [])
      .map(
        (ch) => `
        <div class="chal-row ${ch.completedPreviously ? 'is-done' : ''}">
          <div class="chal-status-icon">${ch.completedPreviously ? '✓' : '○'}</div>
          <div class="chal-body">
            <div class="chal-title-row">
              <span class="chal-name">${ch.name}</span>
              <span class="chal-reward">${ch.completedPreviously ? 'COMPLETED' : `+${ch.rewardCoins} COINS`}</span>
            </div>
            <div class="chal-desc">${ch.description}</div>
          </div>
        </div>
      `
      )
      .join('');

    this.root.innerHTML = `
      <div class="ui-modal-card challenges-dialog-card">
        <div class="ach-modal-header">
          <div class="ach-modal-title-group">
            <div class="screen-eyebrow">5 HOUSEHOLD WORLDS · BONUS REWARDS</div>
            <h2 id="challenges-modal-title" class="ach-modal-title">TRACK CHALLENGES</h2>
            <div class="ach-modal-summary">${totalDone} of ${totalAll} challenges completed</div>
          </div>
          <div class="ach-modal-actions">
            ${
              activeWorld.unlocked
                ? `<button id="chal-btn-race" class="ui-btn ui-btn-primary ui-btn-sm" type="button">RACE ${activeWorld.levelName.toUpperCase()}</button>`
                : ''
            }
            <button id="chal-btn-close" class="ach-close-btn" type="button" aria-label="Close Challenges">×</button>
          </div>
        </div>

        <div class="chal-tabs-row">${tabsHtml}</div>
        <div class="chal-list">${itemsHtml}</div>
      </div>
    `;

    this.root.querySelector('#chal-btn-close')?.addEventListener('click', () => this.callbacks.onClose?.());
    this.root.querySelector('#chal-btn-race')?.addEventListener('click', () => {
      this.callbacks.onRaceLevel?.(activeWorld.levelId);
    });

    this.root.querySelectorAll('[data-chal-lvl]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeLevelId = tab.getAttribute('data-chal-lvl') || 'desk';
        this.render(summaryList);
      });
    });

    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.callbacks.onClose?.();
    });
  }

  show(summaryList, preferredLevelId) {
    if (preferredLevelId) this.activeLevelId = preferredLevelId;
    this.render(summaryList);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  isOpen() {
    return !this.root.classList.contains('hidden');
  }
}

import { getLevelDefinition } from '../levels/LevelCatalog.js';
import { getVehicleDefinition } from '../vehicles/VehicleDefinitions.js';

export class MainMenu {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'screen-main-menu';
    this.root.className = 'ui-screen ui-main-menu hidden';
    this.container.appendChild(this.root);
  }

  render({ saveData, levelProgress }) {
    const profile = saveData.profile || {};
    const selectedLevelId = saveData.progression?.lastPlayedLevel || 'desk';
    const currentLevel = getLevelDefinition(selectedLevelId);
    const currentVehicle = getVehicleDefinition(saveData.vehicles?.selectedVehicleId || 'beach_buggy');
    const devMode = Boolean(saveData.settings?.developerMode);
    const totalPossibleStars = (levelProgress?.length || 5) * 5;

    this.root.innerHTML = `
      <div class="mm-shell">
        <div class="mm-hero-panel">
          <div class="mm-eyebrow">MICRO HOUSEHOLD ARCADE RACING</div>
          <h1 class="mm-logo">RACES</h1>
          <p class="mm-tagline">
            Shrink down into a pocket-sized beach buggy and tear across desks, bedrooms, living rooms, kitchens, and the whole house.
          </p>

          <div class="mm-status-strip">
            <div class="mm-stat-pill">
              <span class="mm-stat-label">STARS</span>
              <span class="mm-stat-val">★ ${profile.totalStars || 0} / ${totalPossibleStars}</span>
            </div>
            <div class="mm-stat-pill">
              <span class="mm-stat-label">COINS</span>
              <span class="mm-stat-val mm-coin">${profile.coins || 0}</span>
            </div>
            <div class="mm-stat-pill">
              <span class="mm-stat-label">WINS</span>
              <span class="mm-stat-val">${profile.totalWins || 0}</span>
            </div>
          </div>

          <div class="mm-active-loadout">
            <div class="mm-loadout-item">
              <span class="mm-loadout-key">TRACK</span>
              <span class="mm-loadout-val">${currentLevel.name}</span>
            </div>
            <div class="mm-loadout-item">
              <span class="mm-loadout-key">VEHICLE</span>
              <span class="mm-loadout-val">${currentVehicle.name}</span>
            </div>
          </div>

          <div class="mm-primary-actions">
            <button id="mm-btn-play" class="ui-btn ui-btn-primary mm-btn-play" type="button">
              <span>RACE NOW</span>
              <span class="ui-btn-sub">${currentLevel.name.toUpperCase()}</span>
            </button>
            <div class="mm-secondary-grid">
              <button id="mm-btn-worlds" class="ui-btn ui-btn-secondary" type="button">WORLD SELECT</button>
              <button id="mm-btn-garage" class="ui-btn ui-btn-secondary" type="button">GARAGE</button>
              <button id="mm-btn-challenges" class="ui-btn ui-btn-secondary" type="button">CHALLENGES</button>
              <button id="mm-btn-achievements" class="ui-btn ui-btn-secondary" type="button">ACHIEVEMENTS</button>
              <button id="mm-btn-settings" class="ui-btn ui-btn-secondary" type="button">SETTINGS</button>
              ${devMode ? `<button id="mm-btn-dev" class="ui-btn ui-btn-dev" type="button">DEV TOOLS</button>` : ''}
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#mm-btn-play')?.addEventListener('click', () => this.callbacks.onPlay?.(selectedLevelId));
    this.root.querySelector('#mm-btn-worlds')?.addEventListener('click', () => this.callbacks.onOpenWorlds?.());
    this.root.querySelector('#mm-btn-garage')?.addEventListener('click', () => this.callbacks.onOpenGarage?.());
    this.root.querySelector('#mm-btn-challenges')?.addEventListener('click', () => this.callbacks.onOpenChallenges?.());
    this.root.querySelector('#mm-btn-achievements')?.addEventListener('click', () => this.callbacks.onOpenAchievements?.());
    this.root.querySelector('#mm-btn-settings')?.addEventListener('click', () => this.callbacks.onOpenSettings?.());
    this.root.querySelector('#mm-btn-dev')?.addEventListener('click', () => this.callbacks.onOpenDev?.());
  }

  show(context) {
    this.render(context);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }
}

const STAT_KEYS = [
  { key: 'speed', label: 'TOP SPEED' },
  { key: 'acceleration', label: 'ACCEL' },
  { key: 'grip', label: 'GRIP' },
  { key: 'drift', label: 'DRIFT' },
  { key: 'jump', label: 'JUMP' },
  { key: 'boost', label: 'BOOST' },
];

export class GarageScreen {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeSlot = 'paint';
    this.root = document.createElement('div');
    this.root.id = 'screen-garage';
    this.root.className = 'ui-screen ui-garage hidden';
    this.container.appendChild(this.root);
  }

  render({ vehicles, activeProfile, customCatalog, profile }) {
    const selectedVeh = vehicles.find((v) => v.selected) || vehicles[0];
    const stats = activeProfile?.uiStats || selectedVeh.stats;

    const vehCards = vehicles
      .map((v) => {
        const isSel = v.selected;
        const lockText = !v.unlocked ? `${v.costCoins} COINS or ★${v.unlockRule?.stars || ''}` : isSel ? 'EQUIPPED' : 'OWNED';
        return `
          <button
            class="gar-veh-btn ${isSel ? 'is-selected' : ''} ${v.unlocked ? 'is-owned' : 'is-locked'}"
            data-veh-id="${v.id}"
            type="button"
          >
            <div class="gar-veh-name">${v.name}</div>
            <div class="gar-veh-tag">${v.tagline}</div>
            <div class="gar-veh-badge">${lockText}</div>
          </button>
        `;
      })
      .join('');

    const statBars = STAT_KEYS.map(({ key, label }) => {
      const val = Math.min(10, Math.max(1, stats[key] || 5));
      return `
        <div class="gar-stat-row">
          <span class="gar-stat-label">${label}</span>
          <div class="gar-stat-track">
            <div class="gar-stat-fill" style="width: ${val * 10}%"></div>
          </div>
          <span class="gar-stat-num">${val}</span>
        </div>
      `;
    }).join('');

    const slotTabs = customCatalog
      .map(
        (slot) => `
        <button class="gar-slot-tab ${slot.id === this.activeSlot ? 'active' : ''}" data-slot-id="${slot.id}" type="button">
          ${slot.label}
        </button>
      `
      )
      .join('');

    const activeCatalog = customCatalog.find((s) => s.id === this.activeSlot) || customCatalog[0];
    const partCards = (activeCatalog?.items || [])
      .map((item) => {
        const swatchHex = item.primaryHex ?? item.rimHex ?? item.colorHex ?? item.beamHex ?? item.accentHex ?? 0x38bdf8;
        const cssHex = `#${swatchHex.toString(16).padStart(6, '0')}`;
        const status = item.equipped ? 'EQUIPPED' : item.unlocked ? 'EQUIP' : `${item.costCoins} COINS`;
        return `
          <button
            class="gar-part-card ${item.equipped ? 'is-equipped' : ''} ${item.unlocked ? 'is-owned' : 'is-locked'}"
            data-slot="${activeCatalog.id}"
            data-part-id="${item.id}"
            type="button"
          >
            <span class="gar-swatch" style="background: ${cssHex}"></span>
            <span class="gar-part-name">${item.name}</span>
            <span class="gar-part-status">${status}</span>
          </button>
        `;
      })
      .join('');

    const needsPurchase = !selectedVeh.unlocked;
    const canAffordVeh = (profile.coins || 0) >= (selectedVeh.costCoins || 0);

    this.root.innerHTML = `
      <div class="gar-layout">
        <div class="gar-top-bar">
          <div>
            <div class="screen-eyebrow">3D VEHICLE WORKSHOP</div>
            <h2 class="screen-title">GARAGE &amp; TUNING</h2>
          </div>
          <div class="screen-header-right">
            <div class="header-currency">★ ${profile.totalStars || 0}/25 &nbsp;·&nbsp; <span class="mm-coin">${profile.coins || 0} COINS</span></div>
            <button id="gar-btn-race" class="ui-btn ui-btn-primary ui-btn-sm" type="button">RACE TRACK</button>
            <button id="gar-btn-back" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">BACK</button>
          </div>
        </div>

        <div class="gar-columns">
          <aside class="gar-left-col">
            <div class="gar-section-title">VEHICLES (5)</div>
            <div class="gar-veh-list">${vehCards}</div>
          </aside>

          <div class="gar-center-spacer">
            <div class="gar-turntable-hint">LIVE 3D PREVIEW · ${selectedVeh.name.toUpperCase()}</div>
            ${
              needsPurchase
                ? `<div class="gar-unlock-banner">
                    <span>${selectedVeh.unlockRule?.label || ''}</span>
                    <button id="gar-btn-buy-veh" class="ui-btn ${canAffordVeh ? 'ui-btn-primary' : 'ui-btn-disabled'} ui-btn-sm" type="button" ${canAffordVeh ? '' : 'disabled'}>
                      UNLOCK (${selectedVeh.costCoins} COINS)
                    </button>
                   </div>`
                : ''
            }
          </div>

          <aside class="gar-right-col">
            <div class="gar-info-box">
              <div class="gar-veh-headline">${selectedVeh.name}</div>
              <p class="gar-veh-desc">${selectedVeh.description}</p>
              <div class="gar-stats-list">${statBars}</div>
            </div>

            <div class="gar-custom-box">
              <div class="gar-section-title">CUSTOMIZATION</div>
              <div class="gar-slot-tabs">${slotTabs}</div>
              <div class="gar-parts-grid">${partCards}</div>
            </div>
          </aside>
        </div>
      </div>
    `;

    this.root.querySelector('#gar-btn-back')?.addEventListener('click', () => this.callbacks.onBack?.());
    this.root.querySelector('#gar-btn-race')?.addEventListener('click', () => this.callbacks.onRace?.());
    this.root.querySelector('#gar-btn-buy-veh')?.addEventListener('click', () => {
      this.callbacks.onPurchaseVehicle?.(selectedVeh.id);
    });

    this.root.querySelectorAll('[data-veh-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const vid = btn.getAttribute('data-veh-id');
        if (vid) this.callbacks.onSelectVehicle?.(vid);
      });
    });

    this.root.querySelectorAll('[data-slot-id]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeSlot = tab.getAttribute('data-slot-id') || 'paint';
        this.callbacks.onRefresh?.();
      });
    });

    this.root.querySelectorAll('[data-part-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const slot = card.getAttribute('data-slot');
        const partId = card.getAttribute('data-part-id');
        if (slot && partId) this.callbacks.onSelectPart?.(selectedVeh.id, slot, partId);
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

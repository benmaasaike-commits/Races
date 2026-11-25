export class DeveloperToolsModal {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'modal-dev-tools';
    this.root.className = 'ui-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.container.appendChild(this.root);
  }

  render(state = {}) {
    const dev = state.devSettings || {};
    this.root.innerHTML = `
      <div class="ui-modal-card dev-dialog-card">
        <div class="ach-modal-header">
          <div class="ach-modal-title-group">
            <div class="screen-eyebrow">DEVELOPER SANDBOX · PROTOTYPE CONTROLS</div>
            <h2 class="ach-modal-title">DEVELOPER TOOLS</h2>
          </div>
          <div class="ach-modal-actions">
            <button id="dev-btn-close" class="ach-close-btn" type="button" aria-label="Close Developer Tools">×</button>
          </div>
        </div>

        <div class="dev-grid">
          <div class="dev-block">
            <div class="gar-section-title">DRIVING &amp; TRACK PROBES</div>
            <div class="dev-btn-row">
              <button id="dev-btn-autopilot" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">
                AUTOPILOT (P): ${state.autopilot ? 'ON' : 'OFF'}
              </button>
              <button id="dev-btn-spline-dbg" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">
                SPLINE DEBUG: ${dev.splineDebug ? 'ON' : 'OFF'}
              </button>
            </div>
            <div class="dev-sector-row">
              ${[1, 2, 3, 4, 5, 6]
                .map((s) => `<button class="dev-tp-btn" data-dev-sector="${s}" type="button">S${s}</button>`)
                .join('')}
            </div>
            ${
              state.levelId === 'desk'
                ? `<div class="dev-btn-row">
                    <button id="dev-btn-scatter" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">SCATTER PENS (O)</button>
                    <button id="dev-btn-reset-props" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">RESET DESK PROPS</button>
                  </div>`
                : ''
            }
          </div>

          <div class="dev-block">
            <div class="gar-section-title">ATMOSPHERE &amp; SHADERS</div>
            <div class="set-row">
              <label class="set-label" for="dev-bloom">Bloom Strength <span class="set-val" id="dev-bloom-v">${(dev.bloomStrength ?? 0.06).toFixed(2)}</span></label>
              <input id="dev-bloom" type="range" min="0" max="0.8" step="0.02" value="${dev.bloomStrength ?? 0.06}" />
            </div>
            <div class="set-row">
              <label class="set-label" for="dev-dof">DOF Blur <span class="set-val" id="dev-dof-v">${(dev.dofStrength ?? 0.35).toFixed(2)}x</span></label>
              <input id="dev-dof" type="range" min="0" max="1.2" step="0.05" value="${dev.dofStrength ?? 0.35}" />
            </div>
            <div class="set-row">
              <label class="set-label" for="dev-lamp">Lamp Key Light <span class="set-val" id="dev-lamp-v">${(dev.lampIntensity ?? 1.15).toFixed(2)}x</span></label>
              <input id="dev-lamp" type="range" min="0" max="2.5" step="0.05" value="${dev.lampIntensity ?? 1.15}" />
            </div>
          </div>

          <div class="dev-block dev-block-full">
            <div class="gar-section-title">PROGRESSION &amp; ASSETS</div>
            <div class="dev-btn-row">
              <button id="dev-btn-unlock-all" class="ui-btn ui-btn-dev ui-btn-sm" type="button">UNLOCK ALL LEVELS, VEHICLES &amp; +2500 COINS</button>
              <button id="dev-btn-reload-glb" class="ui-btn ui-btn-secondary ui-btn-sm" type="button">RELOAD DESK GLBS</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#dev-btn-close')?.addEventListener('click', () => this.callbacks.onClose?.());
    this.root.querySelector('#dev-btn-autopilot')?.addEventListener('click', () => {
      this.callbacks.onToggleAutopilot?.();
      this.render({ ...state, autopilot: !state.autopilot });
    });
    this.root.querySelector('#dev-btn-spline-dbg')?.addEventListener('click', () => {
      const next = !dev.splineDebug;
      this.callbacks.onToggleSplineDebug?.(next);
      this.render({ ...state, devSettings: { ...dev, splineDebug: next } });
    });
    this.root.querySelectorAll('[data-dev-sector]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sec = Number(btn.getAttribute('data-dev-sector'));
        this.callbacks.onTeleportSector?.(sec);
      });
    });
    this.root.querySelector('#dev-btn-scatter')?.addEventListener('click', () => this.callbacks.onScatterProps?.());
    this.root.querySelector('#dev-btn-reset-props')?.addEventListener('click', () => this.callbacks.onResetProps?.());
    this.root.querySelector('#dev-btn-unlock-all')?.addEventListener('click', () => {
      this.callbacks.onUnlockAll?.();
      this.callbacks.onClose?.();
    });
    this.root.querySelector('#dev-btn-reload-glb')?.addEventListener('click', () => this.callbacks.onReloadGlb?.());

    const bindDevSlider = (id, valId, key, suffix = '') => {
      const el = this.root.querySelector(`#${id}`);
      const valEl = this.root.querySelector(`#${valId}`);
      el?.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        if (valEl) valEl.textContent = `${v.toFixed(2)}${suffix}`;
        this.callbacks.onChangeVisual?.(key, v);
      });
    };
    bindDevSlider('dev-bloom', 'dev-bloom-v', 'bloomStrength', '');
    bindDevSlider('dev-dof', 'dev-dof-v', 'dofStrength', 'x');
    bindDevSlider('dev-lamp', 'dev-lamp-v', 'lampIntensity', 'x');

    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.callbacks.onClose?.();
    });
  }

  show(state) {
    this.render(state);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  isOpen() {
    return !this.root.classList.contains('hidden');
  }
}

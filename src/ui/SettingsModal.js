import { createDefaultSettings } from '../game/SaveManager.js';

export class SettingsModal {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'modal-settings';
    this.root.className = 'ui-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'settings-modal-title');
    this.container.appendChild(this.root);
    this._currentSettings = createDefaultSettings();
  }

  _emitChange(partial) {
    this._currentSettings = {
      ...this._currentSettings,
      ...partial,
    };
    this.callbacks.onUpdateSettings?.(partial);
  }

  render(settings = {}) {
    this._currentSettings = {
      ...createDefaultSettings(),
      ...settings,
    };
    const s = this._currentSettings;

    this.root.innerHTML = `
      <div class="ui-modal-card settings-card">
        <div class="ach-modal-header">
          <div class="ach-modal-title-group">
            <div class="screen-eyebrow">AUDIO · DISPLAY · CONTROLS</div>
            <h2 id="settings-modal-title" class="ach-modal-title">SETTINGS</h2>
          </div>
          <div class="ach-modal-actions">
            <button id="set-btn-defaults" class="ach-reset-btn" type="button">Restore Defaults</button>
            <button id="set-btn-close" class="ach-close-btn" type="button" aria-label="Close Settings">×</button>
          </div>
        </div>

        <div class="settings-sections">
          <div class="settings-group">
            <div class="gar-section-title">AUDIO BUSES</div>
            <div class="set-row">
              <label class="set-label" for="set-master-vol">Master Volume <span class="set-val" id="set-master-vol-val">${Math.round(s.masterVolume * 100)}%</span></label>
              <input id="set-master-vol" type="range" min="0" max="1" step="0.05" value="${s.masterVolume}" />
            </div>
            <div class="set-row">
              <label class="set-label" for="set-sfx-vol">SFX &amp; Stunts Volume <span class="set-val" id="set-sfx-vol-val">${Math.round(s.sfxVolume * 100)}%</span></label>
              <input id="set-sfx-vol" type="range" min="0" max="1" step="0.05" value="${s.sfxVolume}" />
            </div>
            <div class="set-row">
              <label class="set-label" for="set-eng-vol">Engine &amp; Tires Volume <span class="set-val" id="set-eng-vol-val">${Math.round(s.engineVolume * 100)}%</span></label>
              <input id="set-eng-vol" type="range" min="0" max="1" step="0.05" value="${s.engineVolume}" />
            </div>
          </div>

          <div class="settings-group">
            <div class="gar-section-title">HANDLING &amp; CAMERA</div>
            <div class="set-row">
              <label class="set-label" for="set-steer-sens">Steering Sensitivity <span class="set-val" id="set-steer-sens-val">${s.steeringSensitivity.toFixed(2)}x</span></label>
              <input id="set-steer-sens" type="range" min="0.6" max="1.6" step="0.05" value="${s.steeringSensitivity}" />
            </div>
            <div class="set-row">
              <label class="set-label" for="set-cam-sens">Camera Smooth / Follow <span class="set-val" id="set-cam-sens-val">${s.cameraSensitivity.toFixed(2)}x</span></label>
              <input id="set-cam-sens" type="range" min="0.5" max="1.6" step="0.05" value="${s.cameraSensitivity}" />
            </div>
            <div class="set-row set-row-inline">
              <span class="set-label">Mobile Touch Control Size</span>
              <div class="set-seg-group" role="group" aria-label="Mobile Control Size">
                ${['small', 'medium', 'large']
                  .map(
                    (sz) => `
                  <button class="set-seg-btn ${s.mobileControlSize === sz ? 'active' : ''}" data-mob-size="${sz}" type="button">
                    ${sz.toUpperCase()}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>

          <div class="settings-group">
            <div class="gar-section-title">GRAPHICS &amp; GAMEPLAY</div>
            <div class="set-row set-row-inline">
              <span class="set-label">Graphics Quality</span>
              <div class="set-seg-group" role="group" aria-label="Graphics Quality">
                ${['low', 'medium', 'high']
                  .map(
                    (q) => `
                  <button class="set-seg-btn ${s.graphicsQuality === q ? 'active' : ''}" data-gfx-qual="${q}" type="button">
                    ${q.toUpperCase()}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>

            <label class="set-toggle-row">
              <div>
                <div class="set-toggle-title">Performance Mode</div>
                <div class="set-toggle-sub">Disables Depth-of-Field blur &amp; Bloom for steady 60 FPS</div>
              </div>
              <input id="set-perf-mode" type="checkbox" ${s.performanceMode ? 'checked' : ''} />
            </label>

            <label class="set-toggle-row">
              <div>
                <div class="set-toggle-title">Ghost Racer</div>
                <div class="set-toggle-sub">Show best-lap ghost kart &amp; split delta per world</div>
              </div>
              <input id="set-ghost-on" type="checkbox" ${s.ghostEnabled ? 'checked' : ''} />
            </label>

            <label class="set-toggle-row">
              <div>
                <div class="set-toggle-title">Screen Shake</div>
                <div class="set-toggle-sub">Camera bump feedback on guardrail &amp; hazard impacts</div>
              </div>
              <input id="set-shake-on" type="checkbox" ${s.screenShake ? 'checked' : ''} />
            </label>

            <label class="set-toggle-row">
              <div>
                <div class="set-toggle-title">Vibration / Haptics</div>
                <div class="set-toggle-sub">Tactile pulse on boosts, landings, and pickups (mobile)</div>
              </div>
              <input id="set-vibe-on" type="checkbox" ${s.vibrationEnabled ? 'checked' : ''} />
            </label>

            <label class="set-toggle-row set-toggle-dev">
              <div>
                <div class="set-toggle-title">Developer Mode</div>
                <div class="set-toggle-sub">Unlocks prototype tools (Autopilot P, Teleports, Spline Debug, Lighting, Unlock Cheat)</div>
              </div>
              <input id="set-dev-mode" type="checkbox" ${s.developerMode ? 'checked' : ''} />
            </label>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#set-btn-close')?.addEventListener('click', () => this.callbacks.onClose?.());
    this.root.querySelector('#set-btn-defaults')?.addEventListener('click', () => {
      const defaults = createDefaultSettings();
      this.callbacks.onUpdateSettings?.(defaults);
      this.render(defaults);
    });

    const bindRange = (id, key, valId, fmt) => {
      const el = this.root.querySelector(`#${id}`);
      const valEl = this.root.querySelector(`#${valId}`);
      el?.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        if (valEl) valEl.textContent = fmt(v);
        this._emitChange({ [key]: v });
      });
    };

    bindRange('set-master-vol', 'masterVolume', 'set-master-vol-val', (v) => `${Math.round(v * 100)}%`);
    bindRange('set-sfx-vol', 'sfxVolume', 'set-sfx-vol-val', (v) => `${Math.round(v * 100)}%`);
    bindRange('set-eng-vol', 'engineVolume', 'set-eng-vol-val', (v) => `${Math.round(v * 100)}%`);
    bindRange('set-steer-sens', 'steeringSensitivity', 'set-steer-sens-val', (v) => `${v.toFixed(2)}x`);
    bindRange('set-cam-sens', 'cameraSensitivity', 'set-cam-sens-val', (v) => `${v.toFixed(2)}x`);

    this.root.querySelectorAll('[data-mob-size]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-mob-size');
        this._emitChange({ mobileControlSize: val });
        this.render(this._currentSettings);
      });
    });

    this.root.querySelectorAll('[data-gfx-qual]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-gfx-qual');
        this._emitChange({ graphicsQuality: val });
        this.render(this._currentSettings);
      });
    });

    const bindCheck = (id, key) => {
      this.root.querySelector(`#${id}`)?.addEventListener('change', (e) => {
        this._emitChange({ [key]: Boolean(e.target.checked) });
      });
    };
    bindCheck('set-perf-mode', 'performanceMode');
    bindCheck('set-ghost-on', 'ghostEnabled');
    bindCheck('set-shake-on', 'screenShake');
    bindCheck('set-vibe-on', 'vibrationEnabled');
    bindCheck('set-dev-mode', 'developerMode');

    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.callbacks.onClose?.();
    });
  }

  show(settings) {
    this.render(settings);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }

  isOpen() {
    return !this.root.classList.contains('hidden');
  }
}

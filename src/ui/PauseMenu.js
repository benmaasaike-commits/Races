export class PauseMenu {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;
    this.root = document.createElement('div');
    this.root.id = 'modal-pause-menu';
    this.root.className = 'ui-modal-overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.container.appendChild(this.root);
  }

  render({ levelName = 'Study Desk', activeCam = 1, devMode = false }) {
    this.root.innerHTML = `
      <div class="ui-modal-card pause-card">
        <div class="screen-eyebrow">${levelName.toUpperCase()} · RACE PAUSED</div>
        <h2 class="screen-title">PAUSED</h2>

        <div class="pause-cam-row">
          <span class="pause-label">CAMERA VIEW</span>
          <div class="pause-cam-pills">
            ${[1, 2, 3, 4]
              .map(
                (cam) =>
                  `<button class="pause-cam-btn ${activeCam === cam ? 'active' : ''}" data-pause-cam="${cam}" type="button">${cam}</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="pause-actions">
          <button id="pause-btn-resume" class="ui-btn ui-btn-primary" type="button">RESUME RACE</button>
          <button id="pause-btn-recover" class="ui-btn ui-btn-secondary" type="button">RECOVER TO CHECKPOINT (R)</button>
          <button id="pause-btn-restart" class="ui-btn ui-btn-secondary" type="button">RESTART RACE</button>
          <button id="pause-btn-settings" class="ui-btn ui-btn-secondary" type="button">SETTINGS</button>
          ${devMode ? `<button id="pause-btn-dev" class="ui-btn ui-btn-dev" type="button">DEVELOPER TOOLS</button>` : ''}
          <button id="pause-btn-quit" class="ui-btn ui-btn-danger" type="button">QUIT TO MAIN MENU</button>
        </div>
      </div>
    `;

    this.root.querySelector('#pause-btn-resume')?.addEventListener('click', () => this.callbacks.onResume?.());
    this.root.querySelector('#pause-btn-recover')?.addEventListener('click', () => this.callbacks.onRecover?.());
    this.root.querySelector('#pause-btn-restart')?.addEventListener('click', () => this.callbacks.onRestart?.());
    this.root.querySelector('#pause-btn-settings')?.addEventListener('click', () => this.callbacks.onOpenSettings?.());
    this.root.querySelector('#pause-btn-dev')?.addEventListener('click', () => this.callbacks.onOpenDev?.());
    this.root.querySelector('#pause-btn-quit')?.addEventListener('click', () => this.callbacks.onQuitToMenu?.());

    this.root.querySelectorAll('[data-pause-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cam = Number(btn.getAttribute('data-pause-cam'));
        this.callbacks.onChangeCam?.(cam);
        this.render({ levelName, activeCam: cam, devMode });
      });
    });
  }

  show(ctx) {
    this.render(ctx);
    this.root.classList.remove('hidden');
  }

  hide() {
    this.root.classList.add('hidden');
  }
}

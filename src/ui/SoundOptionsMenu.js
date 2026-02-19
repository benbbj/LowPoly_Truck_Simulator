export default class SoundOptionsMenu {
    constructor({
        soundManager,
        onBack,
        title = 'SOUND OPTIONS',
        getSettings,
        onSettingsChange
    } = {}) {
        this.soundManager = soundManager || null;
        this.onBack = typeof onBack === 'function' ? onBack : () => {};
        this.title = title;
        this.getSettings = typeof getSettings === 'function' ? getSettings : null;
        this.onSettingsChange = typeof onSettingsChange === 'function' ? onSettingsChange : null;
        this.root = null;

        this._onKeyDown = (e) => {
            if (e.key === 'Escape') this.back();
        };
    }

    _settingsSnapshot() {
        const s = this.getSettings ? this.getSettings() : null;
        return {
            soundEnabled: (typeof s?.soundEnabled === 'boolean') ? s.soundEnabled : (this.soundManager?.enabled ?? true),
            masterVolume: (typeof s?.masterVolume === 'number') ? s.masterVolume : (typeof this.soundManager?.masterVolume === 'number' ? this.soundManager.masterVolume : 0.5)
        };
    }

    get enabled() {
        return this._settingsSnapshot().soundEnabled;
    }

    get volume() {
        return this._settingsSnapshot().masterVolume;
    }

    set volume(v) {
        const value = Math.max(0, Math.min(1, Number(v) || 0));
        if (this.soundManager?.setVolume) this.soundManager.setVolume(value);
        this.onSettingsChange?.({ masterVolume: value });
    }

    setEnabled(v) {
        const value = !!v;
        if (this.soundManager?.setEnabled) this.soundManager.setEnabled(value);
        this.onSettingsChange?.({ soundEnabled: value });
    }

    show() {
        if (this.root) return;

        const { soundEnabled, masterVolume } = this._settingsSnapshot();

        const root = document.createElement('div');
        root.id = 'sound-options-menu';
        root.style.position = 'fixed';
        root.style.inset = '0';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.justifyContent = 'center';
        root.style.background = 'rgba(0,0,0,0.65)';
        root.style.backdropFilter = 'blur(2px)';
        root.style.zIndex = '100000';
        root.style.pointerEvents = 'auto';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(20,20,20,0.92)';
        panel.style.border = '2px solid #00ff00';
        panel.style.borderRadius = '10px';
        panel.style.padding = '20px 22px';
        panel.style.width = 'min(520px, 92vw)';
        panel.style.boxShadow = '0 6px 24px rgba(0,0,0,0.65)';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';
        panel.style.textAlign = 'left';

        const title = document.createElement('div');
        title.textContent = this.title;
        title.style.fontSize = '18px';
        title.style.marginBottom = '14px';
        title.style.fontWeight = 'bold';
        title.style.textAlign = 'center';

        const row = (labelText) => {
            const r = document.createElement('div');
            r.style.display = 'flex';
            r.style.alignItems = 'center';
            r.style.justifyContent = 'space-between';
            r.style.gap = '12px';
            r.style.margin = '10px 0';

            const label = document.createElement('div');
            label.textContent = labelText;
            label.style.flex = '1';

            const right = document.createElement('div');
            right.style.minWidth = '220px';
            right.style.display = 'flex';
            right.style.alignItems = 'center';
            right.style.justifyContent = 'flex-end';
            right.style.gap = '10px';

            r.appendChild(label);
            r.appendChild(right);
            return { r, right };
        };

        // Enabled toggle
        const { r: enabledRow, right: enabledRight } = row('Sound');
        const enabledCheckbox = document.createElement('input');
        enabledCheckbox.type = 'checkbox';
        enabledCheckbox.checked = !!soundEnabled;

        // Volume slider
        const { r: volumeRow, right: volumeRight } = row('Master volume');
        const volumeValue = document.createElement('div');
        volumeValue.style.minWidth = '44px';
        volumeValue.style.textAlign = 'right';
        volumeValue.textContent = `${Math.round(masterVolume * 100)}%`;

        const volumeSlider = document.createElement('input');
        volumeSlider.type = 'range';
        volumeSlider.min = '0';
        volumeSlider.max = '100';
        volumeSlider.value = String(Math.round(masterVolume * 100));
        volumeSlider.style.width = '160px';
        volumeSlider.disabled = !soundEnabled;

        enabledCheckbox.addEventListener('change', () => {
            this.setEnabled(enabledCheckbox.checked);
            volumeSlider.disabled = !enabledCheckbox.checked;
            volumeValue.textContent = `${Math.round(this.volume * 100)}%`;
        });

        volumeSlider.addEventListener('input', () => {
            const v = Number(volumeSlider.value) / 100;
            this.volume = v;
            volumeValue.textContent = `${Math.round(v * 100)}%`;
        });

        enabledRight.appendChild(enabledCheckbox);
        volumeRight.appendChild(volumeSlider);
        volumeRight.appendChild(volumeValue);

        const buttons = document.createElement('div');
        buttons.style.display = 'flex';
        buttons.style.justifyContent = 'center';
        buttons.style.gap = '10px';
        buttons.style.marginTop = '16px';

        const btn = (text) => {
            const b = document.createElement('button');
            b.textContent = text;
            b.style.padding = '10px 14px';
            b.style.background = '#0a0a0a';
            b.style.color = '#00ff00';
            b.style.border = '2px solid #00ff00';
            b.style.borderRadius = '6px';
            b.style.fontSize = '14px';
            b.style.cursor = 'pointer';
            return b;
        };

        const backBtn = btn('Back');
        backBtn.addEventListener('click', () => this.back());

        buttons.appendChild(backBtn);

        panel.appendChild(title);
        panel.appendChild(enabledRow);
        panel.appendChild(volumeRow);
        panel.appendChild(buttons);
        root.appendChild(panel);
        document.body.appendChild(root);

        this.root = root;
        window.addEventListener('keydown', this._onKeyDown);

        // focus for accessibility
        root.tabIndex = 0;
        setTimeout(() => root.focus(), 0);
    }

    back() {
        this.hide();
        this.onBack();
    }

    hide() {
        if (this.root && this.root.parentElement) {
            this.root.parentElement.removeChild(this.root);
        }
        this.root = null;
        window.removeEventListener('keydown', this._onKeyDown);
    }
}

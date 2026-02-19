// Small helper for persistent UI buttons like Missions / Upgrades.

export default class MenuButtons {
    constructor({
        onMissions,
        onUpgrades,
    } = {}) {
        this.onMissions = typeof onMissions === 'function' ? onMissions : () => {};
        this.onUpgrades = typeof onUpgrades === 'function' ? onUpgrades : () => {};

        this.missionsBtn = null;
        this.upgradesBtn = null;
    }

    mount() {
        if (!this.missionsBtn) {
            const btn = document.createElement('button');
            btn.textContent = 'Missions';
            btn.style.position = 'fixed';
            btn.style.top = '20px';
            btn.style.left = '20px';
            btn.style.padding = '8px 12px';
            btn.style.background = '#0a0a0a';
            btn.style.color = '#00ff00';
            btn.style.border = '2px solid #00ff00';
            btn.style.borderRadius = '6px';
            btn.style.fontFamily = 'monospace';
            btn.style.fontSize = '12px';
            btn.style.zIndex = '1002';
            btn.addEventListener('click', () => this.onMissions());
            document.body.appendChild(btn);
            this.missionsBtn = btn;
        }

        if (!this.upgradesBtn) {
            const btn = document.createElement('button');
            btn.textContent = 'Upgrades';
            btn.style.position = 'fixed';
            btn.style.top = '20px';
            btn.style.left = '180px';
            btn.style.padding = '8px 12px';
            btn.style.background = '#0a0a0a';
            btn.style.color = '#00ff00';
            btn.style.border = '2px solid #00ff00';
            btn.style.borderRadius = '6px';
            btn.style.fontFamily = 'monospace';
            btn.style.fontSize = '12px';
            btn.style.zIndex = '1002';
            btn.addEventListener('click', () => this.onUpgrades());
            document.body.appendChild(btn);
            this.upgradesBtn = btn;
        }
    }

    setMissionsActive(isActive) {
        if (!this.missionsBtn) return;
        this.missionsBtn.textContent = isActive ? 'Missions (Active)' : 'Missions';
    }

    dispose() {
        try {
            if (this.missionsBtn?.parentElement) this.missionsBtn.parentElement.removeChild(this.missionsBtn);
        } catch {
        }
        try {
            if (this.upgradesBtn?.parentElement) this.upgradesBtn.parentElement.removeChild(this.upgradesBtn);
        } catch {
        }
        this.missionsBtn = null;
        this.upgradesBtn = null;
    }
}

// Game over overlay UI.

export default class GameOverOverlay {
    constructor({
        getStats,
        onRetry,
        onMainMenu,
    } = {}) {
        this.getStats = typeof getStats === 'function' ? getStats : () => ({money: 0, level: 1});
        this.onRetry = typeof onRetry === 'function' ? onRetry : () => {};
        this.onMainMenu = typeof onMainMenu === 'function' ? onMainMenu : () => {};

        this._overlay = null;
    }

    show() {
        if (this._overlay) return;

        const overlay = document.createElement('div');
        overlay.style.position = 'fixed';
        overlay.style.inset = '0';
        overlay.style.display = 'flex';
        overlay.style.alignItems = 'center';
        overlay.style.justifyContent = 'center';
        overlay.style.background = 'rgba(0,0,0,0.85)';
        overlay.style.zIndex = '10050';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(10,10,10,0.95)';
        panel.style.border = '3px solid #ff3333';
        panel.style.borderRadius = '12px';
        panel.style.padding = '28px';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#ffdddd';
        panel.style.textAlign = 'center';
        panel.style.minWidth = '360px';

        const title = document.createElement('div');
        title.textContent = 'GAME OVER';
        title.style.fontSize = '30px';
        title.style.fontWeight = '900';
        title.style.marginBottom = '14px';
        panel.appendChild(title);

        const reason = document.createElement('div');
        reason.textContent = 'Your truck was destroyed.';
        reason.style.marginBottom = '18px';
        panel.appendChild(reason);

        const stats = this.getStats();
        const reward = document.createElement('div');
        reward.textContent = `Money: $${(stats.money || 0).toLocaleString()}  |  Level: ${stats.level || 1}`;
        reward.style.marginBottom = '18px';
        panel.appendChild(reward);

        const btnRetry = document.createElement('button');
        btnRetry.textContent = 'Retry';
        btnRetry.style.margin = '6px';
        btnRetry.style.padding = '8px 12px';
        btnRetry.style.cursor = 'pointer';
        btnRetry.addEventListener('click', () => this.onRetry());
        panel.appendChild(btnRetry);

        const btnMenu = document.createElement('button');
        btnMenu.textContent = 'Main Menu';
        btnMenu.style.margin = '6px';
        btnMenu.style.padding = '8px 12px';
        btnMenu.style.cursor = 'pointer';
        btnMenu.addEventListener('click', () => this.onMainMenu());
        panel.appendChild(btnMenu);

        overlay.appendChild(panel);
        document.body.appendChild(overlay);
        this._overlay = overlay;
    }

    hide() {
        try {
            if (this._overlay?.parentElement) this._overlay.parentElement.removeChild(this._overlay);
        } catch {
        }
        this._overlay = null;
    }

    dispose() {
        this.hide();
    }
}


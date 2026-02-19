export default class LoadingScreen {
    constructor({ title = 'Loading…' } = {}) {
        this.title = title;
        this.root = null;
        this._progressEl = null;
        this._detailEl = null;
        this._barEl = null;
    }

    show({ progress = null, detail = '' } = {}) {
        if (!this.root) {
            const root = document.createElement('div');
            root.id = 'loading-screen';
            root.style.position = 'fixed';
            root.style.inset = '0';
            root.style.display = 'flex';
            root.style.alignItems = 'center';
            root.style.justifyContent = 'center';
            root.style.background = 'rgba(0,0,0,0.85)';
            root.style.zIndex = '100000';
            root.style.fontFamily = 'monospace';
            root.style.color = '#00ff00';

            const panel = document.createElement('div');
            panel.style.width = '420px';
            panel.style.maxWidth = '92vw';
            panel.style.border = '2px solid #00ff00';
            panel.style.borderRadius = '10px';
            panel.style.padding = '18px 16px';
            panel.style.background = 'rgba(10,10,10,0.9)';
            panel.style.boxShadow = '0 10px 30px rgba(0,0,0,0.5)';

            const titleEl = document.createElement('div');
            titleEl.textContent = this.title;
            titleEl.style.fontSize = '18px';
            titleEl.style.fontWeight = '700';
            titleEl.style.marginBottom = '12px';

            const barShell = document.createElement('div');
            barShell.style.width = '100%';
            barShell.style.height = '14px';
            barShell.style.border = '2px solid #00ff00';
            barShell.style.borderRadius = '999px';
            barShell.style.overflow = 'hidden';
            barShell.style.background = 'rgba(0,0,0,0.6)';

            const bar = document.createElement('div');
            bar.style.height = '100%';
            bar.style.width = '0%';
            bar.style.background = 'linear-gradient(90deg, #00ff00, #aaffaa)';
            bar.style.transition = 'width 120ms linear';
            barShell.appendChild(bar);

            const progressEl = document.createElement('div');
            progressEl.style.marginTop = '10px';
            progressEl.style.fontSize = '12px';
            progressEl.style.opacity = '0.9';

            const detailEl = document.createElement('div');
            detailEl.style.marginTop = '6px';
            detailEl.style.fontSize = '11px';
            detailEl.style.opacity = '0.7';

            panel.appendChild(titleEl);
            panel.appendChild(barShell);
            panel.appendChild(progressEl);
            panel.appendChild(detailEl);
            root.appendChild(panel);
            document.body.appendChild(root);

            this.root = root;
            this._progressEl = progressEl;
            this._detailEl = detailEl;
            this._barEl = bar;
        }

        this.update({ progress, detail });
    }

    update({ progress = null, detail = '' } = {}) {
        if (!this.root) return;
        const p = (typeof progress === 'number' && isFinite(progress)) ? Math.max(0, Math.min(1, progress)) : null;

        if (this._barEl) {
            this._barEl.style.width = p === null ? '15%' : `${Math.round(p * 100)}%`;
        }
        if (this._progressEl) {
            this._progressEl.textContent = p === null ? 'Preparing world…' : `Loading: ${Math.round(p * 100)}%`;
        }
        if (this._detailEl) {
            this._detailEl.textContent = detail || '';
        }
    }

    hide() {
        if (!this.root) return;
        try {
            this.root.parentElement?.removeChild(this.root);
        } catch {}
        this.root = null;
        this._progressEl = null;
        this._detailEl = null;
        this._barEl = null;
    }
}


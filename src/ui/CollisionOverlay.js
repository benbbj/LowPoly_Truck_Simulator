// Simple full-screen red flash overlay used for collision feedback.

export default class CollisionOverlay {
    constructor({
        zIndex = 999,
        maxAlpha = 0.3,
        decay = 5,
    } = {}) {
        this.zIndex = zIndex;
        this.maxAlpha = maxAlpha;
        this.decay = decay;

        this._el = null;
        this._flash = 0;
    }

    mount() {
        if (this._el) return;
        const el = document.createElement('div');
        el.style.position = 'fixed';
        el.style.top = '0';
        el.style.left = '0';
        el.style.width = '100%';
        el.style.height = '100%';
        el.style.backgroundColor = 'rgba(255, 0, 0, 0)';
        el.style.pointerEvents = 'none';
        el.style.zIndex = String(this.zIndex);
        el.style.transition = 'background-color 0.1s';
        document.body.appendChild(el);
        this._el = el;
    }

    trigger() {
        this._flash = 1.0;
    }

    update(dt) {
        if (!this._el) return;
        if (this._flash > 0) {
            this._flash = Math.max(0, this._flash - this.decay * dt);
            const alpha = this._flash * this.maxAlpha;
            this._el.style.backgroundColor = `rgba(255, 0, 0, ${alpha})`;
        }
    }

    dispose() {
        try {
            if (this._el?.parentElement) this._el.parentElement.removeChild(this._el);
        } catch {
        }
        this._el = null;
        this._flash = 0;
    }
}


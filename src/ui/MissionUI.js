// Mission-related lightweight UI elements: toast and completion overlay.

export default class MissionUI {
    constructor() {
        this._toast = null;
        this._completeOverlay = null;
        this._completeTimer = null;
    }

    showToast(msg) {
        if (!this._toast) {
            const el = document.createElement('div');
            el.style.position = 'fixed';
            el.style.top = '60px';
            el.style.left = '20px';
            el.style.background = 'rgba(0,0,0,0.7)';
            el.style.color = '#00ff00';
            el.style.border = '2px solid #00ff00';
            el.style.borderRadius = '8px';
            el.style.padding = '6px 10px';
            el.style.fontFamily = 'monospace';
            el.style.fontSize = '12px';
            el.style.zIndex = '1001';
            document.body.appendChild(el);
            this._toast = el;
        }
        this._toast.textContent = msg;
    }

    showMissionComplete(reward) {
        if (!reward) return;
        if (!this._completeOverlay) {
            const el = document.createElement('div');
            el.style.position = 'fixed';
            el.style.top = '30%';
            el.style.left = '50%';
            el.style.transform = 'translate(-50%, -50%)';
            el.style.background = 'rgba(0,0,0,0.8)';
            el.style.color = '#00ff00';
            el.style.border = '3px solid #00ff00';
            el.style.borderRadius = '10px';
            el.style.padding = '18px 24px';
            el.style.fontFamily = 'monospace';
            el.style.fontSize = '18px';
            el.style.fontWeight = 'bold';
            el.style.boxShadow = '0 8px 24px rgba(0,0,0,0.6)';
            el.style.zIndex = '1003';
            el.style.pointerEvents = 'none';
            document.body.appendChild(el);
            this._completeOverlay = el;
        }

        this._completeOverlay.textContent = `MISSION COMPLETE  +$${reward.money}  +${reward.xp} XP`;
        this._completeOverlay.style.display = 'block';

        clearTimeout(this._completeTimer);
        this._completeTimer = setTimeout(() => {
            if (this._completeOverlay) this._completeOverlay.style.display = 'none';
        }, 10000);
    }

    dispose() {
        try {
            if (this._toast?.parentElement) this._toast.parentElement.removeChild(this._toast);
        } catch {
        }
        this._toast = null;

        try {
            if (this._completeOverlay?.parentElement) this._completeOverlay.parentElement.removeChild(this._completeOverlay);
        } catch {
        }
        this._completeOverlay = null;

        clearTimeout(this._completeTimer);
        this._completeTimer = null;
    }
}


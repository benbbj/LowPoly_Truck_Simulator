export default class PauseMenu {
    constructor({
        onResume,
        onHowToPlay,
        onSound,
        onQuitToMenu
    } = {}) {
        this.onResume = typeof onResume === 'function' ? onResume : () => {};
        this.onHowToPlay = typeof onHowToPlay === 'function' ? onHowToPlay : () => {};
        this.onSound = typeof onSound === 'function' ? onSound : () => {};
        this.onQuitToMenu = typeof onQuitToMenu === 'function' ? onQuitToMenu : null;

        this.root = null;
        this._onKeyDown = (e) => {
            if (e.key === 'Escape') {
                // ESC inside pause => resume
                this.resume();
            }
        };
    }

    show() {
        if (this.root) return;

        const root = document.createElement('div');
        root.id = 'pause-menu';
        root.style.position = 'fixed';
        root.style.inset = '0';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.justifyContent = 'center';
        root.style.background = 'rgba(0,0,0,0.55)';
        root.style.backdropFilter = 'blur(2px)';
        root.style.zIndex = '100000';
        root.style.pointerEvents = 'auto';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(20,20,20,0.92)';
        panel.style.border = '2px solid #00ff00';
        panel.style.borderRadius = '10px';
        panel.style.padding = '24px';
        panel.style.minWidth = '300px';
        panel.style.boxShadow = '0 6px 24px rgba(0,0,0,0.65)';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';
        panel.style.textAlign = 'center';

        const title = document.createElement('div');
        title.textContent = 'PAUSED';
        title.style.fontSize = '20px';
        title.style.marginBottom = '16px';
        title.style.fontWeight = 'bold';

        const btnStyle = (btn) => {
            btn.style.display = 'block';
            btn.style.width = '100%';
            btn.style.margin = '10px 0';
            btn.style.padding = '10px 14px';
            btn.style.background = '#0a0a0a';
            btn.style.color = '#00ff00';
            btn.style.border = '2px solid #00ff00';
            btn.style.borderRadius = '6px';
            btn.style.fontSize = '14px';
            btn.style.cursor = 'pointer';
        };

        const resumeBtn = document.createElement('button');
        resumeBtn.textContent = 'Resume';
        btnStyle(resumeBtn);
        resumeBtn.addEventListener('click', () => this.resume());

        const howBtn = document.createElement('button');
        howBtn.textContent = 'How to play';
        btnStyle(howBtn);
        howBtn.addEventListener('click', () => this.onHowToPlay());

        const soundBtn = document.createElement('button');
        soundBtn.textContent = 'Sound options';
        btnStyle(soundBtn);
        soundBtn.addEventListener('click', () => this.onSound());

        panel.appendChild(title);
        panel.appendChild(resumeBtn);
        panel.appendChild(howBtn);
        panel.appendChild(soundBtn);

        if (this.onQuitToMenu) {
            const quitBtn = document.createElement('button');
            quitBtn.textContent = 'Quit to main menu';
            btnStyle(quitBtn);
            quitBtn.addEventListener('click', () => this.onQuitToMenu());
            panel.appendChild(quitBtn);
        }

        root.appendChild(panel);
        document.body.appendChild(root);

        this.root = root;
        window.addEventListener('keydown', this._onKeyDown);

        root.tabIndex = 0;
        setTimeout(() => root.focus(), 0);
    }

    resume() {
        this.hide();
        this.onResume();
    }

    hide() {
        if (this.root && this.root.parentElement) {
            this.root.parentElement.removeChild(this.root);
        }
        this.root = null;
        window.removeEventListener('keydown', this._onKeyDown);
    }
}


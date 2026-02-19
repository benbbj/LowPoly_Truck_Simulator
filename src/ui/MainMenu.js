// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\ui\MainMenu.js

export default class MainMenu {
    constructor({ onPlay, onOptions, onHowToPlay, onSoundOptions } = {}) {
        this.onPlay = onPlay || (() => {});
        this.onOptions = onOptions || (() => {});
        this.onHowToPlay = onHowToPlay || (() => {});
        this.onSoundOptions = onSoundOptions || (() => {});
        this.root = null;
    }

    show() {
        if (this.root) return; // already shown
        const root = document.createElement('div');
        root.id = 'main-menu';
        root.style.position = 'fixed';
        root.style.inset = '0';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.justifyContent = 'center';
        root.style.background = 'rgba(0,0,0,0.6)';
        root.style.backdropFilter = 'blur(2px)';
        root.style.zIndex = '99999';
        root.style.pointerEvents = 'auto';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(20,20,20,0.9)';
        panel.style.border = '2px solid #00ff00';
        panel.style.borderRadius = '10px';
        panel.style.padding = '24px';
        panel.style.minWidth = '280px';
        panel.style.boxShadow = '0 6px 24px rgba(0,0,0,0.6)';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';
        panel.style.textAlign = 'center';

        const title = document.createElement('div');
        title.textContent = 'TRUCK SIM';
        title.style.fontSize = '22px';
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

        const playBtn = document.createElement('button');
        playBtn.textContent = 'Play Game';
        btnStyle(playBtn);
        playBtn.addEventListener('click', () => {
            this.hide();
            this.onPlay();
        });

        const howToPlayBtn = document.createElement('button');
        howToPlayBtn.textContent = 'How to play';
        btnStyle(howToPlayBtn);
        howToPlayBtn.addEventListener('click', () => {
            this.hide();
            this.onHowToPlay();
        });

        const optionsBtn = document.createElement('button');
        optionsBtn.textContent = 'Sound options';
        btnStyle(optionsBtn);
        optionsBtn.addEventListener('click', () => {
            this.hide();
            this.onSoundOptions();
        });

        // Keyboard: Enter to Play, H to How to play, O to Sound options
        root.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                playBtn.click();
            } else if (e.key.toLowerCase() === 'h') {
                howToPlayBtn.click();
            } else if (e.key.toLowerCase() === 'o') {
                optionsBtn.click();
            }
        });
        // Focus to receive key events
        root.tabIndex = 0;
        setTimeout(() => root.focus(), 0);

        panel.appendChild(title);
        panel.appendChild(playBtn);
        panel.appendChild(howToPlayBtn);
        panel.appendChild(optionsBtn);
        root.appendChild(panel);
        document.body.appendChild(root);
        this.root = root;
    }

    hide() {
        if (this.root && this.root.parentElement) {
            this.root.parentElement.removeChild(this.root);
        }
        this.root = null;
    }

    toast(msg) {
        const t = document.createElement('div');
        t.textContent = msg;
        t.style.position = 'fixed';
        t.style.bottom = '20px';
        t.style.left = '50%';
        t.style.transform = 'translateX(-50%)';
        t.style.background = 'rgba(0,0,0,0.8)';
        t.style.color = '#00ff00';
        t.style.border = '2px solid #00ff00';
        t.style.borderRadius = '6px';
        t.style.padding = '8px 12px';
        t.style.fontFamily = 'monospace';
        t.style.fontSize = '12px';
        t.style.zIndex = '100000';
        document.body.appendChild(t);
        setTimeout(() => {
            if (t.parentElement) t.parentElement.removeChild(t);
        }, 1500);
    }
}

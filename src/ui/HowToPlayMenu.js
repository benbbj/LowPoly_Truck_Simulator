export default class HowToPlayMenu {
    constructor({ onBack } = {}) {
        this.onBack = typeof onBack === 'function' ? onBack : () => {};
        this.root = null;
    }

    show() {
        if (this.root) return;

        const root = document.createElement('div');
        root.id = 'how-to-play-menu';
        root.style.position = 'fixed';
        root.style.inset = '0';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.justifyContent = 'center';
        root.style.background = 'rgba(0,0,0,0.65)';
        root.style.backdropFilter = 'blur(2px)';
        root.style.zIndex = '99999';
        root.style.pointerEvents = 'auto';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(20,20,20,0.92)';
        panel.style.border = '2px solid #00ff00';
        panel.style.borderRadius = '10px';
        panel.style.padding = '20px 22px';
        panel.style.width = 'min(720px, 92vw)';
        panel.style.maxHeight = 'min(80vh, 700px)';
        panel.style.overflow = 'auto';
        panel.style.boxShadow = '0 6px 24px rgba(0,0,0,0.65)';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';
        panel.style.textAlign = 'left';

        const title = document.createElement('div');
        title.textContent = 'HOW TO PLAY';
        title.style.fontSize = '20px';
        title.style.marginBottom = '12px';
        title.style.fontWeight = 'bold';
        title.style.textAlign = 'center';

        const content = document.createElement('div');
        content.style.fontSize = '13px';
        content.style.lineHeight = '1.35';

        // Keep this simple and easy to tweak later.
        content.innerHTML = `
            <div style="margin-bottom: 14px;">
              <div style="font-weight:bold; margin-bottom:6px;">Objective</div>
              <div>
                Drive the truck, complete missions, and progress your career.
                Earn money/XP, unlock new content, and upgrade your truck to handle harder jobs.
              </div>
            </div>

            <div style="margin-bottom: 14px;">
              <div style="font-weight:bold; margin-bottom:6px;">Missions</div>
              <div>
                Missions are tasks you can accept from the Missions menu. Each mission typically has:
              </div>
              <ul style="margin: 6px 0 0 18px; padding:0;">
                <li><b>Start</b> – accept the mission and get an objective/marker</li>
                <li><b>Drive</b> – reach the target location (or multiple checkpoints)</li>
                <li><b>Complete</b> – finish conditions are met and you receive rewards</li>
              </ul>
              <div style="margin-top:8px;">
                If you crash too much (or fail conditions), you can lose health and fail the run.
              </div>
            </div>

            <div style="margin-bottom: 14px;">
              <div style="font-weight:bold; margin-bottom:6px;">Upgrades</div>
              <div>
                Upgrades improve how the truck behaves. They’re usually purchased with money earned from missions.
                Depending on what’s implemented in your build, upgrades may affect:
              </div>
              <ul style="margin: 6px 0 0 18px; padding:0;">
                <li><b>Engine / Power</b> – acceleration and max speed</li>
                <li><b>Handling</b> – steering response and stability</li>
                <li><b>Durability</b> – takes less damage from collisions</li>
                <li><b>Efficiency</b> – lowers fuel usage</li>
              </ul>
            </div>

            <div style="margin-bottom: 14px;">
              <div style="font-weight:bold; margin-bottom:6px;">Core Controls</div>
              <ul style="margin: 6px 0 0 18px; padding:0;">
                <li><b>W</b> – accelerate</li>
                <li><b>S</b> – brake / reverse</li>
                <li><b>A / D</b> – steer left / right</li>
                <li><b>L</b> – zapnutie a prepínanie medzi režimami svetiel</li>
                <li><b>H</b> – prepínanie medzi diaľkovými a stretávacími svetlami</li>
                <li><b>V</b> – prepnutie na pohľad prvej osoby a späť na pohľad z tretej osoby</li>
                <li><b>P</b> – možnosť vypnúť a zapnúť zvuky v hre</li>
                <li><b>Myš</b> – klik (ľavé alebo pravé tlačidlo) a posúvanie po ploche mení uhol kamery</li>
                <li><b>Esc</b> – back / close menu</li>
              </ul>
            </div>

        `;

        const buttons = document.createElement('div');
        buttons.style.display = 'flex';
        buttons.style.justifyContent = 'center';
        buttons.style.gap = '10px';
        buttons.style.marginTop = '16px';

        const backBtn = document.createElement('button');
        backBtn.textContent = 'Back';
        backBtn.style.padding = '10px 14px';
        backBtn.style.background = '#0a0a0a';
        backBtn.style.color = '#00ff00';
        backBtn.style.border = '2px solid #00ff00';
        backBtn.style.borderRadius = '6px';
        backBtn.style.fontSize = '14px';
        backBtn.style.cursor = 'pointer';
        backBtn.addEventListener('click', () => {
            this.hide();
            this.onBack();
        });

        // Keyboard: Esc to back
        root.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                backBtn.click();
            }
        });
        root.tabIndex = 0;
        setTimeout(() => root.focus(), 0);

        buttons.appendChild(backBtn);
        panel.appendChild(title);
        panel.appendChild(content);
        panel.appendChild(buttons);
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
}

// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\ui\MissionsMenu.js

export default class MissionsMenu {
    constructor(getStateFn, acceptFn, cancelFn) {
        this.getState = getStateFn; // () => { list, current, level, truckPos, stage }
        this.accept = acceptFn;     // (index) => boolean
        this.cancel = cancelFn;     // () => number (loss)
        this.root = null;
    }

    show() {
        if (this.root) return;
        const root = document.createElement('div');
        root.id = 'missions-menu';
        root.style.position = 'fixed';
        root.style.inset = '0';
        root.style.display = 'flex';
        root.style.alignItems = 'center';
        root.style.justifyContent = 'center';
        root.style.background = 'rgba(0,0,0,0.6)';
        root.style.backdropFilter = 'blur(2px)';
        root.style.zIndex = '100000';

        const panel = document.createElement('div');
        panel.style.background = 'rgba(20,20,20,0.95)';
        panel.style.border = '2px solid #00ff00';
        panel.style.borderRadius = '10px';
        panel.style.padding = '18px';
        panel.style.minWidth = '320px';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';

        const titleBar = document.createElement('div');
        titleBar.style.display = 'flex';
        titleBar.style.justifyContent = 'space-between';
        titleBar.style.alignItems = 'center';
        const title = document.createElement('div');
        title.textContent = 'Missions';
        title.style.fontSize = '18px';
        title.style.fontWeight = 'bold';
        title.style.marginBottom = '12px';
        const closeX = document.createElement('button');
        closeX.textContent = '✕';
        closeX.style.padding = '4px 8px';
        closeX.style.background = '#0a0a0a';
        closeX.style.color = '#00ff00';
        closeX.style.border = '2px solid #00ff00';
        closeX.style.borderRadius = '6px';
        closeX.style.cursor = 'pointer';
        closeX.addEventListener('click', () => this.hide());
        titleBar.appendChild(title);
        titleBar.appendChild(closeX);
        panel.appendChild(titleBar);

        // missions list container
        const listEl = document.createElement('div');
        listEl.style.marginTop = '8px';
        listEl.style.display = 'grid';
        listEl.style.gridTemplateColumns = '1fr';
        listEl.style.gap = '8px';
        panel.appendChild(listEl);

        const render = () => {
            const s = this.getState?.();
            listEl.innerHTML = '';
            const lvl = s?.level ?? 1;
            const current = s?.current ?? null;
            const missions = s?.list ?? [];
            const stage = s?.stage ?? null;
            const truckPos = s?.truckPos;
            const targetPos = stage === 'go_to_pickup' ? current?.pickup : (stage === 'go_to_drop' ? current?.drop : null);
            const remaining = (truckPos && targetPos) ? Math.hypot(truckPos.x - targetPos.x, truckPos.z - targetPos.z) : null;

            missions.forEach((m, i) => {
                const row = document.createElement('div');
                row.style.display = 'grid';
                row.style.gridTemplateColumns = '1fr auto';
                row.style.alignItems = 'center';
                row.style.border = '1px solid #00ff00';
                row.style.borderRadius = '6px';
                row.style.padding = '8px';
                const info = document.createElement('div');
                const isActive = current === m;
                const activeBadge = isActive ? ' [ACTIVE]' : '';
                info.textContent = `#${i+1} Lv${lvl}${activeBadge} Pickup (${m.pickup.x}, ${m.pickup.z}) -> Drop (${m.drop.x}, ${m.drop.z}) | Cargo ${m.cargoKg} kg | $${m.reward.money} / ${m.reward.xp} XP`;
                const btn = document.createElement('button');
                btn.textContent = current ? (isActive ? (stage === 'go_to_pickup' ? 'Going to Pickup' : 'Going to Drop') : 'Active') : 'Accept';
                btn.disabled = !!current;
                btn.style.padding = '6px 10px';
                btn.style.background = '#0a0a0a';
                btn.style.color = '#00ff00';
                btn.style.border = '2px solid #00ff00';
                btn.style.borderRadius = '6px';
                btn.style.cursor = current ? 'default' : 'pointer';
                btn.addEventListener('click', () => {
                    if (!current) {
                        const ok = this.accept?.(i);
                        if (ok) this.hide();
                    }
                });
                row.appendChild(info);
                row.appendChild(btn);
                listEl.appendChild(row);
            });
            // active mission status + remaining distance
            const status = document.createElement('div');
            status.style.marginTop = '8px';
            status.style.fontSize = '12px';
            const distTxt = (remaining != null) ? `Remaining: ${remaining.toFixed(0)}m` : '';
            if (current) {
                status.textContent = `Active: ${stage === 'go_to_pickup' ? 'Pickup' : (stage === 'go_to_drop' ? 'Drop-off' : 'Pending')} ${distTxt}`;
            } else {
                status.textContent = 'No active mission';
            }
            panel.appendChild(status);

            // cancel button for active mission
            const cancelRow = document.createElement('div');
            cancelRow.style.marginTop = '8px';
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = 'Cancel Active (lose money)';
            cancelBtn.style.padding = '8px';
            cancelBtn.style.background = '#0a0a0a';
            cancelBtn.style.color = '#ff4444';
            cancelBtn.style.border = '2px solid #ff4444';
            cancelBtn.style.borderRadius = '6px';
            cancelBtn.style.cursor = 'pointer';
            cancelBtn.disabled = !current;
            cancelBtn.addEventListener('click', () => {
                const loss = this.cancel?.();
                if (typeof loss === 'number') {
                    const note = document.createElement('div');
                    note.textContent = `Lost $${loss}`;
                    note.style.marginTop = '6px';
                    panel.appendChild(note);
                    setTimeout(() => this.hide(), 700);
                }
            });
            cancelRow.appendChild(cancelBtn);
            panel.appendChild(cancelRow);
        };

        render();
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

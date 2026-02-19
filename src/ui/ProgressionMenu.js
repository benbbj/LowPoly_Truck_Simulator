// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\ui\ProgressionMenu.js

export default class ProgressionMenu {
    constructor(getStateFn, buyFn) {
        this.getState = getStateFn; // () => stats with upgrades and costs
        this.buy = buyFn;           // (key) => boolean
        this.root = null;
    }

    show() {
        if (this.root) return;
        const root = document.createElement('div');
        root.id = 'progression-menu';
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
        panel.style.minWidth = '420px';
        panel.style.fontFamily = 'monospace';
        panel.style.color = '#00ff00';

        const titleBar = document.createElement('div');
        titleBar.style.display = 'flex';
        titleBar.style.justifyContent = 'space-between';
        titleBar.style.alignItems = 'center';
        const title = document.createElement('div');
        title.textContent = 'Upgrades';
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

        const renderBar = (label, key, upg, state) => {
            const row = document.createElement('div');
            row.style.marginTop = '8px';
            const header = document.createElement('div');
            header.style.display = 'flex';
            header.style.justifyContent = 'space-between';
            header.style.alignItems = 'center';
            const nameEl = document.createElement('div');
            // Show current tier and the effective max allowed by player level
            nameEl.textContent = `${label} (Tier ${upg.tier}/${upg.effectiveMaxTier})`;
            const costEl = document.createElement('div');
            costEl.textContent = `$${upg.cost}`;
            header.appendChild(nameEl);
            header.appendChild(costEl);
            row.appendChild(header);

            const bar = document.createElement('div');
            bar.style.display = 'grid';
            bar.style.gridTemplateColumns = `repeat(${upg.maxTier}, 1fr)`;
            bar.style.gap = '4px';
            bar.style.marginTop = '6px';
            // Render each cell and mark cells above effectiveMaxTier as locked
            for (let i = 0; i < upg.maxTier; i++) {
                const cell = document.createElement('div');
                cell.style.height = '16px';
                cell.style.border = '1px solid rgba(0,255,0,0.18)';
                cell.style.borderRadius = '2px';
                // filled if purchased
                if (i < upg.tier) {
                    cell.style.background = '#00ff00';
                } else if (i < upg.effectiveMaxTier) {
                    // available but not yet purchased
                    cell.style.background = 'rgba(0,255,0,0.12)';
                } else {
                    // locked due to level cap
                    cell.style.background = 'rgba(255,255,255,0.04)';
                    cell.style.opacity = '0.5';
                    cell.title = 'Locked: reach higher player level to unlock this tier';
                }
                bar.appendChild(cell);
            }
            row.appendChild(bar);

            const btn = document.createElement('button');
            btn.textContent = upg.tier >= upg.maxTier ? 'MAX' : 'Upgrade';
            btn.style.marginTop = '6px';
            btn.style.padding = '6px 10px';
            btn.style.background = '#0a0a0a';
            btn.style.color = '#00ff00';
            btn.style.border = '2px solid #00ff00';
            btn.style.borderRadius = '6px';
            // Disable if already at effective max tier or out of money
            const atMax = upg.tier >= upg.effectiveMaxTier || upg.tier >= upg.maxTier;
            btn.style.cursor = atMax ? 'default' : 'pointer';
            const hasMoney = state && typeof state.money === 'number' ? (state.money >= upg.cost) : true;
            btn.disabled = atMax || !hasMoney;
            btn.title = atMax ? 'Cannot upgrade - reach higher player level to unlock more tiers' : (!hasMoney ? 'Not enough money' : '');
            btn.addEventListener('click', () => {
                if (this.buy?.(key)) {
                    render();
                }
            });
            row.appendChild(btn);
            return row;
        };

        const render = () => {
            const s = this.getState?.();
            panel.innerHTML = '';
            panel.appendChild(titleBar);
            const stats = document.createElement('div');
            const fuelText = (typeof s.fuelL === 'number' && typeof s.fuelCapacityL === 'number')
                ? ` | Fuel: ${Math.floor(s.fuelL)}/${Math.floor(s.fuelCapacityL)} L`
                : '';
            stats.textContent = `Money: $${s.money} | Level: ${s.level} | XP: ${s.xp}${fuelText}`;
            stats.style.marginBottom = '8px';
            panel.appendChild(stats);
            // Bars in ETS2-like style - engine, fuel tank, fuel efficiency, tyre durability, tyre resilience
            panel.appendChild(renderBar('Engine Power', 'engine', s.upgrades.engine, s));
            panel.appendChild(renderBar('Fuel Tank Capacity', 'fuelTank', s.upgrades.fuelTank, s));
            panel.appendChild(renderBar('Fuel Efficiency (consumption)', 'fuelEff', s.upgrades.fuelEff, s));
            panel.appendChild(renderBar('Tyre Durability (wear)', 'pneuDur', s.upgrades.pneuDur, s));
            panel.appendChild(renderBar('Tyre Resilience (impact)', 'pneuRes', s.upgrades.pneuRes, s));

            // Consumables
            const consumableRow = document.createElement('div');
            consumableRow.style.marginTop = '12px';
            const consumLabel = document.createElement('div');
            consumLabel.textContent = 'Consumables';
            consumLabel.style.fontSize = '13px';
            consumLabel.style.marginBottom = '6px';
            consumableRow.appendChild(consumLabel);

            // Fix tyres
            const fixRow = document.createElement('div');
            fixRow.style.display = 'flex';
            fixRow.style.justifyContent = 'space-between';
            fixRow.style.alignItems = 'center';
            const fixText = document.createElement('div');
            fixText.textContent = 'Fix Tyres (instant)';
            fixText.style.color = '#fff';
            fixRow.appendChild(fixText);
            const fixBtn = document.createElement('button');
            const fixCost = 400;
            fixBtn.textContent = `Buy $${fixCost}`;
            fixBtn.style.padding = '6px 10px';
            fixBtn.style.background = '#0a0a0a';
            fixBtn.style.color = '#00ff00';
            fixBtn.style.border = '2px solid #00ff00';
            fixBtn.style.borderRadius = '6px';
            fixBtn.style.cursor = (s.money >= fixCost) ? 'pointer' : 'default';
            fixBtn.disabled = !(s.money >= fixCost);
            fixBtn.addEventListener('click', () => {
                if (this.buy && this.buy('pneuRepairOneOff')) {
                    render();
                }
            });
            fixRow.appendChild(fixBtn);
            consumableRow.appendChild(fixRow);

            // Refuel
            const refuelRow = document.createElement('div');
            refuelRow.style.display = 'flex';
            refuelRow.style.justifyContent = 'space-between';
            refuelRow.style.alignItems = 'center';
            refuelRow.style.marginTop = '8px';
            const refuelText = document.createElement('div');
            refuelText.textContent = 'Refuel (fill tank)';
            refuelText.style.color = '#fff';
            refuelRow.appendChild(refuelText);
            const refuelBtn = document.createElement('button');
            const refuelCost = s?.upgrades?.refuel?.cost ?? 250;
            refuelBtn.textContent = `Buy $${refuelCost}`;
            refuelBtn.style.padding = '6px 10px';
            refuelBtn.style.background = '#0a0a0a';
            refuelBtn.style.color = '#00ff00';
            refuelBtn.style.border = '2px solid #00ff00';
            refuelBtn.style.borderRadius = '6px';
            const isFull = (typeof s.fuelL === 'number' && typeof s.fuelCapacityL === 'number') ? (s.fuelL >= s.fuelCapacityL - 0.01) : false;
            const canBuyRefuel = (s.money >= refuelCost) && !isFull;
            refuelBtn.style.cursor = canBuyRefuel ? 'pointer' : 'default';
            refuelBtn.disabled = !canBuyRefuel;
            refuelBtn.title = isFull ? 'Tank is already full' : (s.money < refuelCost ? 'Not enough money' : '');
            refuelBtn.addEventListener('click', () => {
                if (this.buy && this.buy('refuel')) {
                    render();
                }
            });
            refuelRow.appendChild(refuelBtn);
            consumableRow.appendChild(refuelRow);

            panel.appendChild(consumableRow);
         };

        render();
        root.appendChild(panel);
        document.body.appendChild(root);
        this.root = root;
    }

    hide() {
        if (this.root && this.root.parentElement) this.root.parentElement.removeChild(this.root);
        this.root = null;
    }
}

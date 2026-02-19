// HUD: top-right stats bars (money, level, health bars, pneu bars)
// plus bottom-left speedometer + fuel widget.
// Pure DOM/canvas UI. No Three.js dependency.

export default class HUD {
    constructor() {
        // top-right
        this.hudElement = null;
        this.moneyEl = null;
        this.levelEl = null;
        this.truckHealthBar = null;
        this.cargoHealthBar = null;
        this.pneuHealthBar = null;
        this.playerProgressBar = null;
        this.pneuWheelBars = null;

        // bottom-left
        this.speedFuelElement = null;
        this.speedReadout = null;
        this.speedCanvas = null;
        this.speedCtx = null;
        this.fuelReadout = null;
        this.fuelBarFill = null;

        this._displayedSpeed = 0;
        this._lastHUDUpdate = 0;
    }

    mount() {
        if (!this.hudElement) this._createHUD();
        if (!this.speedFuelElement) this._createSpeedFuelHUD();
    }

    dispose() {
        try {
            if (this.hudElement?.parentElement) this.hudElement.parentElement.removeChild(this.hudElement);
        } catch {
        }
        try {
            if (this.speedFuelElement?.parentElement) this.speedFuelElement.parentElement.removeChild(this.speedFuelElement);
        } catch {
        }
        this.hudElement = null;
        this.speedFuelElement = null;
    }

    update({progress, truck} = {}) {
        if (!truck || !progress) return;
        const now = performance.now();
        if (now - this._lastHUDUpdate < 100) return; // ~10fps UI updates
        this._lastHUDUpdate = now;

        const stats = (typeof progress.getStats === 'function') ? progress.getStats() : progress;
        if (this.moneyEl) this.moneyEl.textContent = `$${(stats.money || 0).toLocaleString()}`;
        if (this.levelEl) this.levelEl.textContent = `LVL ${stats.level || 1}`;

        // XP progression
        const xpPerLevel = 100;
        const curXp = (stats.xp || 0) % xpPerLevel;
        const xpPct = Math.max(0, Math.min(100, (curXp / xpPerLevel) * 100));
        if (this.playerProgressBar) {
            this.playerProgressBar.style.width = `${xpPct.toFixed(1)}%`;
            this.playerProgressBar.textContent = `${xpPct.toFixed(0)}%`;
        }

        this._updateHealthBars(truck);
        this._updateSpeedFuel(truck);
    }

    _updateHealthBars(truck) {
        if (!this.truckHealthBar || !this.cargoHealthBar) return;

        const truckHP = Math.max(0, Math.min(100, truck.truckHealth));
        const cargoHP = Math.max(0, Math.min(100, truck.cargoHealth));
        const pneuStatus = (typeof truck.getPneuStatus === 'function')
            ? truck.getPneuStatus()
            : {average: 100, perWheel: [100, 100, 100, 100]};

        // Truck HP
        this.truckHealthBar.style.width = `${truckHP}%`;
        this.truckHealthBar.textContent = `${truckHP.toFixed(0)}%`;
        this.truckHealthBar.style.backgroundColor = truckHP >= 75 ? '#0f0' : truckHP >= 50 ? '#9f0' : truckHP >= 25 ? '#ff0' : '#f00';

        // Cargo HP
        if ((truck.cargoMass || 0) > 0) {
            this.cargoHealthBar.style.width = `${cargoHP}%`;
            this.cargoHealthBar.textContent = `${cargoHP.toFixed(0)}%`;
            this.cargoHealthBar.style.backgroundColor = cargoHP >= 75 ? '#0af' : cargoHP >= 50 ? '#0df' : cargoHP >= 25 ? '#fa0' : '#f00';
        } else {
            this.cargoHealthBar.style.width = '100%';
            this.cargoHealthBar.textContent = 'NO CARGO';
            this.cargoHealthBar.style.backgroundColor = '#555';
        }

        // Pneu avg
        if (this.pneuHealthBar) {
            const pneuHP = Math.max(0, Math.min(100, pneuStatus.average || 100));
            this.pneuHealthBar.style.width = `${pneuHP}%`;
            this.pneuHealthBar.textContent = `${pneuHP.toFixed(0)}%`;
            this.pneuHealthBar.style.backgroundColor = pneuHP >= 75 ? '#0af' : pneuHP >= 50 ? '#0df' : pneuHP >= 25 ? '#fa0' : '#f00';
        }

        // per-wheel
        const perWheels = Array.isArray(pneuStatus.perWheel) ? pneuStatus.perWheel : [];
        if (perWheels.length === 4 && this.pneuWheelBars) {
            for (let i = 0; i < 4; i++) {
                const wb = this.pneuWheelBars[i];
                const status = Math.max(0, Math.min(100, perWheels[i] || 0));
                wb.style.width = `${status}%`;
                wb.style.backgroundColor = status >= 75 ? '#0af' : status >= 50 ? '#0df' : status >= 25 ? '#fa0' : '#f00';
            }
        }
    }

    _updateSpeedFuel(truck) {
        if (this.speedCanvas && this.speedCtx && this.speedReadout) {
            const targetSpeed = Math.max(0, Math.min(160, (truck.speed || 0) * 3.6));
            this._displayedSpeed += (targetSpeed - this._displayedSpeed) * 0.12;
            this._drawSpeedometer(this._displayedSpeed);
            this.speedReadout.textContent = `${Math.round(this._displayedSpeed)} km/h`;
        }

        if (this.fuelReadout && typeof truck.fuelL === 'number') {
            const fuelL = Math.max(0, truck.fuelL || 0);
            const fuelCap = Math.max(1, truck.fuelCapacityL || 1);
            const fuelPct = Math.max(0, Math.min(100, (fuelL / fuelCap) * 100));
            this.fuelReadout.textContent = `${fuelL.toFixed(0)}L (${fuelPct.toFixed(0)}%)`;
            if (this.fuelBarFill) this.fuelBarFill.style.width = `${fuelPct.toFixed(0)}%`;
        }
    }

    _createHUD() {
        this.hudElement = document.createElement('div');
        this.hudElement.style.position = 'fixed';
        this.hudElement.style.top = '16px';
        this.hudElement.style.right = '16px';
        this.hudElement.style.width = '280px';
        this.hudElement.style.padding = '10px';
        this.hudElement.style.backgroundColor = 'rgba(8,8,8,0.55)';
        this.hudElement.style.borderRadius = '10px';
        this.hudElement.style.border = '2px solid rgba(255,255,255,0.06)';
        this.hudElement.style.color = '#fff';
        this.hudElement.style.fontFamily = 'monospace';
        this.hudElement.style.zIndex = '1005';
        this.hudElement.style.pointerEvents = 'none';
        this.hudElement.style.display = 'flex';
        this.hudElement.style.flexDirection = 'column';
        this.hudElement.style.gap = '10px';
        document.body.appendChild(this.hudElement);

        const moneyWrap = document.createElement('div');
        moneyWrap.style.display = 'flex';
        moneyWrap.style.flexDirection = 'row';
        moneyWrap.style.alignItems = 'center';
        moneyWrap.style.justifyContent = 'space-between';

        this.moneyEl = document.createElement('div');
        this.moneyEl.style.fontSize = '22px';
        this.moneyEl.style.fontWeight = '900';
        this.moneyEl.style.color = '#ffd700';
        this.moneyEl.style.textShadow = '0 2px 8px rgba(0,0,0,0.8)';
        this.moneyEl.textContent = '$0';

        this.levelEl = document.createElement('div');
        this.levelEl.style.fontSize = '13px';
        this.levelEl.style.padding = '6px 10px';
        this.levelEl.style.background = 'rgba(0,0,0,0.25)';
        this.levelEl.style.border = '1px solid rgba(255,255,255,0.06)';
        this.levelEl.style.borderRadius = '8px';
        this.levelEl.style.color = '#b6ffb6';
        this.levelEl.textContent = 'LVL 1';

        moneyWrap.appendChild(this.moneyEl);
        moneyWrap.appendChild(this.levelEl);
        this.hudElement.appendChild(moneyWrap);

        const makeStackBar = (labelText, initialBg) => {
            const container = document.createElement('div');
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.gap = '6px';

            const label = document.createElement('div');
            label.textContent = labelText;
            label.style.fontSize = '11px';
            label.style.opacity = '0.95';
            container.appendChild(label);

            const bg = document.createElement('div');
            bg.style.width = '100%';
            bg.style.height = '22px';
            bg.style.background = 'linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.12))';
            bg.style.borderRadius = '10px';
            bg.style.overflow = 'hidden';
            bg.style.border = '1px solid rgba(0,0,0,0.35)';

            const fill = document.createElement('div');
            fill.style.width = '100%';
            fill.style.height = '100%';
            fill.style.background = initialBg;
            fill.style.transition = 'width 0.35s ease';
            fill.style.display = 'flex';
            fill.style.alignItems = 'center';
            fill.style.justifyContent = 'center';
            fill.style.fontWeight = '800';
            fill.style.color = '#032';
            bg.appendChild(fill);

            container.appendChild(bg);
            return {container, fill};
        };

        const truckBar = makeStackBar('TRUCK HEALTH', 'linear-gradient(90deg,#00d400,#6fff6f)');
        const cargoBar = makeStackBar('CARGO HEALTH', 'linear-gradient(90deg,#0af,#4eeeff)');
        const pneuBar = makeStackBar('PNEU STATUS', 'linear-gradient(90deg,#ff9a00,#ffd54d)');
        const progBar = makeStackBar('PROGRESSION', 'linear-gradient(90deg,#4ae0ff,#6f9fff)');

        this.truckHealthBar = truckBar.fill;
        this.cargoHealthBar = cargoBar.fill;
        this.pneuHealthBar = pneuBar.fill;
        this.playerProgressBar = progBar.fill;

        this.truckHealthBar.textContent = '100%';
        this.cargoHealthBar.textContent = '100%';
        this.playerProgressBar.textContent = '0%';

        this.hudElement.appendChild(truckBar.container);
        this.hudElement.appendChild(cargoBar.container);
        this.hudElement.appendChild(pneuBar.container);
        this.hudElement.appendChild(progBar.container);

        const pneuWheelsContainer = document.createElement('div');
        pneuWheelsContainer.style.display = 'flex';
        pneuWheelsContainer.style.flexDirection = 'row';
        pneuWheelsContainer.style.gap = '6px';
        pneuWheelsContainer.style.marginTop = '6px';
        this.pneuWheelBars = [];
        for (let i = 0; i < 4; i++) {
            const wb = document.createElement('div');
            wb.style.width = '40px';
            wb.style.height = '10px';
            wb.style.background = 'rgba(255,255,255,0.06)';
            wb.style.border = '1px solid rgba(255,255,255,0.06)';
            wb.style.borderRadius = '4px';
            wb.style.overflow = 'hidden';

            const inner = document.createElement('div');
            inner.style.width = '100%';
            inner.style.height = '100%';
            inner.style.background = '#0af';
            inner.style.transition = 'width 0.25s ease';

            wb.appendChild(inner);
            pneuWheelsContainer.appendChild(wb);
            this.pneuWheelBars.push(inner);
        }
        pneuBar.container.appendChild(pneuWheelsContainer);
    }

    _createSpeedFuelHUD() {
        this.speedFuelElement = document.createElement('div');
        this.speedFuelElement.style.position = 'fixed';
        this.speedFuelElement.style.bottom = '16px';
        this.speedFuelElement.style.left = '16px';
        this.speedFuelElement.style.width = '240px';
        this.speedFuelElement.style.padding = '10px';
        this.speedFuelElement.style.backgroundColor = 'rgba(0,0,0,0.55)';
        this.speedFuelElement.style.borderRadius = '12px';
        this.speedFuelElement.style.border = '1px solid rgba(255,255,255,0.06)';
        this.speedFuelElement.style.color = '#fff';
        this.speedFuelElement.style.fontFamily = 'monospace';
        this.speedFuelElement.style.zIndex = '1006';
        this.speedFuelElement.style.pointerEvents = 'none';
        this.speedFuelElement.style.display = 'flex';
        this.speedFuelElement.style.flexDirection = 'column';
        this.speedFuelElement.style.alignItems = 'center';
        this.speedFuelElement.style.gap = '8px';
        document.body.appendChild(this.speedFuelElement);

        const spWrap = document.createElement('div');
        spWrap.style.display = 'flex';
        spWrap.style.flexDirection = 'column';
        spWrap.style.alignItems = 'center';
        spWrap.style.width = '100%';

        const spLabel = document.createElement('div');
        spLabel.textContent = 'SPEED';
        spLabel.style.fontSize = '12px';
        spLabel.style.opacity = '0.95';
        spLabel.style.marginBottom = '2px';
        spWrap.appendChild(spLabel);

        this.speedReadout = document.createElement('div');
        this.speedReadout.style.fontSize = '34px';
        this.speedReadout.style.fontWeight = '900';
        this.speedReadout.style.color = '#7CFF7C';
        this.speedReadout.style.textAlign = 'center';
        this.speedReadout.style.width = '100%';
        spWrap.appendChild(this.speedReadout);
        this.speedFuelElement.appendChild(spWrap);

        const canvas = document.createElement('canvas');
        canvas.width = 220;
        canvas.height = 220;
        canvas.style.width = '220px';
        canvas.style.height = '220px';
        canvas.style.display = 'block';
        this.speedCanvas = canvas;
        this.speedCtx = canvas.getContext('2d');
        this.speedFuelElement.appendChild(canvas);

        const fuelLabel = document.createElement('div');
        fuelLabel.textContent = 'FUEL';
        fuelLabel.style.fontSize = '12px';
        fuelLabel.style.opacity = '0.95';
        fuelLabel.style.marginTop = '4px';
        this.speedFuelElement.appendChild(fuelLabel);

        const fuelBg = document.createElement('div');
        fuelBg.style.width = '92%';
        fuelBg.style.height = '14px';
        fuelBg.style.background = 'rgba(255,255,255,0.06)';
        fuelBg.style.borderRadius = '10px';
        fuelBg.style.overflow = 'hidden';
        fuelBg.style.marginBottom = '2px';

        const fuelFill = document.createElement('div');
        fuelFill.style.width = '100%';
        fuelFill.style.height = '100%';
        fuelFill.style.background = 'linear-gradient(90deg,#ffd54d,#ff8a00)';
        fuelFill.style.transition = 'width 0.4s ease, box-shadow 0.3s ease';
        fuelFill.style.borderRadius = '10px';
        fuelBg.appendChild(fuelFill);
        this.speedFuelElement.appendChild(fuelBg);

        this.fuelReadout = document.createElement('div');
        this.fuelReadout.style.fontSize = '13px';
        this.fuelReadout.style.fontWeight = '700';
        this.fuelReadout.style.color = '#ffd54d';
        this.fuelReadout.style.marginTop = '2px';
        this.fuelReadout.style.marginBottom = '2px';
        this.fuelReadout.textContent = '0L (0%)';
        this.speedFuelElement.appendChild(this.fuelReadout);

        this.fuelBarFill = fuelFill;
        this._displayedSpeed = 0;
        this._drawSpeedometer(0);
    }

    _drawSpeedometer(speed = 0) {
        if (!this.speedCanvas || !this.speedCtx) return;
        const ctx = this.speedCtx;
        const cw = this.speedCanvas.width;
        const ch = this.speedCanvas.height;
        const cx = cw / 2;
        const cy = ch / 2;
        const radius = Math.min(cx, cy) - 14;

        ctx.clearRect(0, 0, cw, ch);

        const bgGrad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 1.05);
        bgGrad.addColorStop(0, 'rgba(255,255,255,0.02)');
        bgGrad.addColorStop(1, 'rgba(0,0,0,0.5)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineWidth = 6;
        const ringGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
        ringGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
        ringGrad.addColorStop(1, 'rgba(255,255,255,0.02)');
        ctx.strokeStyle = ringGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        const maxSpeed = 160;
        const startA = Math.PI * 1.15;
        const endA = Math.PI * -0.15;
        const sweep = endA - startA;

        ctx.font = '12px monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        const majorStep = 20;
        for (let v = 0; v <= maxSpeed; v += 5) {
            const t = v / maxSpeed;
            const ang = startA + t * sweep;
            const inner = radius - (v % majorStep === 0 ? 16 : 10);
            const outer = radius - 2;
            const x1 = cx + inner * Math.cos(ang);
            const y1 = cy + inner * Math.sin(ang);
            const x2 = cx + outer * Math.cos(ang);
            const y2 = cy + outer * Math.sin(ang);
            ctx.lineWidth = (v % majorStep === 0) ? 3 : 1.5;
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            if (v % majorStep === 0) {
                const tx = cx + (radius - 30) * Math.cos(ang);
                const ty = cy + (radius - 30) * Math.sin(ang);
                ctx.fillStyle = 'rgba(255,255,255,0.9)';
                ctx.fillText(String(v), tx, ty);
            }
        }

        const pct = Math.max(0, Math.min(1, speed / maxSpeed));
        const fillAngEnd = startA + pct * sweep;
        ctx.lineWidth = 8;
        ctx.strokeStyle = 'rgba(124,255,124,0.9)';
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 8, startA, fillAngEnd, sweep < 0);
        ctx.stroke();

        const needleAng = startA + pct * sweep;
        const nx = cx + (radius - 32) * Math.cos(needleAng);
        const ny = cy + (radius - 32) * Math.sin(needleAng);

        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 6;
        ctx.moveTo(cx - Math.cos(needleAng) * 6, cy - Math.sin(needleAng) * 6);
        ctx.lineTo(nx - Math.cos(needleAng) * 6, ny - Math.sin(needleAng) * 6);
        ctx.stroke();

        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255,80,80,0.98)';
        ctx.lineWidth = 4;
        ctx.moveTo(cx, cy);
        ctx.lineTo(nx, ny);
        ctx.stroke();

        ctx.beginPath();
        ctx.fillStyle = '#222';
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
    }
}


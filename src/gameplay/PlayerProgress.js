// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\gameplay\PlayerProgress.js

export default class PlayerProgress {
    constructor() {
        this.money = 0;
        this.xp = 0;
        this.level = 1;
        // Upgrades: split into dedicated categories so player can buy separate effects
        this.upgrades = {
            engine:     { tier: 0, maxTier: 10 }, // engine power
            fuelTank:   { tier: 0, maxTier: 10 }, // fuel tank capacity
            fuelEff:    { tier: 0, maxTier: 10 }, // fuel efficiency (reduces consumption rate)
            pneuDur:    { tier: 0, maxTier: 10 }, // tyre durability (reduces wear rate)
            pneuRes:    { tier: 0, maxTier: 10 }, // tyre resilience (reduces damage on impact)
            pneuRepair: { tier: 0, maxTier: 999 }, // consumable-like: each purchase repairs tyres
            // consumable-like: each purchase refuels the truck
            refuel:     { tier: 0, maxTier: 999 }
        };
        this.base = {
            finalDrive: 3.42,
            // keep base values needed for applied effects
            maxBrakeForce: 60000,
            fuelCapacityL: 300,
            mu: 0.9,
            // base tyre wear rate multiplier (lower is slower wear)
            baseTyreWearRate: 0.8,
        };
    }

    addReward({ money = 0, xp = 0 }) {
        this.money += money;
        this.xp += xp;
        const newLevel = Math.floor(this.xp / 100) + 1;
        if (newLevel !== this.level) this.level = newLevel;
    }

    // Pricing per category (base cost and per-tier growth); level factor increases prices
    _categoryPricing(key) {
        const lvl = Math.max(1, this.level);
        const tier = Math.max(0, this.upgrades[key]?.tier || 0);
        const baseMap = { engine: 120, fuelTank: 90, fuelEff: 110, pneuDur: 100, pneuRes: 110, pneuRepair: 400, refuel: 250 };
        const base = baseMap[key] || 100;
        const perTier = 1.35; // exponential by tier
        const perLevel = 1.12; // exponential by level
        const price = Math.floor(base * Math.pow(perTier, tier) * Math.pow(perLevel, lvl - 1));
        return price;
    }

    getUpgradeCosts() {
        return {
            engineCost: this._categoryPricing('engine'),
            fuelTankCost: this._categoryPricing('fuelTank'),
            fuelEffCost: this._categoryPricing('fuelEff'),
            pneuDurCost: this._categoryPricing('pneuDur'),
            pneuResCost: this._categoryPricing('pneuRes'),
            pneuRepairCost: this._categoryPricing('pneuRepair'),
            refuelCost: this._categoryPricing('refuel')
        };
    }

    // For consumables we allow purchase even beyond level cap.
    canPurchase(key) {
        const price = this._categoryPricing(key);
        const info = this.upgrades[key];
        if (!info) return false;

        if (key === 'pneuRepair' || key === 'refuel') {
            return this.money >= price;
        }

        const effectiveMax = Math.min(info.maxTier, Math.max(1, this.level));
        if (info.tier >= effectiveMax) return false;
        return this.money >= price;
    }

    purchaseUpgrade(key) {
        const info = this.upgrades[key];
        if (!info) return false;
        const price = this._categoryPricing(key);
        if (this.money < price) return false;

        if (key === 'pneuRepair' || key === 'refuel') {
            this.money -= price;
            info.tier += 1;
            return true;
        }

        const effectiveMax = Math.min(info.maxTier, Math.max(1, this.level));
        if (info.tier >= effectiveMax) return false;
        this.money -= price;
        info.tier += 1;
        return true;
    }

    // Apply all upgrade effects to the truck
    applyTruckUpgrades(truck) {
        if (!truck) return;
        const eT = this.upgrades.engine.tier;
        const ft = this.upgrades.fuelTank.tier;
        const fe = this.upgrades.fuelEff.tier;
        const pd = this.upgrades.pneuDur.tier;
        const pr = this.upgrades.pneuRes.tier;
        // Engine: final drive and engine power scale
        truck.finalDrive = this.base.finalDrive * (1 + eT * 0.05);
        truck.enginePowerScale = 1 + eT * 0.15; // 15% engine power per tier

        // Fuel: increase capacity (and refill proportionally)
        const newFuelCap = Math.floor(this.base.fuelCapacityL * (1 + ft * 0.08));
        const fillPct = truck.fuelCapacityL > 0 ? (truck.fuelL / truck.fuelCapacityL) : 1;
        truck.fuelCapacityL = newFuelCap;
        truck.fuelL = Math.min(newFuelCap, Math.max(0, Math.floor(newFuelCap * fillPct)));

        // Fuel efficiency: reduce fuel consumption rates based on separate upgrade tier (fuelEff)
        if (!truck._fuelConsumptionBase) {
            truck._fuelConsumptionBase = Object.assign({}, truck.fuelConsumption || { idleLph: 2.0, throttleLphMax: 40.0, speedLphMax: 8.0 });
        }
        // Each fuelEff tier reduces consumption multiplicatively; clamp minimum to 40% of base
        const fuelEffPerTier = 0.05; // 5% per tier
        const fuelMult = Math.max(0.4, 1 - fe * fuelEffPerTier);
        truck.fuelConsumption.idleLph = truck._fuelConsumptionBase.idleLph * fuelMult;
        truck.fuelConsumption.throttleLphMax = truck._fuelConsumptionBase.throttleLphMax * fuelMult;
        truck.fuelConsumption.speedLphMax = truck._fuelConsumptionBase.speedLphMax * fuelMult;

        // Pneu Durability (reduce wear rate)
        const baseWear = this.base.baseTyreWearRate || 0.8;
        const durReductionPerTier = 0.06; // 6% per tier
        const wearRate = Math.max(0.12, baseWear * Math.max(0.16, 1 - pd * durReductionPerTier));
        try { truck._tyreWearRate = wearRate; } catch (e) { truck._tyreWearRate = baseWear; }

        // Pneu Resilience (reduce tyre damage on impact)
        const dmgReductionPerTier = 0.06; // 6% per tier
        truck.pneuDamageMultiplier = Math.max(0.3, 1 - pr * dmgReductionPerTier);
    }

    // Expose state for UI
    getStats() {
        const makeInfo = (key) => {
            const info = this.upgrades[key];
            const max = info?.maxTier || 0;
            const effectiveMax = Math.min(max, Math.max(1, this.level));
            return { tier: info.tier, maxTier: max, effectiveMaxTier: effectiveMax, cost: this._categoryPricing(key) };
        };
        return {
            money: this.money,
            xp: this.xp,
            level: this.level,
            upgrades: {
                engine:  makeInfo('engine'),
                fuelTank: makeInfo('fuelTank'),
                fuelEff:  makeInfo('fuelEff'),
                pneuDur:  makeInfo('pneuDur'),
                pneuRes:  makeInfo('pneuRes'),
                pneuRepair: makeInfo('pneuRepair'),
                refuel: makeInfo('refuel')
            }
        };
    }
}

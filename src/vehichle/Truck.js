import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export default class Truck {
    constructor(scene, roadIndex) {
        this.scene = scene;
        // Road height provider (RoadIndex)
        this.roadIndex = roadIndex;
        this.model = new THREE.Group();
        this.scene.add(this.model);

        this.position = new THREE.Vector3(0, 0, 0); // Truck position in world
        this.rotation = 0;
        this.speed = 0;
        this.groundY = 0.0;
        this.pitch = 0;

        // Steering & geometry
        this.steeringAngle = 0;
        this.maxSteering = THREE.MathUtils.degToRad(30);
        this.wheels = [];

        // Suspension
        this.frontAxleHeight = 0.0; // Height of front axle
        this.rearAxleHeight = 0.0;  // Height of rear axle
        this.suspensionSpeed = 8.0; // How fast suspension responds (units/sec)

        // --- Physics state ---
        this.velocity = new THREE.Vector3(0, 0, 0); // world-space velocity (m/s)

        // Base physical parameters
        this.baseMass = 8000;
        this.cargoMass = 0;
        this.wheelBase = 4.5;
        this.wheelRadius = 0.55;
        this.finalDrive = 3.42;
        this.mu = 0.9;
        this.c_rr = 0.015;
        this.rho = 1.225;
        this.Cd = 0.6;
        this.frontalArea = 8.0;
        this.maxBrakeForce = 60000;
        this.targetTopSpeed = 27.78;
        // --- Upgrade scales ---
        this.enginePowerScale = 1.0;
        this.maxReverseKmh = 20;
        this.reversePowerScale = 2.6;
        this.reverseLaunchBoost = 3.0;
        this.reverseLaunchThresholdKmh = 12;

        if (typeof window !== 'undefined') {
            window.setMaxReverseKmh = (v) => { this.maxReverseKmh = Number(v) || this.maxReverseKmh; console.log('maxReverseKmh =', this.maxReverseKmh); };
            window.setReversePowerScale = (v) => { this.reversePowerScale = Number(v) || this.reversePowerScale; console.log('reversePowerScale =', this.reversePowerScale); };
            window.setReverseLaunchBoost = (v) => { this.reverseLaunchBoost = Number(v) || this.reverseLaunchBoost; console.log('reverseLaunchBoost =', this.reverseLaunchBoost); };
            window.getReverseSettings = () => ({ maxReverseKmh: this.maxReverseKmh, reversePowerScale: this.reversePowerScale, reverseLaunchBoost: this.reverseLaunchBoost, reverseLaunchThresholdKmh: this.reverseLaunchThresholdKmh });
        }

        // Fuel system
        this.fuelCapacityL = 300;          // liters
        this.fuelL = 300;                  // current liters
        this.fuelDensity = 0.832;          // kg/L (diesel)
        this.engineOn = true;

        this.fuelConsumption = {
            idleLph: 2.0,
            throttleLphMax: 40.0,
            speedLphMax: 8.0
        };
        // Expose a runtime helper to tweak fuel consumption
        if (typeof window !== 'undefined') {
            window.setFuelConsumption = (idle, throttleMax, speedMax) => {
                if (typeof idle === 'number') this.fuelConsumption.idleLph = idle;
                if (typeof throttleMax === 'number') this.fuelConsumption.throttleLphMax = throttleMax;
                if (typeof speedMax === 'number') this.fuelConsumption.speedLphMax = speedMax;
                console.log('Fuel consumption set to', this.fuelConsumption);
            };
        }

        // Powertrain state
        this.rpm = 900;             // engine rpm
        this.gearRatios = [0, 7.2, 5.0, 3.6, 2.5, 1.7, 1.2, 0.86];
        this.maxGear = this.gearRatios.length - 1;
        this.gear = 1;
        this.upshiftByGear = { 1: 2600, 2: 2700, 3: 2800, 4: 1900, 5: 1900, 6: 1900, 7: 1900 };
        this.downshiftByGear = { 2: 1050, 3: 1000, 4: 950, 5: 900, 6: 900, 7: 900 };

        this.throttle = 0;       // -1 .. 1
        this.brake = 0;          // 0..1
        this.throttleFiltered = 0;

        // Crash handling
        this.crashed = false;
        this.roll = 0;
        this.steerCommand = 0;
        this.steerRampRate = 1.8;
        this.steerDecayRate = 2.5;
        // Crash tuning
        this.crashAccum = 0;

        // Dimensions and roll dynamics
        this.halfWidth = 1.2;
        this.halfHeight = 1.5;
        this.halfLength = 3.0;
        this.rollAngularVel = 0;
        this.rollDamping = 0.8;
        this._bbLocal = { minX: -1, maxX: 1, minY: 0, maxY: 2 };

        // Headlights (simple spotlights)
        this.headlights = [];
        this.headlightsOn = false;
        this.highBeamsOn = false;
        this.headlightsManual = false;

        // Headlight tuning (low/high)
        this.headlightSettings = {
            low: { intensity: 35, distance: 120, angle: Math.PI / 5, penumbra: 0.25, decay: 0.6 },
            high: { intensity: 65, distance: 220, angle: Math.PI / 6, penumbra: 0.18, decay: 0.55 }
        };

        this.usePhysics = false;

        // Health system
        this.truckHealth = 100;
        this.cargoHealth = 100;
        this.pneuHealth = [100, 100, 100, 100]; // percent

        // Handbrake (Space)
        this.handbrake = 0; // 0..1
        this.handbrakeForce = 90000;

        // Tyre wear coefficients (can be tweaked via console)
        this._tyreWearRate = 0.8;
        this._tyreWearOnBrake = 6.0;
        this._tyreWearOnAccel = 2.5;

        // Tyre wear tuning: tick slower and only when moving
        this._tyreWearMinSpeedMs = 0.7;
        this._tyreWearTimeScale = 0.25;

        if (typeof window !== 'undefined') {
            window.setTyreWearRate = (v) => { this._tyreWearRate = Number(v) || this._tyreWearRate; console.log('tyreWearRate=', this._tyreWearRate); };
        }
        this.pneuDamageThresholdMs = 0.5;
        if (typeof window !== 'undefined') {
            window.setPneuDamageThreshold = (v) => { this.pneuDamageThresholdMs = Number(v) || this.pneuDamageThresholdMs; console.log('pneuDamageThresholdMs =', this.pneuDamageThresholdMs); };
        }
        this.gameOver = false;

        this.minDamageSpeedKmh = 12;
        this.damageCooldownSec = 0.6;
        this._damageCooldown = 0;

        if (typeof window !== 'undefined') {
            window.setMinDamageSpeedKmh = (v) => {
                this.minDamageSpeedKmh = Math.max(0, Number(v) || 0);
            };
            window.setDamageCooldownSec = (v) => {
                this.damageCooldownSec = Math.max(0, Number(v) || 0);
            };
        }

        this._loadTruck();
    }

    getPneuStatus() {
        const arr = this.pneuHealth || [100,100,100,100];
        const sum = arr.reduce((s,v) => s + (isFinite(v)?v:100), 0);
        const avg = sum / arr.length;
        return { perWheel: arr.slice(), average: avg };
    }

    getEffectiveMass() {
        return this.baseMass + this.cargoMass + (this.fuelL * this.fuelDensity);
    }

    /**
     * Take damage from collision - reduces truck and cargo health
     * @param {number} speed - Collision speed in m/s
     */
    takeDamage(speed) {
        if (this.gameOver) return;

        const speedKmh = Math.abs(speed) * 3.6;

        const minKmh = (typeof this.minDamageSpeedKmh === 'number') ? this.minDamageSpeedKmh : 12;
        if (speedKmh < minKmh) return;

        // Cooldown so you don't lose health every frame while sliding along a wall
        if ((this._damageCooldown || 0) > 0) return;
        this._damageCooldown = (typeof this.damageCooldownSec === 'number') ? this.damageCooldownSec : 0.6;

        let truckDamage = 0;
        let cargoDamage = 0;

        if (speedKmh < 10) {
            truckDamage = speedKmh * 0.2; // Up to 2%
            cargoDamage = speedKmh * 0.1; // Up to 1%
        } else if (speedKmh < 30) {
            truckDamage = 2 + (speedKmh - 10) * 0.4; // 2-10%
            cargoDamage = 1 + (speedKmh - 10) * 0.3; // 1-7%
        } else if (speedKmh < 60) {
            truckDamage = 10 + (speedKmh - 30) * 0.67; // 10-30%
            cargoDamage = 7 + (speedKmh - 30) * 0.57; // 7-24%
        } else {
            truckDamage = 30 + Math.min(20, (speedKmh - 60) * 0.5); // 30-50%
            cargoDamage = 24 + Math.min(26, (speedKmh - 60) * 0.65); // 24-50%
        }

        this.truckHealth = Math.max(0, this.truckHealth - truckDamage);

        if (this.cargoMass > 0) {
            this.cargoHealth = Math.max(0, this.cargoHealth - cargoDamage);
        }

        if (this.truckHealth < 25) {
            this.gameOver = true;
        }

        const tyreDamageBase = Math.min(30, truckDamage * 0.8);
        const mult = (typeof this.pneuDamageMultiplier === 'number') ? this.pneuDamageMultiplier : 1.0;
        const tyreDamage = tyreDamageBase * mult;
        const pneuDamageThresholdMs = this.pneuDamageThresholdMs ?? 0.5;
        const impactMoving = Math.abs(speed) > pneuDamageThresholdMs;
        const truckMoving = Math.abs(this.speed || 0) > pneuDamageThresholdMs;
        if (impactMoving || truckMoving) {
            for (let i = 0; i < this.pneuHealth.length; i++) {
                this.pneuHealth[i] = Math.max(0, this.pneuHealth[i] - tyreDamage);
            }
        }
    }


    _loadTruck() {
        const loader = new GLTFLoader();
        loader.load(
            "./assets/models/low_poly_truck.glb",
            (gltf) => {
                const truckModel = gltf.scene;
                truckModel.scale.set(2, 2, 2);
                truckModel.rotation.y = Math.PI;
                this.model.add(truckModel);
                truckModel.traverse((obj) => {
                    if (obj.isMesh) {
                        obj.visible = true;
                        obj.frustumCulled = false;
                        obj.castShadow = true;
                        obj.receiveShadow = true;
                        if (obj.material) {
                            if (Array.isArray(obj.material)) {
                                obj.material.forEach(m => {
                                    m.transparent = false;
                                    m.opacity = 1;
                                    m.side = THREE.DoubleSide;
                                    m.toneMapped = true;
                                    m.needsUpdate = true;
                                });
                            } else {
                                obj.material.transparent = false;
                                obj.material.opacity = 1;
                                obj.material.side = THREE.DoubleSide;
                                obj.material.toneMapped = true;
                                obj.material.needsUpdate = true;
                            }
                        }
                    }
                });
                const box = new THREE.Box3().setFromObject(truckModel);
                const size = new THREE.Vector3();
                box.getSize(size);
                this.halfWidth = Math.max(0.5, size.x * 0.5);
                this.halfHeight = Math.max(0.5, size.y * 0.5);
                this.halfLength = Math.max(0.5, size.z * 0.5);
                this._bbLocal = { minX: box.min.x, maxX: box.max.x, minY: 0, maxY: size.y };
                truckModel.position.y = -box.min.y;
                this._findWheels(truckModel);
                this._createCameraMount(truckModel, box, size);
                this._createHeadlights(truckModel, box, size);
             },
            undefined,
            (e) => console.error("Truck load error", e)
        );
    }

    _findWheels(model) {
        const frontLeft = model.getObjectByName("Wheel003_18");
        const rearLeft = model.getObjectByName("Wheel002_20");
        const frontRight = model.getObjectByName("Wheel001_19");
        const rearRight = model.getObjectByName("Wheel004_21");

        if (!frontLeft || !rearLeft || !frontRight || !rearRight) {
            console.warn("⚠️ Could not find all 4 wheels, check names in model!");
            return;
        }

        const createSteeringPivot = (wheelMesh, isLeft) => {
            const pivot = new THREE.Group();
            const parent = wheelMesh.parent;
            const pos = wheelMesh.position.clone();
            const rot = wheelMesh.rotation.clone();

            const originalRot = { x: rot.x, y: rot.y, z: rot.z };

            parent.remove(wheelMesh);

            pivot.position.copy(pos);
            pivot.rotation.set(rot.x, 0, rot.z); // Y will be controlled by steering
            parent.add(pivot);

            // Reset wheel position/rotation and add to pivot
            wheelMesh.position.set(0, 0, 0);
            wheelMesh.rotation.set(0, 0, 0);
            pivot.add(wheelMesh);

            let steerMultiplier = 1;
            if (Math.abs(originalRot.y) > Math.PI / 2) {
                steerMultiplier = -1;
            }

            return { pivot, mesh: wheelMesh, steerMultiplier, originalRot };
        };

        const frontLeftSteering = createSteeringPivot(frontLeft, true);
        const frontRightSteering = createSteeringPivot(frontRight, false);

        const frontZAvg = (frontLeftSteering.pivot.position.z + frontRightSteering.pivot.position.z) * 0.5;
        const rearZAvg  = (rearLeft.position.z + rearRight.position.z) * 0.5;
        this.frontSign = (frontZAvg >= rearZAvg) ? 1 : -1; // +Z means front if true, else -Z

        this.wheels = [
            { pivot: frontLeftSteering.pivot, mesh: frontLeftSteering.mesh, isFront: true, isLeft: true,  spin: 0, radius: 0.4, steerMultiplier: -1, invertSpin: true },
            { pivot: null,                    mesh: rearLeft,             isFront: false, isLeft: true,  spin: 0, radius: 0.4, steerMultiplier:  1, invertSpin: true },
            { pivot: frontRightSteering.pivot,mesh: frontRightSteering.mesh,isFront: true,isLeft: false,spin: 0, radius: 0.4, steerMultiplier:  1, invertSpin: false },
            { pivot: null,                    mesh: rearRight,            isFront: false, isLeft: false, spin: 0, radius: 0.4, steerMultiplier:  1, invertSpin: true },
        ];

    }

    _engineTorqueCurve(rpm) {
        const idle = 600;
        const redline = 3000; // allow up to 3k as user mentions 2000-3000 shift range
        if (rpm < idle) return 450;
        if (rpm < 1100) return 700 + (rpm - 600) * (300 / 500);
        if (rpm < 1600) return 1000;
        if (rpm < 2200) return 1000 - (rpm - 1600) * 150 / 600;
        if (rpm < redline) return 850 - (rpm - 2200) * 400 / 800;
        return 500;
    }

    update(dt, input) {
        if (!this.position) {
            this.position = new THREE.Vector3(0, 0, 0);
        }
        if (!this.model) {
            return;
        }
        const a = input?.actions || {};

        const forward = !!a.throttle;
        const back = !!a.brake;
        const left = a.steer < -0.1;
        const right = a.steer > 0.1;
        const space = !!a.handbrake;

        // Tick down collision damage cooldown
        if ((this._damageCooldown || 0) > 0) {
            this._damageCooldown = Math.max(0, this._damageCooldown - dt);
        }

        // Refuel (R)
        if (a.refuel) {
            this.fuelL = this.fuelCapacityL;
            this.engineOn = true;
        }

        // Reset (C) also clears damage cooldown to avoid "stuck" state
        if (a.reset) {
            this._damageCooldown = 0;
        }

        // Cargo adjust (J/K)
        if (a.cargoDown) this.cargoMass = Math.max(0, this.cargoMass - 250);
        if (a.cargoUp) this.cargoMass = Math.min(30000, this.cargoMass + 250);

        // Headlight toggle (L) - manual control (cycle Off->Low->High)
        if (a.toggleHeadlights) {
            this.headlightsManual = true;
            this.cycleHeadlights();
        }

        // High beams toggle (H)
        if (a.toggleHighBeams) {
            this.headlightsManual = true;
            this.toggleHighBeams();
        }

        // Input mapping
        let throttleInput = 0, brakeInput = 0, reverse = false;
        if (forward) throttleInput = 1;
        if (back && !forward) {
            if (this.speed > 0.8) {
                brakeInput = 1;
            } else {
                reverse = true;
                throttleInput = 1;
            }
        }
        if (!this.engineOn || this.fuelL <= 0) { throttleInput = 0; this.engineOn = false; }
        this.throttle = reverse ? -throttleInput : throttleInput;
        this.throttleFiltered = THREE.MathUtils.lerp(this.throttleFiltered, this.throttle, 1 - Math.exp(-8 * dt));
        this.brake = brakeInput;

        this.handbrake = space ? 1 : 0;

        if (this.setBrakeLightsOn) {
            this.setBrakeLightsOn(reverse || brakeInput > 0 || this.handbrake > 0);
        }

        const speedAbs = Math.abs(this.speed);
        const effectiveMass = this.getEffectiveMass();

        const pneuAvgPct = (this.getPneuStatus()?.average ?? 100);
        const pneuFactor = THREE.MathUtils.clamp(pneuAvgPct / 100.0, 0, 1);


        const pneuStability = 0.35 + 0.65 * pneuFactor;

        if (!this.crashed) {
            if (left && !right) this.steerCommand -= this.steerRampRate * dt;
            else if (right && !left) this.steerCommand += this.steerRampRate * dt;
            else this.steerCommand = THREE.MathUtils.lerp(this.steerCommand, 0, 1 - Math.exp(-this.steerDecayRate * dt));
            this.steerCommand = THREE.MathUtils.clamp(this.steerCommand, -1, 1);
            const speedFactor = 1 / (1 + Math.abs(this.speed) * 0.12);
            const minAngle = THREE.MathUtils.degToRad(6);
            const allowedSteer = Math.max(minAngle, (this.maxSteering * speedFactor + THREE.MathUtils.degToRad(2)) * pneuStability);
            const steerTarget = this.steerCommand * allowedSteer;
            this.steeringAngle = THREE.MathUtils.lerp(this.steeringAngle, steerTarget, 1 - Math.exp(-10 * dt));
        } else {
            this.steeringAngle = THREE.MathUtils.lerp(this.steeringAngle, 0, 1 - Math.exp(-6 * dt));
            this.steerCommand = 0;
        }

        // ENGINE / RPM
        const currentRatio = this.gearRatios[this.gear];
        const effectiveRatio = currentRatio * this.finalDrive;
        const wheelOmega = speedAbs / this.wheelRadius;
        let targetRPM = wheelOmega * effectiveRatio * 60 / (2 * Math.PI);
        targetRPM = Math.max(700, targetRPM);
        this.rpm = THREE.MathUtils.lerp(this.rpm, targetRPM, 1 - Math.exp(-5 * dt));

        // AUTO SHIFTING
        const upshiftRPM = this.upshiftByGear[this.gear] || 1900;
        const downshiftRPM = this.downshiftByGear[this.gear] || 900;
        if (this.rpm > upshiftRPM && this.gear < this.maxGear && Math.abs(this.throttleFiltered) > 0.1) { this.gear++; this.rpm *= 0.72; }
        else if (this.rpm < downshiftRPM && this.gear > 1) { this.gear--; this.rpm *= 1.25; }


        let reverseScale = (this.throttleFiltered < 0) ? this.reversePowerScale : 1.0;
        if (reverse && Math.abs(this.speed) * 3.6 < (this.reverseLaunchThresholdKmh || 12)) {
            reverseScale *= (this.reverseLaunchBoost || 1.0);
        }
        const baseTorque = this._engineTorqueCurve(this.rpm) * this.enginePowerScale * reverseScale * (this.throttleFiltered >= 0 ? 1 : -1) * Math.abs(this.throttleFiltered);
        const speedLimiter = THREE.MathUtils.clamp(0.3 + (Math.min(speedAbs, 13.9) / 13.9) * 0.7, 0.3, 1.0);
        const lowGearLimiter = (this.gear <= 3) ? 0.9 : 1.0;
        const engineTorque = baseTorque * speedLimiter * lowGearLimiter;
        let driveForce = 0;
        if (this.engineOn) {
            const wheelTorque = engineTorque * effectiveRatio; // Nm
            driveForce = wheelTorque / this.wheelRadius; // N
        }
        const g = 9.81;
        const normalForce = effectiveMass * g;

        driveForce *= 0.7 + 0.3 * pneuFactor;

        const tractionLimit = (this.mu * 0.75) * normalForce * Math.max(0.05, pneuFactor);
        driveForce = THREE.MathUtils.clamp(driveForce, -tractionLimit, tractionLimit);

        const rrMultiplier = 1 + (1 - pneuFactor) * 2.0; // at 0% tyres -> 3x rolling resistance

         const speedAbsBefore = Math.abs(this.speed);
         let rollingForceDir = Math.sign(this.speed);
         if (speedAbsBefore < 0.05) rollingForceDir = this.throttleFiltered !== 0 ? (this.throttleFiltered < 0 ? -1 : 1) : 0;
        let rollingForce = this.c_rr * normalForce * rollingForceDir;
        rollingForce *= rrMultiplier;
        const aeroForce = 0.5 * this.rho * this.Cd * this.frontalArea * this.speed * this.speed * Math.sign(this.speed);
        const brakeForce = (this.brake || this.handbrake) ? (this.maxBrakeForce + this.handbrakeForce * (this.handbrake || 0)) * Math.sign(this.speed) : 0;
        let netForce = driveForce - rollingForce - aeroForce - brakeForce;

        if (pneuFactor <= 0.02) {
            netForce = netForce * 0.05 - Math.sign(this.speed) * Math.abs(this.speed) * normalForce * 0.02;
        }

         const staticThresholdForce = normalForce * 0.005;
         if (speedAbsBefore < 0.05 && Math.abs(netForce) < staticThresholdForce && Math.abs(this.throttleFiltered) < 0.05 && brakeInput === 0 && !this.handbrake) {
              netForce = 0;
              this.speed = 0;
          }

        const accel = netForce / effectiveMass; // m/s^2 along forward axis


        let heading = this.rotation;
        const dirX = Math.sin(heading);
        const dirZ = -Math.cos(heading);
        this.velocity.x = dirX * this.speed;
        this.velocity.z = dirZ * this.speed;
        const prevSpeed = this.speed;
        const maxReverseMsLocal = (this.maxReverseKmh || 10) / 3.6;
        if (typeof window !== 'undefined' && window.REVERSE_ASSIST === undefined) window.REVERSE_ASSIST = true;
        if (typeof window !== 'undefined' && window.REVERSE_ASSIST_FACTOR === undefined) window.REVERSE_ASSIST_FACTOR = 1.8;
        if (typeof window !== 'undefined' && window.REVERSE_ASSIST_PROGRESS_RATE === undefined) window.REVERSE_ASSIST_PROGRESS_RATE = 0.35;
        if (typeof window !== 'undefined' && window.REVERSE_ASSIST_MAX_FRAC === undefined) window.REVERSE_ASSIST_MAX_FRAC = 0.7;

        if (reverse && !this.usePhysics && typeof window !== 'undefined' && window.REVERSE_ASSIST) {
            if (this._reverseAssistProgress === undefined) this._reverseAssistProgress = 0;
            const progRate = Number(window.REVERSE_ASSIST_PROGRESS_RATE) || 0.35;
            this._reverseAssistProgress = Math.min(1, this._reverseAssistProgress + progRate * dt);

            const startFrac = 0.05; // 5% initial
            const maxFrac = Number(window.REVERSE_ASSIST_MAX_FRAC) || 0.7; // cap at 70% by default
            const frac = startFrac + (maxFrac - startFrac) * this._reverseAssistProgress;
            const desired = -maxReverseMsLocal * frac;

            const assistFactor = Number(window.REVERSE_ASSIST_FACTOR) || 1.8;
            const t = 1 - Math.exp(-assistFactor * dt);
            this.speed = THREE.MathUtils.lerp(this.speed, desired, t);
        } else {
            this._reverseAssistProgress = 0;
            this.speed += accel * dt;
        }
        if (prevSpeed !== 0 && prevSpeed * this.speed < 0 && Math.abs(this.speed) < 0.15) this.speed = 0;
        if (!reverse && this.speed > this.targetTopSpeed) this.speed = this.targetTopSpeed;

        const maxReverseMs = (this.maxReverseKmh || 10) / 3.6;
        if (reverse && this.speed < -maxReverseMs) {
            this.speed = -maxReverseMs;
         }
        if (Math.abs(this.speed) < 0.001) this.speed = 0;

        if (!this.usePhysics) {
            if (!this.crashed && Math.abs(this.speed) > 0.05 && Math.abs(this.steeringAngle) > 0.0005) {
                const yawRate = (this.speed / this.wheelBase) * Math.tan(this.steeringAngle);
                this.rotation += yawRate * dt;
            }
            if (!this.crashed && Math.abs(this.speed) < 5 && Math.abs(this.steeringAngle) > 0.0005) {
                const blend = 1 - (Math.abs(this.speed) / 5);
                heading += this.steeringAngle * 0.5 * THREE.MathUtils.clamp(blend, 0, 1);
            }
            this.position.x += Math.sin(heading) * this.speed * dt;
            this.position.z -= Math.cos(heading) * this.speed * dt;
        }

        this.crashAccum = Math.max(0, this.crashAccum - dt * 0.5);

        if (this.crashed) {

            this.roll += this.rollAngularVel * dt;
            this.rollAngularVel *= Math.exp(-this.rollDamping * dt);

            if (Math.abs(this.rollAngularVel) < 0.1) {
                this.crashed = false;
                this.roll = 0;
            }
        }

        if (this.roadIndex) {
             const halfWheelBase = this.wheelBase * 0.5;
             const cosRot = Math.cos(-this.rotation);
             const sinRot = Math.sin(-this.rotation);
             const frontX = this.position.x + cosRot * halfWheelBase;
             const frontZ = this.position.z + sinRot * halfWheelBase;
             const rearX = this.position.x - cosRot * halfWheelBase;
             const rearZ = this.position.z - sinRot * halfWheelBase;
            const frontSurfaceHeight = this.roadIndex.getRoadHeightAt(frontX, frontZ);
            const rearSurfaceHeight = this.roadIndex.getRoadHeightAt(rearX, rearZ);
             if (frontSurfaceHeight !== null) {
                 const frontDiff = frontSurfaceHeight - this.frontAxleHeight;
                 if (Math.abs(frontDiff) < 0.01) {
                     this.frontAxleHeight = frontSurfaceHeight;
                 } else {
                     this.frontAxleHeight += Math.sign(frontDiff) * Math.min(Math.abs(frontDiff), this.suspensionSpeed * dt);
                 }
             } else {
                 this.frontAxleHeight = 0.0;
             }
             if (rearSurfaceHeight !== null) {
                 const rearDiff = rearSurfaceHeight - this.rearAxleHeight;
                 if (Math.abs(rearDiff) < 0.01) {
                     this.rearAxleHeight = rearSurfaceHeight;
                 } else {
                     this.rearAxleHeight += Math.sign(rearDiff) * Math.min(Math.abs(rearDiff), this.suspensionSpeed * dt);
                 }
             } else {
                 this.rearAxleHeight = 0.0;
             }
             this.groundY = (this.frontAxleHeight + this.rearAxleHeight) * 0.5;

             this.suspensionPitch = Math.atan2(this.frontAxleHeight - this.rearAxleHeight, this.wheelBase);

             if (this.crashPitch === undefined) {
                 this.pitch = this.suspensionPitch;
             }
         }

        const s = Math.sin(this.roll);
        const c = Math.cos(this.roll);
        const bb = this._bbLocal;
        const y1 = bb.minX * s + bb.minY * c;
        const y2 = bb.maxX * s + bb.minY * c;
        const y3 = bb.minX * s + bb.maxY * c;
        const y4 = bb.maxX * s + bb.maxY * c;
        const minRelY = Math.min(y1, y2, y3, y4);
        const epsilon = 0.02;


        const finalY = Math.max(this.position.y, this.groundY - minRelY + epsilon);
        this.model.position.set(this.position.x, finalY, this.position.z);
        this.model.rotation.y = -this.rotation;
        this.model.rotation.z = this.roll;
        this.model.rotation.x = this.pitch;

        const dist = this.speed * dt;
        for (const w of this.wheels) {
            const sign = w.invertSpin ? 1 : -1;
            const delta = sign * (dist / w.radius);
            w.spin += delta;
            w.mesh.rotation.x = w.spin;
            if (w.isFront && w.pivot) w.pivot.rotation.y = this.steeringAngle * w.steerMultiplier;
        }

        if (this.headlights) {
            for (const item of this.headlights) {
                if (item.type === 'normal' && item.light && item.beam) {
                    this._updateBeamSize(item.light);
                }
            }
        }

        const idleLph = this.fuelConsumption.idleLph || 2.0;
        const throttleLphMax = this.fuelConsumption.throttleLphMax || 40.0;
        const speedLphMax = this.fuelConsumption.speedLphMax || 8.0;
        const throttleFactor = Math.abs(this.throttleFiltered);
        const speedFactor = Math.min(1, Math.abs(this.speed) / 30);
        const lph = idleLph + throttleLphMax * throttleFactor + speedLphMax * speedFactor;
        const consumptionPerSec = lph / 3600.0;
        const fuelUsedTime = consumptionPerSec * dt;

        const distanceKm = Math.abs(this.speed) * dt / 1000; // km traveled this frame
        const fuelPerKm = 0.3; // liters per km
        const fuelUsedDistance = distanceKm * fuelPerKm;

        const fuelUsed = fuelUsedTime + fuelUsedDistance;
        const moving = Math.abs(this.speed) > 0.5;
        const fuelMultiplier = moving ? 4.0 : 1.0;
        if (this.engineOn && fuelUsed > 0) {
            this.fuelL = Math.max(0, this.fuelL - fuelUsed * fuelMultiplier);
            if (this.fuelL <= 0) {
                this.engineOn = false;
            }
        }


        const absThrottle = Math.abs(this.throttleFiltered || 0);
        const absBrake = this.brake || 0;
        const isMovingForWear = Math.abs(this.speed) > (this._tyreWearMinSpeedMs || 0.7);
        if (isMovingForWear) {
            const baseWearPerSec = 0.002 * this._tyreWearRate; // gentle wear
            const accelWear = absThrottle * 0.004 * this._tyreWearOnAccel;
            const brakeWear = absBrake * 0.01 * this._tyreWearOnBrake;
            const speedWear = Math.min(0.01, Math.abs(this.speed) * 0.00015);
            const wearScale = (typeof this._tyreWearTimeScale === 'number') ? this._tyreWearTimeScale : 0.25;
            const totalWear = (baseWearPerSec + accelWear + brakeWear + speedWear) * dt * 100 * wearScale;
            if (totalWear > 0) {
                for (let i = 0; i < this.pneuHealth.length; i++) {
                    const multiplier = (i === 0 || i === 2) ? 1.1 : 0.95;
                    this.pneuHealth[i] = Math.max(0, this.pneuHealth[i] - totalWear * multiplier);
                }
            }
        }
    }


    _createCameraMount(truckModel, box, size) {
        // Place camera roughly in the cab. The model is rotated, so use frontSign (computed from wheel positions)
        // to decide which Z direction is forward.
        const sign = (typeof this.frontSign === 'number' && (this.frontSign === 1 || this.frontSign === -1)) ? this.frontSign : -1;

        // Eye height: near top of cab
        const eyeHeight = Math.min(2.1, Math.max(1.2, size.y * 0.82));

        // Eye position along forward axis: move toward the front/cab instead of center/back.
        // Use a larger fraction so it doesn't end up behind when the GLB is rotated.
        const eyeZ = sign * (size.z * 0.30);
        const eyeX = 0; // center

        const mount = new THREE.Group();
        mount.name = "camera_mount";
        mount.position.set(eyeX, eyeHeight, eyeZ);

        // Small offset so camera doesn't clip into geometry
        mount.userData.defaultCameraOffset = new THREE.Vector3(0, 0, -0.08 * sign);

        truckModel.add(mount);
        this.cameraMount = mount;

        // Runtime tweak helpers
        if (typeof window !== 'undefined') {
            window.setFPCameraMount = (x = 0, y = eyeHeight, z = eyeZ) => {
                try {
                    if (!this.cameraMount) return;
                    this.cameraMount.position.set(Number(x) || 0, Number(y) || 0, Number(z) || 0);
                    console.log('FP camera mount position =', this.cameraMount.position);
                } catch {}
            };
            window.setFPCameraOffset = (x = 0, y = 0, z = -0.08 * sign) => {
                try {
                    if (!this.cameraMount) return;
                    this.cameraMount.userData.defaultCameraOffset = new THREE.Vector3(Number(x) || 0, Number(y) || 0, Number(z) || 0);
                    console.log('FP camera offset =', this.cameraMount.userData.defaultCameraOffset);
                } catch {}
            };
        }
    }

    getCameraMount() {
        return this.cameraMount || null;
    }

    _createHeadlights(truckModel, box, size) {
        const frontZ = size.z * 0.05;
        const lightY = size.y * 0.25;
        const spacing = size.x * 0.35;
        const sign = (typeof this.frontSign === 'number' && (this.frontSign === 1 || this.frontSign === -1)) ? this.frontSign : -1;

        const makeSpot = (xSign) => {
            const low = this.headlightSettings?.low;
            const spot = new THREE.SpotLight(0xffffee, low?.intensity ?? 35, low?.distance ?? 120, low?.angle ?? (Math.PI / 5), low?.penumbra ?? 0.25, low?.decay ?? 0.6);
            spot.position.set(xSign * spacing, lightY, sign * frontZ);
            spot.target.position.set(xSign * spacing * 0.3, lightY - 0.8, sign * (frontZ + 30));
            spot.castShadow = true;
            spot.shadow.mapSize.set(2048, 2048);
            spot.shadow.bias = -0.00001;
            spot.shadow.camera.near = 0.1;
            spot.shadow.camera.far = 300; // allow high beams to reach further
            spot.name = xSign < 0 ? 'TruckHeadlightLeft' : 'TruckHeadlightRight';
            truckModel.add(spot);
            truckModel.add(spot.target);
            return spot;
        };

        const leftLight = makeSpot(-1);
        const rightLight = makeSpot(1);

        this.headlights.push({ light: leftLight });
        this.headlights.push({ light: rightLight });

        // Ensure initial state is applied (off by default)
        this.applyHeadlightMode();
    }

    /**
     * Apply current headlight mode to the actual THREE lights.
     */
    applyHeadlightMode() {
        if (!this.headlights?.length) return;

        // Determine mode
        const on = !!this.headlightsOn;
        const high = !!this.highBeamsOn;
        const cfg = high ? this.headlightSettings.high : this.headlightSettings.low;

        for (const item of this.headlights) {
            const light = item.light;
            if (!light) continue;

            if (!on) {
                light.intensity = 0;
                continue;
            }

            light.intensity = cfg.intensity;
            light.distance = cfg.distance;
            light.angle = cfg.angle;
            light.penumbra = cfg.penumbra;
            light.decay = cfg.decay;
        }
    }

    /**
     * Set headlight state and optionally high beams.
     */
    setHeadlightsOn(on, highBeams = this.highBeamsOn) {
        this.headlightsOn = !!on;
        this.highBeamsOn = !!highBeams;
        this.applyHeadlightMode();
    }

    /**
     * Cycle headlights: Off -> Low -> High -> Off
     */
    cycleHeadlights() {
        if (!this.headlightsOn) {
            this.setHeadlightsOn(true, false);
            return;
        }
        if (this.headlightsOn && !this.highBeamsOn) {
            this.setHeadlightsOn(true, true);
            return;
        }
        this.setHeadlightsOn(false, false);
    }

    /** Toggle high beams only if headlights are on */
    toggleHighBeams() {
        if (!this.headlightsOn) return;
        this.highBeamsOn = !this.highBeamsOn;
        this.applyHeadlightMode();
    }
}

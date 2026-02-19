// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\gameplay\MissionManager.js
import * as THREE from 'three';

export default class MissionManager {
    constructor(scene, options = {}) {
        this.scene = scene;
        this.current = null; // active mission
        this.missions = [];  // available missions
        this.markerMeshes = [];
        this.pickupMat = new THREE.MeshBasicMaterial({ color: 0x00ff00, transparent: true, opacity: 0.8, side: THREE.DoubleSide });
        this.dropMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide });

        // Accept pickup/drop location lists (array of [x,y,z] or THREE.Vector3)
        this.pickupLocations = [];
        this.dropLocations = [];
        if (options.pickupLocations && Array.isArray(options.pickupLocations)) this.setPickupLocations(options.pickupLocations);
        if (options.dropLocations && Array.isArray(options.dropLocations)) this.setDropLocations(options.dropLocations);
    }

    _createFloorMarker(pos, mat, size = { w: 4, h: 7, border: 0.25 }) {
        const group = new THREE.Group();
        const w = size.w, h = size.h, b = size.border;
        // Ensure material draws on top
        const baseMat = mat.clone();
        baseMat.depthTest = false;
        baseMat.depthWrite = false;
        baseMat.transparent = true;
        baseMat.opacity = mat.opacity ?? 0.85;
        // Outline lines
        const shapePts = [
            new THREE.Vector3(-w/2, 0, -h/2), new THREE.Vector3(w/2, 0, -h/2),
            new THREE.Vector3(w/2, 0, -h/2), new THREE.Vector3(w/2, 0, h/2),
            new THREE.Vector3(w/2, 0, h/2), new THREE.Vector3(-w/2, 0, h/2),
            new THREE.Vector3(-w/2, 0, h/2), new THREE.Vector3(-w/2, 0, -h/2),
        ];
        const geom = new THREE.BufferGeometry().setFromPoints(shapePts);
        const lineMat = new THREE.LineBasicMaterial({ color: mat.color });
        lineMat.depthTest = false;
        lineMat.depthWrite = false;
        const line = new THREE.LineSegments(geom, lineMat);
        // Border quads near edges
        const mkStrip = (dx, dz, sx, sz) => {
            const g = new THREE.PlaneGeometry(sx, sz);
            const m = baseMat.clone();
            const mesh = new THREE.Mesh(g, m);
            mesh.rotation.x = -Math.PI/2;
            mesh.position.set(dx, 0.03, dz); // a bit above ground
            mesh.renderOrder = 99999;
            group.add(mesh);
        };
        // top, bottom, left, right strips
        mkStrip(0, -h/2 + b/2, w, b);
        mkStrip(0,  h/2 - b/2, w, b);
        mkStrip(-w/2 + b/2, 0, b, h);
        mkStrip( w/2 - b/2, 0, b, h);
        group.add(line);
        group.position.copy(pos);
        group.position.y = 0.04; // above ground and roads
        group.renderOrder = 99999;
        this.scene.add(group);
        this.markerMeshes.push(group);
        return group;
    }

    clearMarkers() {
        for (const m of this.markerMeshes) {
            try { this.scene.remove(m); } catch {}
        }
        this.markerMeshes = [];
        this._pickupMarker = null;
        this._dropMarker = null;
    }

    generateMission({ cargoKg = 2000, level = 1 } = {}) {
        // If pickup/drop location lists exist, pick random entries from them; otherwise fallback to grid.
        const grid = [-288, -216, -144, -72, 0, 72, 144, 216, 288];
        const randGrid = () => grid[Math.floor(Math.random() * grid.length)];

        let pickup;
        let drop;
        // choose pickup
        if (this.pickupLocations && this.pickupLocations.length > 0) {
            const p = this.pickupLocations[Math.floor(Math.random() * this.pickupLocations.length)];
            pickup = p.isVector3 ? p.clone() : new THREE.Vector3(p.x, p.y || 0, p.z);
        } else {
            pickup = new THREE.Vector3(randGrid(), 0, randGrid());
        }

        // choose drop ensuring not equal to pickup
        if (this.dropLocations && this.dropLocations.length > 0) {
            let tries = 0;
            do {
                const d = this.dropLocations[Math.floor(Math.random() * this.dropLocations.length)];
                drop = d.isVector3 ? d.clone() : new THREE.Vector3(d.x, d.y || 0, d.z);
                tries++;
            } while (drop.distanceTo(pickup) < 60 && tries < 50);
            // Fallback: if all drop points too close, allow the last chosen
        } else {
            drop = new THREE.Vector3(randGrid(), 0, randGrid());
            let tries = 0;
            while (drop.distanceTo(pickup) < 60 && tries++ < 20) drop = new THREE.Vector3(randGrid(), 0, randGrid());
        }
        const distance = pickup.distanceTo(drop);
        const cargoScaled = cargoKg + Math.floor(level * 300);
        const reward = { money: 50 + Math.floor(distance / 12) * (8 + level * 2), xp: 20 + Math.floor(cargoScaled / 1000) * 12 };
        return { pickup, drop, cargoKg: cargoScaled, reward, stage: 'pending' };
    }

    regenerateList(level = 1) {
        this.clearMarkers();
        this.current = null;
        this.missions = [];
        for (let i = 0; i < 3; i++) {
            this.missions.push(this.generateMission({ cargoKg: 2000 + i * 250, level }));
        }
    }

    // Allow updating pickup/drop lists at runtime
    setPickupLocations(list = []) {
        this.pickupLocations = list.map(p => (p && p.isVector3) ? p.clone() : new THREE.Vector3(p[0], p[1] || 0, p[2]));
    }

    setDropLocations(list = []) {
        this.dropLocations = list.map(p => (p && p.isVector3) ? p.clone() : new THREE.Vector3(p[0], p[1] || 0, p[2]));
    }

    accept(index) {
        if (this.current) return false; // already active
        const m = this.missions[index];
        if (!m) return false;
        this.current = m;
        this.clearMarkers();
        // Create floor markers (hollow rectangles) at pickup/drop
        this._pickupMarker = this._createFloorMarker(m.pickup, this.pickupMat);
        this._dropMarker = this._createFloorMarker(m.drop, this.dropMat);
        m.stage = 'go_to_pickup';
        return true;
    }

    cancelActive(playerProgress, penaltyFactor = 0.25) {
        if (!this.current) return false;
        const loss = Math.floor((this.current.reward?.money || 0) * penaltyFactor);
        if (playerProgress) playerProgress.money = Math.max(0, playerProgress.money - loss);
        this.clearMarkers();
        this.current = null;
        return loss;
    }

    update(truck, playerProgress, hudCb, onComplete) {
        if (!this.current || !truck || !truck.model) {
            if (!this.current && hudCb) hudCb('Open Missions (button or M) and Accept to start');
            return;
        }
        const pos = truck.model.position;
        const near = (p) => pos.distanceTo(p) < 6;
        if (this.current.stage === 'go_to_pickup') {
            hudCb?.('Drive to pickup');
            if (near(this.current.pickup)) {
                this.current.stage = 'go_to_drop';
                // Remove pickup marker so it disappears after loading cargo
                if (this._pickupMarker) {
                    try { this.scene.remove(this._pickupMarker); } catch {}
                    this._pickupMarker = null;
                }
                // Actually load cargo onto the truck object (if provided)
                if (truck) {
                    truck.cargoMass = this.current.cargoKg || 0;
                    truck.cargoHealth = 100; // full health on pickup
                    // mark which mission cargo belongs to (optional)
                    truck.currentMissionId = `${Date.now()}_${Math.floor(Math.random()*1000)}`;
                    console.log(`📦 Cargo loaded: ${truck.cargoMass} kg (mission)`);
                }
                hudCb?.('Cargo loaded! Now drive to drop-off');
            }
        } else if (this.current.stage === 'go_to_drop') {
            hudCb?.('Deliver cargo to drop-off');
            if (near(this.current.drop)) {
                // Compute reward adjusted by cargo health (if cargo exists)
                let finalReward = Object.assign({}, this.current.reward);
                let multiplier = 1.0;
                if (truck && truck.cargoMass > 0) {
                    multiplier = Math.max(0, Math.min(1, (truck.cargoHealth || 0) / 100));
                } else {
                    // No cargo -> zero reward
                    multiplier = 0;
                }
                finalReward.money = Math.floor((finalReward.money || 0) * multiplier);
                finalReward.xp = Math.floor((finalReward.xp || 0) * multiplier);

                playerProgress?.addReward(finalReward);
                hudCb?.(`Delivered! +$${finalReward.money} +${finalReward.xp} XP (cargo condition ${Math.round(multiplier*100)}%)`);
                // Notify completion for overlay
                onComplete?.(finalReward);

                console.log('🚚 Delivery completed. Base reward:', this.current.reward, 'Adjusted:', finalReward, 'multiplier:', multiplier);
                // Clear cargo from truck
                if (truck) {
                    truck.cargoMass = 0;
                    truck.cargoHealth = 100;
                    delete truck.currentMissionId;
                }
                // Clear markers and regenerate list
                this.clearMarkers();
                this.current = null;
                const level = playerProgress?.level || 1;
                this.regenerateList(level);
            }
        }
    }
}

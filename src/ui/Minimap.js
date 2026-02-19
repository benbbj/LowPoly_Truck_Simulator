// Minimap.js - Top-down 2D minimap showing roads and player position
import * as THREE from 'three';

export default class Minimap {
    constructor(scene, camera, truck, options = {}) {
        this.mainScene = scene;
        this.truck = truck;

        // Minimap settings
        this.size = options.size || 200; // pixels
        // Smaller zoom value = more zoomed in (roads look bigger)
        this.zoom = options.zoom || 0.9; // world units per pixel (higher = more zoomed out)

        // Create HTML canvas for 2D minimap rendering
        this.createMinimapOverlay();

        // Track road objects (as info objects, not meshes)
        this.roadMeshes = [];

        // Render tuning options (can be overridden via options)
        this.opts = {
            roadWidthUnits: options.roadWidthUnits ?? 2,
            roadLengthUnits: options.roadLengthUnits ?? 14,
            widthMultiplier: options.widthMultiplier ?? 2.0,
            aabbInflate: options.aabbInflate ?? 1.35,
            intersectionSizePx: options.intersectionSizePx ?? 34,
            roadFill: options.roadFill ?? '#7a7a7a',
            bg: options.bg ?? '#0a0a0a',
            ground: options.ground ?? '#0a0a0a',
            fillRoadSurface: true,
            useAABB: options.useAABB ?? false,
            // New: center stripe controls
            showCenterStripes: options.showCenterStripes ?? true,
            centerLineDash: options.centerLineDash ?? [10, 12],
            centerLineWidthPx: options.centerLineWidthPx ?? 2,
            centerLineInsetPx: options.centerLineInsetPx ?? 6,
            lineStroke: options.lineStroke ?? '#b0b0b0',
        };

        this.targets = { pickup: null, drop: null };
        this.activeStage = null; // 'pickup' | 'drop'
    }

    createMinimapOverlay() {
        // Create canvas element for minimap
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.size;
        this.canvas.height = this.size;
        this.canvas.style.position = 'fixed';
        this.canvas.style.bottom = '20px';
        this.canvas.style.right = '20px';
        this.canvas.style.width = this.size + 'px';
        this.canvas.style.height = this.size + 'px';
        this.canvas.style.border = '3px solid rgba(0, 255, 0, 0.8)';
        this.canvas.style.borderRadius = '8px';
        this.canvas.style.zIndex = '2147483647';
        this.canvas.style.pointerEvents = 'none';
        this.canvas.style.imageRendering = 'crisp-edges';
        this.canvas.style.backgroundColor = '#0a0a0a';
        document.body.appendChild(this.canvas);

        this.ctx = this.canvas.getContext('2d');

        // Draw initial test pattern to verify visibility
        this.ctx.fillStyle = '#1a1a1a';
        this.ctx.fillRect(0, 0, this.size, this.size);
        this.ctx.fillStyle = '#00ff00';
        this.ctx.font = '12px monospace';
        this.ctx.fillText('MINIMAP', 10, 20);

        console.log('🗺️ Canvas created and added to DOM');
    }

    scanForRoads(roadIndex = null) {
        // Reset existing cached list
        this.roadMeshes = [];

        // 1) Prefer explicit road surfaces from collision manager (exact bounds) - optional
        if (this.opts.useAABB && roadIndex && Array.isArray(roadIndex.roadSurfaces)) {
            for (const road of roadIndex.roadSurfaces) {
                if (!road || !road.box) continue;
                const box = road.box.clone();
                const size = new THREE.Vector3();
                box.getSize(size);
                // Heuristic: skip extremely large boxes (likely the infinite ground plane)
                if (size.x > 400 || size.z > 400) {
                    continue;
                }
                const center = new THREE.Vector3();
                box.getCenter(center);
                // Store as axis-aligned road rectangle
                this.roadMeshes.push({
                    type: 'roadAABB',
                    box,
                    center,
                    size,
                    rotation: 0,
                    position: center,
                    scale: new THREE.Vector3(1,1,1),
                    originalMesh: road.object || null,
                });
            }
        }

        // Helper to check if an object (or its parent chain) already represented
        const isSameRoot = (candidate, existingRoot) => {
            if (!candidate || !existingRoot) return false;
            if (candidate === existingRoot) return true;
            let p = candidate.parent;
            for (let i = 0; i < 3 && p; i++) { // check up to 3 levels up
                if (p === existingRoot) return true;
                p = p.parent;
            }
            return false;
        };

        // 2) Also scan scene for any objects with road-like names (meshes)
        this.mainScene.traverse((obj) => {
            if (!obj.isMesh) return;
            const name = (obj.name || '').toLowerCase();
            const isRoad = name.includes('road') ||
                           name.includes('street') ||
                           name.includes('path') ||
                           name.includes('4way') ||
                           name.includes('intersection');
            if (!isRoad) return;
            // Avoid duplicates (if already covered by roadIndex AABB of same object)
            const exists = this.roadMeshes.some(r => isSameRoot(obj, r.originalMesh));
            if (!exists) {
                this.addRoadToMinimap(obj);
            }
        });
    }

    addRoadToMinimap(roadMesh) {
        if (!roadMesh || !roadMesh.geometry) {
            console.warn('🗺️ Skipping invalid road mesh');
            return;
        }

        // Get world position and rotation
        roadMesh.updateWorldMatrix(true, false);
        const worldPos = new THREE.Vector3();
        const worldRot = new THREE.Euler();
        const worldScale = new THREE.Vector3();
        const quaternion = new THREE.Quaternion();
        roadMesh.matrixWorld.decompose(worldPos, quaternion, worldScale);
        worldRot.setFromQuaternion(quaternion, 'YXZ');

        // Detect road type based on name
        const name = (roadMesh.name || '').toLowerCase();
        let roadType = 'road'; // default: straight road
        if (name.includes('4way') || name.includes('intersection') || name.includes('crossing')) {
            roadType = 'intersection';
        }

        // Store road info for 2D rendering
        const roadInfo = {
            position: worldPos.clone(),
            rotation: worldRot.y,
            scale: worldScale.clone(),
            type: roadType,
            originalMesh: roadMesh
        };

        this.roadMeshes.push(roadInfo);
    }

    setZoom(z) {
        // Smaller values = more zoomed in (bigger roads). Clamp to safe range.
        const min = 0.4; // very zoomed in
        const max = 5.0; // very zoomed out
        this.zoom = Math.min(max, Math.max(min, z));
    }

    setTargets(pickupVec3 = null, dropVec3 = null) {
        this.targets.pickup = pickupVec3 ? pickupVec3.clone() : null;
        this.targets.drop = dropVec3 ? dropVec3.clone() : null;
    }

    setActiveStage(stage) {
        // stage: 'go_to_pickup' | 'go_to_drop' | null
        if (stage === 'go_to_pickup') this.activeStage = 'pickup';
        else if (stage === 'go_to_drop') this.activeStage = 'drop';
        else this.activeStage = null;
    }

    update() {
        if (!this._frameCount) this._frameCount = 0;
        this._frameCount++;

        if (this._frameCount === 1) {
            console.log('🗺️ Minimap update() called for first time');
        }

        if (!this.truck || !this.truck.model) {
            if (this._frameCount % 60 === 0) {
                console.warn('🗺️ Minimap: truck not ready yet, frame', this._frameCount);
            }
            return;
        }

        const truckPos = this.truck.model.position;
        const truckRot = this.truck.model.rotation.y;

        // Clear canvas
        this.ctx.fillStyle = this.opts.bg;
        this.ctx.fillRect(0, 0, this.size, this.size);

        // Draw ground
        this.ctx.fillStyle = this.opts.ground;
        this.ctx.fillRect(0, 0, this.size, this.size);

        this.centerX = this.size / 2;
        this.centerY = this.size / 2;
        const scale = 1 / this.zoom; // pixels per world unit

        // Aggregate lanes by orientation
        const verticalLanes = new Map();
        const horizontalLanes = new Map();
        const rotThresh = 0.4;

        const ensureLane = (map, key, roadInfo) => {
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    // bounds along lane axis in WORLD units
                    min: Infinity,
                    max: -Infinity,
                    // store one representative for width/scale
                    rep: roadInfo
                });
            }
            return map.get(key);
        };

        const getWorldAABB = (roadInfo) => {
            // Prefer explicit AABB (from roadIndex)
            if (roadInfo?.box) return roadInfo.box;

            // Fallback approximate box for mesh-based small road segments
            const posX = roadInfo?.position?.x ?? 0;
            const posZ = roadInfo?.position?.z ?? 0;
            const len = (this.opts.roadLengthUnits ?? 14) * (roadInfo?.scale?.z || 1);
            const wid = (this.opts.roadWidthUnits ?? 2) * (roadInfo?.scale?.x || 1) * (this.opts.widthMultiplier ?? 2.0);
            return new THREE.Box3(
                new THREE.Vector3(posX - wid * 0.5, -1, posZ - len * 0.5),
                new THREE.Vector3(posX + wid * 0.5,  1, posZ + len * 0.5)
            );
        };

        for (const roadInfo of this.roadMeshes) {
            const box = getWorldAABB(roadInfo);
            const posX = (roadInfo.position?.x ?? roadInfo.center?.x ?? 0);
            const posZ = (roadInfo.position?.z ?? roadInfo.center?.z ?? 0);
            const rot = roadInfo.rotation || 0;

            const isVertical = Math.abs(rot) < rotThresh || Math.abs(Math.abs(rot) - Math.PI) < rotThresh;
            const isHorizontal = Math.abs(Math.abs(rot) - Math.PI / 2) < rotThresh;

            if (isVertical) {
                const key = Math.round(posX / 6) * 6;
                const lane = ensureLane(verticalLanes, key, roadInfo);
                // Vertical lane varies along Z
                lane.min = Math.min(lane.min, box.min.z);
                lane.max = Math.max(lane.max, box.max.z);
            } else if (isHorizontal) {
                const key = Math.round(posZ / 6) * 6;
                const lane = ensureLane(horizontalLanes, key, roadInfo);
                // Horizontal lane varies along X
                lane.min = Math.min(lane.min, box.min.x);
                lane.max = Math.max(lane.max, box.max.x);
            }
        }

        // Padding in world units (to cover tiny gaps between segments)
        const lanePadWorld = 4;

        // Draw vertical lanes as finite strips (bounded by min/max Z)
        for (const lane of verticalLanes.values()) {
            if (!isFinite(lane.min) || !isFinite(lane.max)) continue;

            const relX = lane.key - truckPos.x;
            const screenX = this.centerX + (relX * scale);
            if (screenX < -80 || screenX > this.size + 80) continue;

            const z0 = lane.min - lanePadWorld;
            const z1 = lane.max + lanePadWorld;
            const y0 = this.centerY + ((z0 - truckPos.z) * scale);
            const y1 = this.centerY + ((z1 - truckPos.z) * scale);

            const top = Math.min(y0, y1);
            const height = Math.abs(y1 - y0);
            if (top > this.size + 80 || (top + height) < -80) continue;

            const roadWidth = this.opts.roadWidthUnits * (lane.rep?.scale?.x || 1) * this.opts.widthMultiplier;
            const widPx = roadWidth * scale;

            this.ctx.save();
            this.ctx.translate(screenX, 0);
            this.ctx.fillStyle = this.opts.roadFill;
            this.ctx.fillRect(-widPx / 2, top, widPx, height);

            if (this.opts.showCenterStripes) {
                const inset = this.opts.centerLineInsetPx;
                this.ctx.strokeStyle = this.opts.lineStroke;
                this.ctx.lineWidth = this.opts.centerLineWidthPx;
                this.ctx.setLineDash(this.opts.centerLineDash);
                this.ctx.beginPath();
                this.ctx.moveTo(0, top + inset);
                this.ctx.lineTo(0, top + height - inset);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
            }
            this.ctx.restore();
        }

        // Draw horizontal lanes as finite strips (bounded by min/max X)
        for (const lane of horizontalLanes.values()) {
            if (!isFinite(lane.min) || !isFinite(lane.max)) continue;

            const relZ = lane.key - truckPos.z;
            const screenY = this.centerY + (relZ * scale);
            if (screenY < -80 || screenY > this.size + 80) continue;

            const x0 = lane.min - lanePadWorld;
            const x1 = lane.max + lanePadWorld;
            const xLeft = this.centerX + ((x0 - truckPos.x) * scale);
            const xRight = this.centerX + ((x1 - truckPos.x) * scale);

            const left = Math.min(xLeft, xRight);
            const width = Math.abs(xRight - xLeft);
            if (left > this.size + 80 || (left + width) < -80) continue;

            const roadWidth = this.opts.roadWidthUnits * (lane.rep?.scale?.x || 1) * this.opts.widthMultiplier;
            const widPx = roadWidth * scale;

            this.ctx.save();
            this.ctx.translate(0, screenY);
            this.ctx.fillStyle = this.opts.roadFill;
            this.ctx.fillRect(left, -widPx / 2, width, widPx);

            if (this.opts.showCenterStripes) {
                const inset = this.opts.centerLineInsetPx;
                this.ctx.strokeStyle = this.opts.lineStroke;
                this.ctx.lineWidth = this.opts.centerLineWidthPx;
                this.ctx.setLineDash(this.opts.centerLineDash);
                this.ctx.beginPath();
                this.ctx.moveTo(left + inset, 0);
                this.ctx.lineTo(left + width - inset, 0);
                this.ctx.stroke();
                this.ctx.setLineDash([]);
            }
            this.ctx.restore();
        }

        // Skip per-road rectangles and intersections to avoid frames

        // Draw player arrow (always centered)
        this.ctx.save();
        this.ctx.translate(this.centerX, this.centerY);
        this.ctx.rotate(-truckRot); // Rotate to face truck direction

        // Draw arrow pointing up (forward)
        this.ctx.fillStyle = '#00ff00';
        this.ctx.strokeStyle = '#00ff00';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.moveTo(0, -10);      // tip
        this.ctx.lineTo(-6, 6);       // bottom left
        this.ctx.lineTo(0, 2);        // center notch
        this.ctx.lineTo(6, 6);        // bottom right
        this.ctx.closePath();
        this.ctx.fill();
        this.ctx.stroke();

        this.ctx.restore();

        // Draw compass rose (cardinal directions)
        this.drawCompass(truckRot);

        // Draw info overlay
        this.ctx.fillStyle = '#00ff00';
        this.ctx.font = '10px monospace';
        this.ctx.fillText(`F:${this._frameCount}`, 5, 15);
        this.ctx.fillText(`R:${this.roadMeshes.length}`, 5, 30);
        this.ctx.fillText(`X:${truckPos.x.toFixed(0)}`, 5, 45);
        this.ctx.fillText(`Z:${truckPos.z.toFixed(0)}`, 5, 60);

        // After drawing roads and player, draw mission target if present (only active)
        const activeTarget = this.activeStage === 'pickup' ? this.targets.pickup : (this.activeStage === 'drop' ? this.targets.drop : null);
        if (activeTarget) {
            const scale = 1 / this.zoom; // pixels per world unit
            const sx = this.centerX + (activeTarget.x - truckPos.x) * scale;
            const sy = this.centerY + (activeTarget.z - truckPos.z) * scale;
            const color = this.activeStage === 'pickup' ? '#00ff00' : '#00ffff';
            this.ctx.fillStyle = color;
            const s = 6;
            this.ctx.fillRect(Math.round(sx - s/2), Math.round(sy - s/2), s, s);
        }

        // Compute and draw a simple Manhattan route along nearest lanes
        const target = activeTarget;
        if (target) {
            // Build arrays of lane coordinates (world units)
            const vKeys = Array.from(verticalLanes.keys());
            const hKeys = Array.from(horizontalLanes.keys());
            const nearest = (val, arr) => {
                if (arr.length === 0) return val;
                let best = arr[0], bd = Math.abs(arr[0] - val);
                for (let i = 1; i < arr.length; i++) {
                    const d = Math.abs(arr[i] - val);
                    if (d < bd) { bd = d; best = arr[i]; }
                }
                return best;
            };
            const tX = target.x, tZ = target.z;
            const pX = truckPos.x, pZ = truckPos.z;
            // Snap to nearest lanes
            const startLaneX = nearest(pX, vKeys);
            const startLaneZ = nearest(pZ, hKeys);
            const endLaneX = nearest(tX, vKeys);
            const endLaneZ = nearest(tZ, hKeys);
            // Route waypoints: move from player to its nearest vertical lane, along that lane to endLaneZ, then across to endLaneX, then to target
            const pts = [];
            const pushScreen = (wx, wz) => {
                const scale = 1 / this.zoom; // pixels per world unit
                const sx = this.centerX + (wx - truckPos.x) * scale;
                const sy = this.centerY + (wz - truckPos.z) * scale;
                pts.push({ x: sx, y: sy });
            };
            // 1) player to startLaneX (horizontal move)
            pushScreen(pX, pZ);
            pushScreen(startLaneX, pZ);
            // 2) along vertical lane to endLaneZ
            pushScreen(startLaneX, endLaneZ);
            // 3) across to endLaneX
            pushScreen(endLaneX, endLaneZ);
            // 4) to target
            pushScreen(tX, tZ);
            // Draw path
            this.ctx.strokeStyle = '#00ff88';
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
                const p = pts[i];
                if (i === 0) this.ctx.moveTo(p.x, p.y); else this.ctx.lineTo(p.x, p.y);
            }
            this.ctx.stroke();
            // Outer glow
            this.ctx.strokeStyle = 'rgba(0,255,136,0.25)';
            this.ctx.lineWidth = 7;
            this.ctx.beginPath();
            for (let i = 0; i < pts.length; i++) {
                const p = pts[i];
                if (i === 0) this.ctx.moveTo(p.x, p.y); else this.ctx.lineTo(p.x, p.y);
            }
            this.ctx.stroke();
        }
    }

    drawCompass(truckRotation) {
        // Compass position (top-right corner with some margin)
        const compassX = this.size - 35;
        const compassY = 35;
        const compassRadius = 25;

        this.ctx.save();
        this.ctx.translate(compassX, compassY);

        // Draw compass background circle
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        this.ctx.beginPath();
        this.ctx.arc(0, 0, compassRadius, 0, Math.PI * 2);
        this.ctx.fill();

        // Draw compass border
        this.ctx.strokeStyle = 'rgba(0, 255, 0, 0.6)';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(0, 0, compassRadius, 0, Math.PI * 2);
        this.ctx.stroke();

        // Cardinal directions in world space:
        // +Z = North (up when rot = 0)
        // -Z = South (down when rot = 0)
        // +X = East (right when rot = 0)
        // -X = West (left when rot = 0)

        const directions = [
            { label: 'S', angle: 0 },           // -Z axis points down on minimap (South)
            { label: 'V', angle: Math.PI / 2 }, // +X axis points right on minimap (East = Východ)
            { label: 'J', angle: Math.PI },     // +Z axis points up on minimap (North = Juh)
            { label: 'Z', angle: -Math.PI / 2 } // -X axis points left on minimap (West = Západ)
        ];

        // Rotate directions opposite to truck rotation (so they stay world-fixed)
        // When truck rotates, compass labels stay in place relative to world
        this.ctx.rotate(truckRotation);

        directions.forEach(dir => {
            this.ctx.save();
            this.ctx.rotate(dir.angle);

            // Draw direction label
            const labelDistance = compassRadius - 10;
            this.ctx.fillStyle = dir.label === 'S' ? '#ff0000' : '#ffffff'; // North in red
            this.ctx.font = 'bold 12px monospace';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(dir.label, 0, -labelDistance);

            // Draw tick mark
            this.ctx.strokeStyle = dir.label === 'S' ? '#ff0000' : 'rgba(255, 255, 255, 0.5)';
            this.ctx.lineWidth = dir.label === 'S' ? 3 : 1.5;
            this.ctx.beginPath();
            this.ctx.moveTo(0, -(compassRadius - 3));
            this.ctx.lineTo(0, -(compassRadius - 8));
            this.ctx.stroke();

            this.ctx.restore();
        });

        this.ctx.restore();
    }

    dispose() {
        if (this.canvas && this.canvas.parentElement) {
            this.canvas.parentElement.removeChild(this.canvas);
        }
        this.roadMeshes = [];
    }
}

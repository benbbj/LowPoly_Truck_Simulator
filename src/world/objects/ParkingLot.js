import * as THREE from "three";
import ModelLoader from "../ModelLoader.js";

/**
 * ParkingLot - encapsulates one parking lot area with its ground mesh and cars.
 * Lamps are now defined in MapConfig and created by World, not ParkingLot.
 * World/MapConfig only needs to place a single logical parking lot; this class
 * handles spawning the child assets with consistent scale/positions.
 */
export default class ParkingLot {
    static isParkingLotConfig(cfg) {
        return !!cfg?.isParkingLot || (typeof cfg?.model === 'string' && cfg.model.toLowerCase().includes('parking_lot.glb'));
    }

    constructor(scene, roadIndex, options = {}) {
        this.scene = scene;
        this.roadIndex = roadIndex;
        this.physics = options.physics || null; // physics engine from World
        this.modelLoader = new ModelLoader(scene, roadIndex, options.showColliders ?? false);

        // Logical placement
        this.position = new THREE.Vector3().fromArray(options.position || [0, 0, 0]);
        this.rotationY = options.rotationY ?? 0;
        this.scale = 11.5; // keep your original parking lot scale

        this.group = new THREE.Group();
        this.group.position.copy(this.position);
        this.group.rotation.y = this.rotationY;
        this.group.scale.setScalar(this.scale);
        this.scene.add(this.group);

        this.objects = [];
    }

    async load() {
        // Base ground & markings (keep base scale = 1 so lot scale controls ground size)
        await this._addChild({
            model: "Parking_Lot_RestOfThings.glb",
            position: [0, 0, 0],
            rotationY: 0,
            noCollision: true,
            childScale: 0,
            type: 'ground'
        });

    }

    async _addChild(def) {
        const cfg = {
            model: def.model,
            position: def.position || [0, 0, 0],
            rotation: def.rotationY || 0,
            scale: 1,
            noCollision: def.noCollision,
            colliderScale: def.colliderScale,
            type: def.type || null
        };

        const obj = await this.modelLoader.load(cfg.model, {
            position: cfg.position,
            rotation: cfg.rotation,
            scale: cfg.scale,
            noCollision: cfg.noCollision,
            colliderScale: cfg.colliderScale
        });
        if (!obj) return;

        this.group.add(obj);

        obj.position.fromArray(def.position || [0, 0, 0]);
        obj.rotation.y = def.rotationY || 0;

        this.group.updateMatrixWorld(true);
        obj.updateMatrixWorld(true);

        // --- ADD COLLISION SURFACE FOR GROUND ---
        if (cfg.type === 'ground' && this.roadIndex) {
            // Compute bounding box of the object (for XZ inclusion only)
            const bbox = new THREE.Box3().setFromObject(obj);

            // Height sampler: raycast down onto the parking-lot mesh to get local surface height.
            // This avoids tall child meshes (trees, curbs, etc.) affecting the "road height".
            const raycaster = new THREE.Raycaster();
            const down = new THREE.Vector3(0, -1, 0);
            const origin = new THREE.Vector3();

            // Cache all meshes under this object once for performance
            const meshes = [];
            obj.traverse((n) => { if (n && n.isMesh) meshes.push(n); });

            const heightFn = (x, z) => {
                // Cast from above the lot downwards
                origin.set(x, bbox.max.y + 50, z);
                raycaster.set(origin, down);
                // Keep raycasting predictable
                raycaster.near = 0;
                raycaster.far = 200;

                const hits = raycaster.intersectObjects(meshes, true);
                if (!hits || hits.length === 0) return null;

                // Pick the highest hit that is still close to ground (ignore trees/poles)
                // Assumption: drivable surface is within ~2m from bbox.min.y
                const baseY = bbox.min.y;
                let best = null;
                for (const h of hits) {
                    const y = h.point?.y;
                    if (typeof y !== 'number') continue;
                    if (y > baseY + 2.0) continue;
                    if (best === null || y > best) best = y;
                }
                return best;
            };

            // Add to road index (height queries + minimap AABBs)
            this.roadIndex.addRoadSurface(obj, bbox, { heightFn, thickness: 0.02 });
             console.log('ParkingLot: added collision surface for', def.model);
         }

        this.objects.push({ def, obj });
        return obj;
    }

}

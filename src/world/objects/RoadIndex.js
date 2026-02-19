// RoadIndex.js - minimal road surface index for height queries and minimap AABBs

import * as THREE from 'three';

export default class RoadIndex {
    constructor() {
        /** @type {{box: THREE.Box3, object: THREE.Object3D, height: number, heightFn?: ((x:number,z:number)=>number|null)}[]} */
        this.roadSurfaces = [];
    }

    /**
     * Register a driveable surface.
     * IMPORTANT: We do NOT use box.max.y as height because some GLBs (e.g. parking lots)
     * can have tall child meshes (lamps, poles, etc.) that make the bbox huge and would
     * incorrectly lift the truck.
     */
    addRoadSurface(object, boundingBox = null, opts = {}) {
        const box = boundingBox || new THREE.Box3().setFromObject(object);

        // Prefer a stable surface height anchored to the object's base Y.
        // Most road meshes sit on ground plane at y=0, and parking lot markings too.
        const baseY = (opts.baseY ?? (object?.position?.y ?? 0));
        const thickness = (opts.thickness ?? 0.05);

        const heightFn = (typeof opts.heightFn === 'function') ? opts.heightFn : null;

        this.roadSurfaces.push({
            box,
            object,
            height: baseY + thickness,
            heightFn: heightFn || undefined
        });
    }

    getRoadHeightAt(x, z) {
        let maxHeight = null;
        for (const road of this.roadSurfaces) {
            const b = road.box;
            if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) {
                const h = road.heightFn ? road.heightFn(x, z) : road.height;
                if (h === null || h === undefined) continue;
                if (maxHeight === null || h > maxHeight) maxHeight = h;
            }
        }
        return maxHeight;
    }

    clear() {
        this.roadSurfaces = [];
    }
}

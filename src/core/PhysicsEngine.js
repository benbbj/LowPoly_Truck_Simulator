// filepath: c:\Users\Blaha Benjamin\WebstormProjects\EU2\src\core\PhysicsEngine.js

import * as THREE from "three";
import * as CANNON from "cannon-es";

/**
 * PhysicsEngine - Handles realistic physics for vehicles and objects
 * Features:
 *  - Dynamic rigid body with collision response
 *  - Gravity & ground support
 *  - Realistic crash reactions
 *  - Bounce/slide on collisions
 */
export default class PhysicsEngine {
    constructor(config = {}) {
        // Gravity
        this.gravityY = config.gravityY ?? -9.81;

        // Truck collider scales
        this.truckColliderScale = {
            x: typeof config.truckColliderScaleX === 'number' ? config.truckColliderScaleX : 1.2,
            y: typeof config.truckColliderScaleY === 'number' ? config.truckColliderScaleY : 1.0,
            z: typeof config.truckColliderScaleZ === 'number' ? config.truckColliderScaleZ : 1.0
        };

        this.useCannon = config.useCannon ?? true;

        this.scene = config.scene;

        // Debug: whether to create visual meshes for physics colliders
        this.debugHelpersEnabled = config.debugHelpersEnabled ?? false;

        // Collision tuning
        this.collisionTuning = {
            enabled: true,
            speedRetain: 0.45,
            pushBackMul: 0.06,
            pushBackCap: 0.9,
            aabbPushBackCap: 0.55,
            minCollisionSpeedKmh: 2
        };

        // Collider defaults
        this.defaults = {
            colliderScaleX: config.colliderScaleX ?? config.colliderScale ?? 0.1,
            colliderScaleZ: config.colliderScaleZ ?? config.colliderScale ?? 0.1,
            colliderHeightScale: config.colliderHeightScale ?? 0.9
        };

        // Collision groups
        this.COLLISION_GROUPS = {
            TRUCK: 1 << 0,
            LAMP: 1 << 1,
            CAR: 1 << 2,
            STATIC: 1 << 3
        };

        this.kinematicProxy = {
            enabled: true,
            mass: config.proxyMass ?? 1e9,
            depenetration: config.proxyDepenetration ?? 0.08,
            maxIters: config.proxyMaxIters ?? 6,
            minImpactSpeedKmh: config.proxyMinImpactSpeedKmh ?? 6
        };

        if (this.useCannon) {
            this._initCannonWorld();
        }

        // Physics-only static colliders (AABBs)
        this.staticColliderBoxes = [];
    }

    // =======================
    // World Initialization
    // =======================
    _initCannonWorld() {
        this.world = new CANNON.World({
            gravity: new CANNON.Vec3(0, this.gravityY, 0)
        });
        this.world.broadphase = new CANNON.SAPBroadphase(this.world);
        this.world.allowSleep = false;
        this.world.solver.iterations = 15;
        this.world.defaultContactMaterial.contactEquationStiffness = 1e8;
        this.world.defaultContactMaterial.contactEquationRelaxation = 3;

        this.bodyMap = new WeakMap();
        this.staticBodies = [];
        this.dynamicObjects = [];

        this.staticHelpers = [];

        // Ground plane
        const groundShape = new CANNON.Plane();
        const groundBody = new CANNON.Body({ mass: 0, shape: groundShape });
        groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
        this.world.addBody(groundBody);


        if (typeof window !== 'undefined') {
            window._physics_engine = this;
            window.physicsGetBodyFor = vehicle => this.bodyMap.get(vehicle);
            window.physicsListStaticBodies = () => this.staticBodies.map(b => ({ x: b.position.x, y: b.position.y, z: b.position.z }));
        }
    }

    // =======================
    // Dynamic Object Handling
    // =======================
    addDynamicObject(model, config = {}) {
        if (!this.world || !model) return null;

        const {
            mass = 50,
            restitution = 0.3,
            friction = 0.6,
            type = 'generic',
            colliderScale,
            colliderScaleX,
            colliderScaleZ,
            colliderHeightScale
        } = config;

        const finalScaleX = typeof colliderScaleX === 'number' ? colliderScaleX : (typeof colliderScale === 'number' ? colliderScale : this.defaults.colliderScaleX);
        const finalScaleZ = typeof colliderScaleZ === 'number' ? colliderScaleZ : (typeof colliderScale === 'number' ? colliderScale : this.defaults.colliderScaleZ);
        const finalHeightScale = typeof colliderHeightScale === 'number' ? colliderHeightScale : this.defaults.colliderHeightScale;

        // Compute bounding box
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);

        const adjustedSize = new THREE.Vector3(
            size.x * finalScaleX,
            size.y * finalHeightScale,
            size.z * finalScaleZ
        );


        const halfExtents = new CANNON.Vec3(adjustedSize.x * 0.5, adjustedSize.y * 0.5, adjustedSize.z * 0.5);
        const shape = new CANNON.Box(halfExtents);

        // Collision groups/masks
        let collisionGroup = this.COLLISION_GROUPS.TRUCK;
        let collisionMask = -1;

        if (type === 'lamp') {
            collisionGroup = this.COLLISION_GROUPS.LAMP;
            collisionMask = this.COLLISION_GROUPS.TRUCK;
        } else if (type.toLowerCase().includes('car')) {
            collisionGroup = this.COLLISION_GROUPS.CAR;
            collisionMask = this.COLLISION_GROUPS.TRUCK | this.COLLISION_GROUPS.STATIC;
        }

        const body = new CANNON.Body({
            mass,
            shape,
            material: new CANNON.Material({ friction, restitution }),
            linearDamping: 0.3,
            angularDamping: 0.5,
            collisionFilterGroup: collisionGroup,
            collisionFilterMask: collisionMask
        });

        // Position body
        const baseY = model.position.y || 0;
        const centerOffset = adjustedSize.y * 0.5;
        body.position.set(model.position.x, baseY + centerOffset, model.position.z);
        body.quaternion.copy(model.quaternion);
        body.allowSleep = false;
        this.world.addBody(body);

        // Visual collision helper
        // Visual collision helper (optional)
        let helper = null;
        if (this.debugHelpersEnabled) {
            helper = new THREE.Mesh(
                new THREE.BoxGeometry(adjustedSize.x, adjustedSize.y, adjustedSize.z),
                new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true, transparent: true, opacity: 0.6 })
            );
            helper.position.copy(body.position);
            if (model.parent) model.parent.add(helper);
        }

        const dynamicObj = { object: model, body, type, mass, adjustedHeight: adjustedSize.y, centerOffset, collisionHelper: helper };
        this.dynamicObjects.push(dynamicObj);
        this.bodyMap.set(model, body);

        return dynamicObj;
    }

    updateDynamicObjects() {
        if (!this.dynamicObjects) return;
        for (const obj of this.dynamicObjects) {
            obj.object.position.set(obj.body.position.x, obj.body.position.y - obj.centerOffset, obj.body.position.z);
            obj.object.quaternion.copy(obj.body.quaternion);
            if (obj.collisionHelper) {
                obj.collisionHelper.position.copy(obj.body.position);
                obj.collisionHelper.quaternion.copy(obj.body.quaternion);
            }
        }
    }

    // =======================
    // Physics-only static colliders
    // =======================
    /**
     * Build static cannon bodies from precomputed THREE.Box3 list.
     * This avoids using CollisionManager for solid collisions.
     * @param {THREE.Box3[]} boxes
     */
    buildStaticFromBoxes(boxes = []) {
        if (!this.world) return;

        // clear previous statics
        try { for (const b of this.staticBodies || []) this.world.removeBody(b); } catch {}
        this.staticBodies = [];
        this.staticColliderBoxes = Array.isArray(boxes) ? boxes.slice() : [];

        // Remove old helpers
        if (this.staticHelpers && this.staticHelpers.length && this.scene) {
            for (const h of this.staticHelpers) {
                try { this.scene.remove(h); } catch {}
            }
        }
        this.staticHelpers = [];

        let added = 0;
        for (const b of this.staticColliderBoxes) {
            if (!b) continue;
            const sx = (b.max.x - b.min.x) * 0.5;
            const sy = (b.max.y - b.min.y) * 0.5;
            const sz = (b.max.z - b.min.z) * 0.5;
            if (!(sx > 0 && sy > 0 && sz > 0)) continue;

            const shape = new CANNON.Box(new CANNON.Vec3(sx, sy, sz));
            const body = new CANNON.Body({
                mass: 0,
                shape,
                collisionFilterGroup: this.COLLISION_GROUPS.STATIC,
                collisionFilterMask: this.COLLISION_GROUPS.TRUCK | this.COLLISION_GROUPS.CAR
            });
            body.position.set((b.min.x + b.max.x) * 0.5, (b.min.y + b.max.y) * 0.5, (b.min.z + b.max.z) * 0.5);
            this.world.addBody(body);
            this.staticBodies.push(body);

            if (this.debugHelpersEnabled) {
                const helper = new THREE.Mesh(
                    new THREE.BoxGeometry(sx * 2, sy * 2, sz * 2),
                    new THREE.MeshBasicMaterial({ color: 0xff0000, wireframe: true, transparent: true, opacity: 0.3 })
                );
                helper.position.copy(body.position);
                if (this.scene) this.scene.add(helper);
                this.staticHelpers.push(helper);
            }
            added++;
        }

        this._staticsBuilt = true;
    }

    // =======================
    // Static Bodies
    // =======================
    // buildStaticFromCollision() removed: collisions are physics-only now via buildStaticFromBoxes()

    // =======================
    // Vehicle Attachment & Step
    // =======================
    attachVehicleBody(vehicle) {
        if (!this.world || this.bodyMap.get(vehicle)) return;

        // Truck dimensions in Truck.js are: halfWidth = X, halfLength = Z
        // Build the Cannon box accordingly (Cannon box halfExtents: x=width, z=length)
        const baseHalf = new CANNON.Vec3(vehicle.halfWidth || 1.2, vehicle.halfHeight || 1.5, vehicle.halfLength || 3.0);
        const half = new CANNON.Vec3(
            baseHalf.x * this.truckColliderScale.x,
            baseHalf.y * this.truckColliderScale.y,
            baseHalf.z * this.truckColliderScale.z
        );

        const body = new CANNON.Body({
            mass: 0,
            shape: new CANNON.Box(half),
            type: CANNON.Body.KINEMATIC,
            linearDamping: 0.05,
            angularDamping: 0.2,
            material: new CANNON.Material({ friction: 0.8, restitution: 0.05 }),
            collisionFilterGroup: this.COLLISION_GROUPS.TRUCK,
            collisionFilterMask: this.COLLISION_GROUPS.STATIC | this.COLLISION_GROUPS.CAR | this.COLLISION_GROUPS.LAMP
        });

        body.linearFactor.set(1, 0, 1);
        body.angularFactor.set(0, 1, 0);
        const p = vehicle.position || vehicle.model?.position || new THREE.Vector3();
        body.position.set(p.x, (p.y || 0) + 1.5, p.z);

        body.quaternion.setFromEuler(0, -(vehicle.rotation || 0), 0);

        this.world.addBody(body);
        this.bodyMap.set(vehicle, body);


        const proxy = new CANNON.Body({
            mass: this.kinematicProxy.mass,
            shape: new CANNON.Box(half),
            type: CANNON.Body.DYNAMIC,
            linearDamping: 0.99,
            angularDamping: 0.99,
            material: new CANNON.Material({ friction: 0.0, restitution: 0.0 }),
            collisionFilterGroup: this.COLLISION_GROUPS.TRUCK,
            collisionFilterMask: this.COLLISION_GROUPS.STATIC
        });
        proxy.collisionResponse = true;
        proxy.allowSleep = false;

        proxy.linearFactor.set(1, 0, 1);
        proxy.angularFactor.set(0, 0, 0);
        proxy.position.copy(body.position);
        proxy.quaternion.copy(body.quaternion);
        proxy.velocity.set(0, 0, 0);
        proxy.angularVelocity.set(0, 0, 0);
        this.world.addBody(proxy);
        this.truckProxyBody = proxy;

        // Visual helpers (optional)
        if (this.debugHelpersEnabled) {
            const helper = new THREE.Mesh(
                new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2),
                new THREE.MeshBasicMaterial({ color: 0x0000ff, wireframe: true, transparent: true, opacity: 0.3 })
            );
            helper.position.copy(body.position);
            helper.quaternion.copy(body.quaternion);
            if (this.scene) this.scene.add(helper);
            this.truckHelper = helper;

            const proxyHelper = new THREE.Mesh(
                new THREE.BoxGeometry(half.x * 2, half.y * 2, half.z * 2),
                new THREE.MeshBasicMaterial({ color: 0xff00ff, wireframe: true, transparent: true, opacity: 0.35 })
            );
            proxyHelper.position.copy(proxy.position);
            proxyHelper.quaternion.copy(proxy.quaternion);
            if (this.scene) this.scene.add(proxyHelper);
            this.truckProxyHelper = proxyHelper;
        } else {
            this.truckHelper = null;
            this.truckProxyHelper = null;
        }

    }

    step(vehicle, dt, _unusedCollisionData = null) {
        if (!this.world || !this._staticsBuilt) return { collided: false, impactSpeed: 0 };
        if (!this._bodyAttached) { this.attachVehicleBody(vehicle); this._bodyAttached = true; }

        const body = this.bodyMap.get(vehicle);
        if (!body) return { collided: false, impactSpeed: 0 };

        // Sync kinematic truck
        body.quaternion.setFromEuler(0, -(vehicle.rotation || 0), 0);
        body.position.set(vehicle.position.x, (vehicle.position.y || 0) + 1.5, vehicle.position.z);

        if (this.truckHelper) {
            this.truckHelper.position.copy(body.position);
            this.truckHelper.quaternion.copy(body.quaternion);
        }

        // Sync proxy (used for contact generation)
        if (this.truckProxyBody) {
            this.truckProxyBody.position.copy(body.position);
            this.truckProxyBody.quaternion.copy(body.quaternion);
            this.truckProxyBody.velocity.set(0, 0, 0);
            this.truckProxyBody.angularVelocity.set(0, 0, 0);
            this.truckProxyBody.force.set(0, 0, 0);
            this.truckProxyBody.torque.set(0, 0, 0);
        }
        if (this.truckProxyHelper && this.truckProxyBody) {
            this.truckProxyHelper.position.copy(this.truckProxyBody.position);
            this.truckProxyHelper.quaternion.copy(this.truckProxyBody.quaternion);
        }

        // Step physics
        this.world.step(dt, 10, 3);
        this.updateDynamicObjects();

        let collided = false;
        let impactSpeed = 0;

        const speedMs = Math.abs(vehicle.speed);
        const speedKmh = speedMs * 3.6;
        const minKmh = this.collisionTuning?.minCollisionSpeedKmh ?? 2;

        // --- Static collisions (SAT: truck OBB vs static AABB in XZ) ---
        if (this.collisionTuning?.enabled && this.staticBodies?.length) {
            // Build truck OBB in XZ
            const hx = (vehicle.halfWidth || 1.2) * this.truckColliderScale.x;
            const hz = (vehicle.halfLength || 3.0) * this.truckColliderScale.z;
            const yaw = (vehicle.rotation || 0);
            const ax = { x: Math.cos(yaw), z: Math.sin(yaw) };
            const az = { x: -Math.sin(yaw), z: Math.cos(yaw) };

            const truckOBB = {
                c: { x: vehicle.position.x, z: vehicle.position.z },
                hx,
                hz,
                ax,
                az
            };

            // Filter near statics
            const maxHalf = 80;
            const maxDist = 80;

            let bestMTV = null;
            let bestBody = null;

            for (const sb of this.staticBodies) {
                const shape = sb.shapes?.[0];
                const he = shape?.halfExtents;
                if (!he) continue;
                if (he.x > maxHalf || he.y > maxHalf || he.z > maxHalf) continue;

                const dx = sb.position.x - truckOBB.c.x;
                const dz = sb.position.z - truckOBB.c.z;
                if ((dx * dx + dz * dz) > (maxDist * maxDist)) continue;

                // Static AABB in XZ (since static bodies have no rotation)
                const staticOBB = {
                    c: { x: sb.position.x, z: sb.position.z },
                    hx: he.x,
                    hz: he.z,
                    ax: { x: 1, z: 0 },
                    az: { x: 0, z: 1 }
                };

                const mtv = this._obbMTV2D(truckOBB, staticOBB, 0.0);
                if (!mtv) continue;

                // choose closest/least penetration
                if (!bestMTV || mtv.depth < bestMTV.depth) {
                    bestMTV = mtv;
                    bestBody = sb;
                }
            }

            const hasOverlap = !!bestMTV;
            this.lastStaticContactCount = 0; // contacts are unreliable for kinematic; SAT is source of truth
            this.lastStaticOverlapReason = hasOverlap ? 'sat' : 'none';
            this.lastStaticOverlapBody = hasOverlap ? bestBody : null;

            if (hasOverlap) {
                // Push the truck out along MTV with a small cap, then clamp speed a bit.
                const pushLen = Math.hypot(bestMTV.x, bestMTV.z) || 0;
                if (pushLen > 1e-8) {
                    const nx = bestMTV.x / pushLen;
                    const nz = bestMTV.z / pushLen;

                    // Only move a little each frame so it "pushes back" instead of teleporting
                    const maxPush = 0.12;
                    const push = Math.min(maxPush, pushLen + 0.005);

                    vehicle.position.x += nx * push;
                    vehicle.position.z += nz * push;

                    // Keep cannon bodies in sync
                    body.position.set(vehicle.position.x, (vehicle.position.y || 0) + 1.5, vehicle.position.z);
                    if (this.truckProxyBody) this.truckProxyBody.position.copy(body.position);
                }

                // scraping slowdown
                vehicle.speed *= 0.99;

                // Only mark as "damaging" collision if moving above threshold
                if (speedKmh > (this.kinematicProxy?.minImpactSpeedKmh ?? 6)) {
                    collided = true;
                    impactSpeed = speedMs;
                    vehicle.speed *= this.collisionTuning.speedRetain;
                }
            }
        }

        // --- Dynamic collisions (unchanged) ---
        let dynamicCollided = false;
        if (this.collisionTuning?.enabled && speedKmh > minKmh) {
            const dynamicBodies = (this.dynamicObjects || []).map(obj => obj.body).filter(Boolean);
            if (dynamicBodies.length > 0) {
                const result = [];
                this.world.narrowphase.getContacts([body], dynamicBodies, this.world, result, [], [], []);
                if (result.length > 0) {
                    dynamicCollided = true;
                    impactSpeed = Math.max(impactSpeed, speedMs);
                    const contact = result[0];
                    const normal = contact.ni;
                    const pushDir = new THREE.Vector3(-normal.x, 0, -normal.z);
                    if (pushDir.lengthSq() > 1e-8) pushDir.normalize();
                    const pushBack = Math.min(this.collisionTuning.aabbPushBackCap, speedMs * this.collisionTuning.pushBackMul);
                    vehicle.position.x += pushDir.x * pushBack;
                    vehicle.position.z += pushDir.z * pushBack;
                }
            }
        }

        collided = collided || dynamicCollided;
        if (dynamicCollided) vehicle.speed *= this.collisionTuning.speedRetain;

        return { collided, impactSpeed };
    }

    _projectOBB2D(obb, axis) {
        // axis must be normalized
        const c = obb.c.x * axis.x + obb.c.z * axis.z;
        const r = obb.hx * Math.abs(axis.x * obb.ax.x + axis.z * obb.ax.z) +
                  obb.hz * Math.abs(axis.x * obb.az.x + axis.z * obb.az.z);
        return { min: c - r, max: c + r };
    }

    _obbMTV2D(a, b, slop = 0) {
        const axes = [a.ax, a.az, b.ax, b.az];

        let bestAxis = null;
        let bestOverlap = Infinity;

        for (const axis of axes) {
            const len = Math.hypot(axis.x, axis.z) || 1;
            const n = { x: axis.x / len, z: axis.z / len };
            const pa = this._projectOBB2D(a, n);
            const pb = this._projectOBB2D(b, n);

            const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
            if (overlap <= 0) return null;

            if (overlap < bestOverlap) {
                bestOverlap = overlap;
                bestAxis = n;
            }
        }

        if (bestOverlap <= slop) return null;

        // Determine direction: if B's center is on the + side of the separating axis, push A toward -axis (and vice versa)
        const relBx = b.c.x - a.c.x;
        const relBz = b.c.z - a.c.z;
        const side = relBx * bestAxis.x + relBz * bestAxis.z;
        const sign = side >= 0 ? -1 : 1;

        return {
            x: bestAxis.x * bestOverlap * sign,
            z: bestAxis.z * bestOverlap * sign,
            depth: bestOverlap
        };
    }

    dispose() {
        try {
            if (this.world) {
                // remove bodies
                try {
                    for (const b of this.staticBodies || []) this.world.removeBody(b);
                } catch {}
                try {
                    for (const obj of this.dynamicObjects || []) if (obj.body) this.world.removeBody(obj.body);
                } catch {}
                try {
                    if (this.truckProxyBody) this.world.removeBody(this.truckProxyBody);
                } catch {}
            }
        } catch {}

        // remove helpers
        if (this.scene && this.debugHelpersEnabled) {
            try {
                for (const h of this.staticHelpers || []) this.scene.remove(h);
            } catch {}
            try {
                for (const obj of this.dynamicObjects || []) if (obj.collisionHelper) this.scene.remove(obj.collisionHelper);
            } catch {}
            try {
                if (this.truckHelper) this.scene.remove(this.truckHelper);
                if (this.truckProxyHelper) this.scene.remove(this.truckProxyHelper);
            } catch {}
        }

        this.staticHelpers = [];
        this.staticBodies = [];
        this.dynamicObjects = [];
        this.truckHelper = null;
        this.truckProxyHelper = null;
        this.truckProxyBody = null;
        this.bodyMap = new WeakMap();
    }
}

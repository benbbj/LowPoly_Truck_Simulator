import * as THREE from 'three';

/**
 * Lamp - Interactive street lamp with physics
 * - Lights up at night
 * - Can be knocked over by truck
 * - Has realistic physics behavior
 * - Defined appearance and behavior here
 * - Position/count defined in MapConfig
 * - Uses LAZY LOADING: lights created only when needed to avoid WebGL uniform overflow
 */

// Static counter for created lights
let _totalLightsCreated = 0;

export default class Lamp {
    constructor(config = {}, scene, dayNight, physicsEngine = null) {
        this.scene = scene;
        this.dayNight = dayNight;
        this.physicsEngine = physicsEngine;
        this.config = config || {};

        // Transform properties
        this.position = new THREE.Vector3(...(config.position || [0,0,0]));
        this.rotation = config.rotation || 0;
        this.scale = config.scale || 1;

        // Model and light
        this.model = null;
        this.light = null;
        this.physicsBody = null;

        // === LAMP APPEARANCE (define how it looks) ===
        // Match truck headlight defaults unless overridden
        this.color = config.lightColor ?? 0xffffee;
        this.intensity = config.lightIntensity ?? 16;
        this.distance = config.lightDistance ?? 85;
        this.decay = config.lightDecay ?? 1.6;
        this.angle = config.lightAngle ?? (Math.PI / 3.6);
        this.penumbra = config.lightPenumbra ?? 0.45;

        // 'spot' is default because it reads better as a street lamp beam
        this.lightType = config.lightType ?? 'spot'; // 'spot' | 'point'

        // For aiming: mostly downward. Small forward push so it doesn't look vertical-only.
        this._aimDistance = config.aimDistance ?? 3.0;
        this._aimDown = config.aimDown ?? 12.0;

        // Visual glow needs to be subtle (avoid giant bubble)
        this.bulbScale = config.bulbScale ?? 0.18;

        // === LAMP BEHAVIOR (define how it behaves) ===
        // Physics properties
        this.mass = config.mass || 100; // kg - heavier than default (30kg)
        this.hasPhysics = config.hasPhysics !== false; // Default: true
        this.isKnockedOver = false;
        this.flickerOnDamage = config.flickerOnDamage !== false; // Default: true

        // Damage state
        this.health = 100; // 0-100
        this.isDamaged = false;
        this.isBroken = false;

        // Flicker effect when damaged
        this.flickerTimer = 0;
        this.flickerInterval = 0.15; // seconds
        this.flickerState = true;

        // Anchors (local)
        this._emitterLocal = null;
        this._aimLocal = null;
        this._spotTarget = null;
        this._bulb = null;

        // DON'T create light yet - defer until first update to avoid creating 288 lights at startup
        // Light will be lazily created only when lamp should be active
        this._lightCreated = false;

        // Per-model defaults (Street_Lamp.glb in this project)
        const modelName = String(config.model || '');
        if (modelName.toLowerCase().includes('street_lamp')) {
            // Stronger and longer throw for street lamps (closer to truck headlights)
            this.intensity = config.lightIntensity ?? 55;
            this.distance = config.lightDistance ?? 220;
            this.decay = config.lightDecay ?? 1.05;
            // Slightly tighter cone so it reads like a lamp pool on the ground
            this.angle = config.lightAngle ?? (Math.PI / 4.2);
            this.penumbra = config.lightPenumbra ?? 0.62;

            // Default emitter offset (can be overridden per instance)
            this._modelEmitterOffset = new THREE.Vector3(
                config.emitterOffsetX ?? 0,
                config.emitterOffsetY ?? 0,
                config.emitterOffsetZ ?? 0
            );
            if (!('emitterOffsetX' in config) && !('emitterOffsetY' in config) && !('emitterOffsetZ' in config)) {
                this._modelEmitterOffset.set(0.0, -0.2, 0.9);
            }
        } else {
            this._modelEmitterOffset = new THREE.Vector3(0, 0, 0);
        }

        // Runtime tuning helpers (optional)
        if (typeof window !== 'undefined') {
            window.setLampPower = (intensity = 55, distance = 220) => {
                this.intensity = Number(intensity) || this.intensity;
                this.distance = Number(distance) || this.distance;
                if (this.light) {
                    this.light.intensity = this.intensity;
                    this.light.distance = this.distance;
                }
                console.log('Lamp power set:', { intensity: this.intensity, distance: this.distance });
            };
        }
    }

    /**
     * Attach 3D model and set up physics if enabled
     */
    attachModel(model) {
        this.model = model;

        // Enable shadows for the mesh itself
        this.model.traverse((c) => {
            if (c.isMesh) {
                c.receiveShadow = true;
                c.castShadow = true;
            }
        });

        // Clamp vertical placement
        const groundY = (this.config.groundY ?? 0.3);
        this.model.position.y = groundY;

        // Precompute anchors (uses bbox)
        try {
            this._computeLightAnchorsFromModel();
        } catch { }

        if (this.hasPhysics && this.physicsEngine) {
            this._setupPhysics();
            if (this.physicsBody?.position) {
                this.physicsBody.position.y = groundY;
            }
        }
    }

    /**
     * Set up physics body for the lamp
     */
    _setupPhysics() {
        if (!this.physicsEngine || !this.model) return;

        // Compute tight bounds of the lamp meshes (ignore non-mesh children)
        const bbox = new THREE.Box3();
        const tmpBox = new THREE.Box3();
        this.model.updateMatrixWorld(true);
        this.model.traverse((c) => {
          if (c.isMesh) {
            if (c.geometry && !c.geometry.boundingBox) {
              c.geometry.computeBoundingBox();
            }
            const gBox = c.geometry?.boundingBox;
            if (gBox) {
              tmpBox.copy(gBox);
              tmpBox.applyMatrix4(c.matrixWorld);
              bbox.union(tmpBox); // accumulate bounds
            }
          }
        });

        const size = new THREE.Vector3();
        bbox.getSize(size);

        // Derive a slim cylinder collider around the pole
        let poleHeight = Math.max(0.5, size.y);
        // Enforce minimum sensible height (configurable)
        const minPoleHeight = (this.config.minPoleHeight ?? 6.0);
        if (poleHeight < minPoleHeight) poleHeight = minPoleHeight;

        const baseDiameter = Math.max(0.1, Math.min(size.x, size.z));
        const radius = (baseDiameter * (this.config.colliderScale ?? 0.15)); // skinny pole ~15% of bbox min

        const physicsConfig = {
          mass: this.mass,
          restitution: 0.2,
          friction: 0.8,
          type: 'lamp',
          // Provide explicit cylinder collider so engine can build proper shape
          collider: {
            shape: 'cylinder',
            radius,
            height: poleHeight,
            // Center the collider at the model's world position
            offset: { x: 0, y: poleHeight * 0.5, z: 0 }
          },
          // Ensure body spawns at current model position
          position: { x: this.model.position.x, y: this.model.position.y, z: this.model.position.z }
        };

        this.physicsEngine.addDynamicObject(this.model, physicsConfig);
        // If engine returns body, store it for alignment
        if (!this.physicsBody && this.model.userData?.physicsBody) {
          this.physicsBody = this.model.userData.physicsBody;
        }
    }

    /**
     * Create point light for illumination
     */
    _createPointLight() {
        // Use simple PointLight instead of SpotLight to save WebGL uniforms
        // PointLight uses ~8 uniforms vs SpotLight's ~15 uniforms
        const color = this.color;
        const intensity = this.intensity;
        const distance = 100; // Limited range to save GPU
        const decay = 2; // Realistic falloff

        const pointLight = new THREE.PointLight(color, intensity, distance, decay);
        pointLight.visible = true;
        pointLight.position.set(0, 0, 0); // Relative to model
        pointLight.castShadow = false; // Disable shadows to save performance

        // Optional small bulb mesh at the emitter
        const bulbGeo = new THREE.SphereGeometry(0.12, 8, 8);
        const bulbMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.85 });
        this._bulb = new THREE.Mesh(bulbGeo, bulbMat);
        pointLight.add(this._bulb);

        this.light = pointLight;
    }

    /**
     * Create spot light for illumination
     */
    _createSpotLight() {
        const spot = new THREE.SpotLight(this.color, this.intensity, this.distance, this.angle, this.penumbra, this.decay);
        spot.castShadow = false;
        spot.shadow.camera.near = 0.1;
        spot.shadow.camera.far = Math.max(200, this.distance * 1.4);

        this._spotTarget = new THREE.Object3D();
        spot.target = this._spotTarget;

        // Tiny subtle glow so it feels like it comes from lamp head
        const glowGeo = new THREE.SphereGeometry(0.10 * this.bulbScale, 8, 8);
        const glowMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.35, depthWrite: false });
        this._bulb = new THREE.Mesh(glowGeo, glowMat);
        spot.add(this._bulb);

        this.light = spot;
    }

    _ensureLightCreated() {
        if (this._lightCreated || !this.model) return;

        if (this.lightType === 'point') this._createPointLight();
        else this._createSpotLight();

        if (this.light) {
            this.model.add(this.light);
            if (this._spotTarget) this.model.add(this._spotTarget);
            this._applyAnchorsToLight();
        }

        this._lightCreated = true;
        _totalLightsCreated++;
    }

    _computeLightAnchorsFromModel() {
        if (!this.model) return;

        const bbox = new THREE.Box3().setFromObject(this.model);
        const size = new THREE.Vector3();
        bbox.getSize(size);
        const center = bbox.getCenter(new THREE.Vector3());

        // Emit from near top.
        // Add optional model-specific offset so it sits inside the lamp head.
        const emitterWorld = new THREE.Vector3(
            center.x,
            bbox.max.y - Math.max(0.35, size.y * 0.06),
            center.z
        );

        // Convert model-local offset into world offset
        if (this._modelEmitterOffset) {
            const q = this.model.getWorldQuaternion(new THREE.Quaternion());
            const offW = this._modelEmitterOffset.clone().applyQuaternion(q);
            emitterWorld.add(offW);
        }

        // Aiming: Always mostly DOWN in world space (street light). Small forward bias is optional.
        // Build aim point directly in world space and then convert to local.
        const downWorld = new THREE.Vector3(0, -1, 0);

        // Optional small forward bias, but keep it subtle (prevents sideways beams)
        const quat = this.model.getWorldQuaternion(new THREE.Quaternion());
        const forwardWorld = new THREE.Vector3(0, 0, 1).applyQuaternion(quat).normalize();

        const aimWorld = emitterWorld.clone()
            .add(downWorld.multiplyScalar(this._aimDown))
            .add(forwardWorld.multiplyScalar(this._aimDistance));

        this._emitterLocal = this.model.worldToLocal(emitterWorld.clone());
        this._aimLocal = this.model.worldToLocal(aimWorld.clone());
    }

    _applyAnchorsToLight() {
        if (!this.model || !this.light) return;

        if (!this._emitterLocal || !this._aimLocal) {
            // fallback
            const offset = this.config.lightOffset || [0, 0.6, 0];
            this.light.position.set(offset[0], offset[1], offset[2]);
            if (this._spotTarget) this._spotTarget.position.set(0, -2, 3);
            return;
        }

        this.light.position.copy(this._emitterLocal);
        if (this._spotTarget) this._spotTarget.position.copy(this._aimLocal);
    }

    /**
     * Update light visibility based on day/night, damage state, and distance from player
     * @param {THREE.Vector3} playerPos - Optional player position for distance culling
     */
    _updateVisibility(playerPos = null) {
        const isNight = this.dayNight ? this.dayNight.isNight() : true;

        // RENDER DISTANCE CULLING: Hide entire lamp model if far from player to save performance
        const RENDER_DISTANCE = 60; // Extremely aggressive - hide lamps beyond 60 units
        const LIGHT_DISTANCE = 40;   // Create lights only within 40 units

        if (playerPos && this.model) {
            const lampPos = new THREE.Vector3();
            this.model.getWorldPosition(lampPos);
            const d = lampPos.distanceTo(playerPos);

            // Hide entire model if too far (massive performance gain)
            if (d > RENDER_DISTANCE) {
                this.model.visible = false;
                if (this.light) {
                    this.light.intensity = 0;
                    if (this._bulb) this._bulb.visible = false;
                }
                return;
            }

            this.model.visible = true;

            // Light creation/activation only within closer range
            const shouldBeActive = (d <= LIGHT_DISTANCE) && isNight && !this.isBroken;
            if (shouldBeActive && !this._lightCreated) {
                this._ensureLightCreated();
            }

            if (!this.light) return;

            // Disable light if beyond light distance
            if (!shouldBeActive) {
                this.light.intensity = 0;
                if (this._bulb) this._bulb.visible = false;
                return;
            }
        } else {
            // No player position - show model by default
            if (this.model) this.model.visible = true;
        }

        // If light doesn't exist yet, nothing to update
        if (!this.light) return;

        // Broken lamps don't light up
        if (this.isBroken) {
            this.light.intensity = 0;
            if (this._bulb) this._bulb.visible = false;
            return;
        }

        // Damaged lamps flicker
        if (this.isDamaged && this.flickerOnDamage) {
            const onIntensity = this.light.intensity || this.intensity;
            this.light.intensity = (isNight && this.flickerState) ? onIntensity * 0.7 : 0;
            if (this._bulb) this._bulb.visible = isNight && this.flickerState;
        } else {
            // Normal operation: keep current strong intensity at night; off at day
            if (isNight) {
                this.light.intensity = this.light.intensity || this.intensity;
                if (this._bulb) this._bulb.visible = true;
            } else {
                this.light.intensity = 0;
                if (this._bulb) this._bulb.visible = false;
            }
        }
    }

    /**
     * Take damage from collision
     * @param {number} force - Impact force in kN
     */
    takeDamage(force) {
        if (this.isBroken) return;

        // Ignore tiny taps to avoid accidental break/disappear
        const minDamageForce = 3.0; // kN threshold
        if (force < minDamageForce) {
            // Very small hit: mark as damaged lightly but do not change health drastically
            this.isDamaged = true;
            this.health = Math.max(0, this.health - 1); // 1% chip at most
            this._updateVisibility();
            return;
        }

        // Softer damage curve: 1kN ≈ 0.8% damage (was 2%)
        const damage = Math.min(100, force * 0.8);
        this.health = Math.max(0, this.health - damage);

        console.log(`💡 Lamp damaged! Force: ${force.toFixed(1)}kN, Health: ${this.health.toFixed(0)}%`);

        // State transitions
        if (this.health <= 0 && !this.isBroken) {
            this._break();
        } else if (this.health < 50 && !this.isDamaged) {
            this.isDamaged = true;
            console.log(`💡 Lamp damaged - flickering!`);
        }
    }

    /**
     * Break the lamp (destroyed)
     */
    _break() {
        this.isBroken = true;
        this.isDamaged = false;
        // IMPORTANT: do NOT hide or remove the model on break; just turn the light off
        if (this.light) {
            this.light.intensity = 0;
            if (this._bulb) this._bulb.visible = false;
        }
        console.log(`💥 Lamp BROKEN!`);
        this._createSparkEffect();
    }

    /**
     * Create spark effect when lamp breaks
     */
    _createSparkEffect() {
        if (!this.model || !this.light) return;

        // Simple particle burst
        const particleCount = 10;
        const particles = new THREE.Group();

        for (let i = 0; i < particleCount; i++) {
            const geometry = new THREE.SphereGeometry(0.1, 4, 4);
            const material = new THREE.MeshBasicMaterial({
                color: 0xffaa00,
                transparent: true,
                opacity: 1.0
            });
            const particle = new THREE.Mesh(geometry, material);

            // Random direction
            particle.userData.velocity = new THREE.Vector3(
                (Math.random() - 0.5) * 2,
                Math.random() * 2,
                (Math.random() - 0.5) * 2
            );
            particle.userData.life = 0.5; // seconds

            particles.add(particle);
        }

        particles.position.copy(this.light.position);
        this.model.add(particles);

        // Store for cleanup
        this._sparkParticles = particles;
    }

    /**
     * Check if lamp is knocked over (tilted significantly)
     */
    _checkKnockedOver() {
        if (!this.model || this.isKnockedOver) return;

        // Check rotation - if tilted more than 30 degrees, it's knocked over
        const tiltAngle = Math.abs(this.model.rotation.x) + Math.abs(this.model.rotation.z);

        if (tiltAngle > Math.PI / 6) { // 30 degrees
            this.isKnockedOver = true;
            console.log(`💡 Lamp knocked over!`);

            // // Minor damage from falling
            // this.takeDamage(5);
        }
    }

    /**
     * Update lamp state
     * @param {number} dt - Delta time in seconds
     * @param {THREE.Vector3} playerPos - Player position for distance culling
     */
    update(dt, playerPos = null) {
        this._updateVisibility(playerPos);
        if (!this.light) return;

        // Keep emitter/target aligned (works even if knocked over)
        if (this.lightType === 'spot') {
            this._applyAnchorsToLight();
        }

        // Update flicker timer for damaged lamps
        if (this.isDamaged && this.flickerOnDamage) {
            this.flickerTimer += dt;
            if (this.flickerTimer >= this.flickerInterval) {
                this.flickerState = !this.flickerState;
                this.flickerTimer = 0;
            }
        }

        // Check if knocked over
        this._checkKnockedOver();

        // Spark particles (if created)
        if (this._sparkParticles) {
            const toRemove = [];
            this._sparkParticles.children.forEach(particle => {
                particle.userData.life -= dt;
                if (particle.userData.life <= 0) {
                    toRemove.push(particle);
                } else {
                    // Move particle
                    const vel = particle.userData.velocity;
                    particle.position.add(vel.clone().multiplyScalar(dt));
                    vel.y -= 9.81 * dt; // Gravity

                    // Fade out
                    particle.material.opacity = particle.userData.life * 2;
                }
            });

            // Remove dead particles
            toRemove.forEach(p => {
                this._sparkParticles.remove(p);
                p.geometry.dispose();
                p.material.dispose();
            });

            // Remove particle system when empty
            if (this._sparkParticles.children.length === 0) {
                this.model.remove(this._sparkParticles);
                this._sparkParticles = null;
            }
        }
    }

    /**
     * Reset lamp to original state
     */
    reset() {
        this.health = 100;
        this.isDamaged = false;
        this.isBroken = false;
        this.isKnockedOver = false;
        this.flickerState = true;
        this.flickerTimer = 0;

        // Reset physics if available
        if (this.physicsBody && this.model) {
            // Reset position/rotation through physics body
            const pos = this.position;
            this.physicsBody.position.set(pos.x, pos.y + 2, pos.z);
            this.physicsBody.quaternion.setFromEuler(0, this.rotation, 0);
            this.physicsBody.velocity.set(0, 0, 0);
            this.physicsBody.angularVelocity.set(0, 0, 0);
        }

        this._updateVisibility();
        console.log(`💡 Lamp reset`);
    }

    /**
     * Dispose lamp resources
     */
    dispose() {
        try {
            if (this.light) {
                this.light.parent?.remove(this.light);
            }
            if (this._spotTarget) {
                this._spotTarget.parent?.remove(this._spotTarget);
            }
            if (this._bulb) {
                this._bulb.geometry.dispose();
                this._bulb.material.dispose();
            }
            if (this._sparkParticles) {
                this._sparkParticles.children.forEach(p => {
                    p.geometry.dispose();
                    p.material.dispose();
                });
                this.model?.remove(this._sparkParticles);
            }
        } catch {}
    }
}

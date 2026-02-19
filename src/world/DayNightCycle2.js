// DayNightCycle2.js - Simple darkness overlay + headlight approach (no fog hacks)
import * as THREE from 'three';

export default class DayNightCycle2 {
    constructor(scene, camera, options = {}) {
        this.scene = scene;
        this.camera = camera;

        // Time settings
        this.time = options.startTime ?? 12; // hour of day 0..24 (default noon)
        this.speed = options.speed ?? 0.02; // hours per real second
        this.paused = false;

        // Clean up any existing day/night objects first
        const existingSun = scene.getObjectByName('DayNightSun');
        const existingSunMesh = scene.getObjectByName('DayNightSunMesh');
        const existingMoon = scene.getObjectByName('DayNightMoon');
        const existingMoonMesh = scene.getObjectByName('DayNightMoonMesh');
        if (existingSun) scene.remove(existingSun);
        if (existingSunMesh) scene.remove(existingSunMesh);
        if (existingMoon) scene.remove(existingMoon);
        if (existingMoonMesh) scene.remove(existingMoonMesh);

        // === SUN (Directional Light) ===
        this.sun = new THREE.DirectionalLight(0xffffff, 1.5);
        this.sun.name = 'DayNightSun';
        this.sun.castShadow = true;
        this.sun.shadow.camera.near = 0.5;
        this.sun.shadow.camera.far = 300;
        this.sun.shadow.camera.left = -100;
        this.sun.shadow.camera.right = 100;
        this.sun.shadow.camera.top = 100;
        this.sun.shadow.camera.bottom = -100;
        this.sun.shadow.mapSize.set(2048, 2048);
        this.sun.shadow.bias = -0.0001;
        scene.add(this.sun);
        scene.add(this.sun.target);

        // Visible sun sphere
        const sunGeo = new THREE.SphereGeometry(15, 16, 16);
        const sunMat = new THREE.MeshBasicMaterial({
            color: 0xffdd44,
            fog: false,
            depthTest: false,
            depthWrite: false,
            transparent: true,
            opacity: 0.95
        });
        this.sunMesh = new THREE.Mesh(sunGeo, sunMat);
        this.sunMesh.name = 'DayNightSunMesh';
        this.sunMesh.renderOrder = -10;
        this.sunMesh.frustumCulled = false;
        scene.add(this.sunMesh);

        // === MOON (Point Light - very dim) ===
        this.moon = new THREE.PointLight(0x8899ff, 0.1, 500);
        this.moon.name = 'DayNightMoon';
        this.moon.castShadow = false;
        scene.add(this.moon);

        // Visible moon sphere
        const moonGeo = new THREE.SphereGeometry(10, 16, 16);
        const moonMat = new THREE.MeshBasicMaterial({
            color: 0xddeeff,
            fog: false,
            depthTest: false,
            depthWrite: false,
            transparent: true,
            opacity: 0.9
        });
        this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
        this.moonMesh.name = 'DayNightMoonMesh';
        this.moonMesh.renderOrder = -10;
        this.moonMesh.frustumCulled = false;
        scene.add(this.moonMesh);

        // === AMBIENT / HEMISPHERE ===
        this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
        scene.add(this.hemi);

        this.ambient = new THREE.AmbientLight(0xffffff, 0.3);
        scene.add(this.ambient);

        // === STARS ===
        this._createStarDome();

        // === SKY GRADIENT CANVAS ===
        this._createSkyCanvas();

        // === FOG (disabled here - we use darkness overlay + culling) ===
        this.nightFogColor = new THREE.Color(0x101018);

        // Prepare darkness overlay material/geometry attached to camera
        const overlayGeo = new THREE.PlaneGeometry(2, 2);
        const overlayMat = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0,
            depthTest: false,
            depthWrite: false,
            fog: false,
            blending: THREE.NormalBlending
        });

        this.darkOverlay = new THREE.Mesh(overlayGeo, overlayMat);
        this.darkOverlay.position.z = -0.1; // Very close to camera
        this.darkOverlay.renderOrder = 10000; // Render AFTER everything else
        this.darkOverlay.frustumCulled = false;

        // Add to camera so it always follows view
        if (camera) {
            camera.add(this.darkOverlay);
        }

        // Initialize immediately
        this._updateImmediate(0);
    }

    // === PUBLIC API ===
    setTime(hours) {
        this.time = ((hours % 24) + 24) % 24;
        this._updateImmediate(0);
    }

    setSpeed(hoursPerSecond) {
        this.speed = hoursPerSecond;
    }

    pause() {
        this.paused = true;
    }

    resume() {
        this.paused = false;
    }

    isNight() {
        const t = ((this.time % 24) + 24) % 24;
        return t >= 18 || t < 6;
    }

    update(dt) {
        if (this.paused) return;
        this.time += this.speed * dt;
        this.time = ((this.time % 24) + 24) % 24;
        this._updateImmediate(dt);
    }

    // === INTERNAL ===
    _createStarDome() {
        const starCount = 1200;
        const positions = new Float32Array(starCount * 3);
        const radius = 700;

        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI;
            const phi = Math.random() * Math.PI * 2;
            const idx = i * 3;
            positions[idx] = Math.sin(theta) * Math.cos(phi) * radius;
            positions[idx + 1] = Math.cos(theta) * radius;
            positions[idx + 2] = Math.sin(theta) * Math.sin(phi) * radius;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        this.starMaterial = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 1.5,
            transparent: true,
            opacity: 0,
            fog: false,
            sizeAttenuation: false,
            depthWrite: false
        });

        this.stars = new THREE.Points(geo, this.starMaterial);
        this.stars.frustumCulled = false;
        this.stars.renderOrder = -20;
        this.scene.add(this.stars);
    }

    _createSkyCanvas() {
        const w = 512, h = 512;
        this.skyCanvas = document.createElement('canvas');
        this.skyCanvas.width = w;
        this.skyCanvas.height = h;
        this.skyCtx = this.skyCanvas.getContext('2d');
        this.skyTexture = new THREE.CanvasTexture(this.skyCanvas);
        this.scene.background = this.skyTexture;
    }

    _updateImmediate(dt) {
        if (isNaN(this.time)) {
            console.error('Invalid time value detected, resetting to 12:00');
            this.time = 12;
            return;
        }

        const normalizedTime = ((this.time % 24) + 24) % 24;
        const nightNow = (normalizedTime >= 18 || normalizedTime < 6);

        // Sun elevation: peak at noon, horizon at 6h and 18h
        const sunTimeAngle = ((normalizedTime - 6) / 12) * Math.PI;
        const sunElevation = THREE.MathUtils.clamp(Math.sin(sunTimeAngle), -1, 1);
        const sunAzimuth = ((normalizedTime - 6) / 12) * Math.PI;

        // Moon is opposite
        const moonTimeAngle = sunTimeAngle + Math.PI;
        const moonElevation = THREE.MathUtils.clamp(Math.sin(moonTimeAngle), -1, 1);
        const moonAzimuth = sunAzimuth + Math.PI;

        // Day factor: 0 at night, 1 at noon
        const dayFactor = THREE.MathUtils.clamp(this._computeDayFactor(), 0, 1);

        // Position sun and moon
        const distance = 600;
        this._positionCelestialBody(this.sun, this.sunMesh, sunAzimuth, sunElevation, distance);
        this._positionCelestialBody(this.moon, this.moonMesh, moonAzimuth, moonElevation, distance);

        // Sun properties
        const sunriseColor = new THREE.Color(0xffb060);
        const noonColor = new THREE.Color(0xfffff0);

        let sunColor;
        if (dayFactor < 0.2) {
            const blend = dayFactor / 0.2;
            sunColor = sunriseColor.clone().lerp(noonColor, blend);
        } else if (dayFactor > 0.8) {
            const blend = (dayFactor - 0.8) / 0.2;
            sunColor = noonColor.clone().lerp(sunriseColor, blend);
        } else {
            sunColor = noonColor.clone();
        }

        this.sun.color.copy(sunColor);
        this.sun.intensity = THREE.MathUtils.lerp(0.0, 1.6, Math.pow(dayFactor, 0.7));
        this.sun.castShadow = dayFactor > 0.2;

        // Turn off sun at night
        if (sunElevation <= 0) {
            this.sun.intensity = 0;
            this.sun.visible = false;
            this.sun.castShadow = false;
        } else {
            this.sun.visible = true;
        }

        // Sun mesh visibility
        if (this.sunMesh) {
            const shouldShowSun = sunElevation > 0;
            this.sunMesh.visible = shouldShowSun;
            if (shouldShowSun && this.sunMesh.material) {
                this.sunMesh.material.color.copy(sunColor);
            }
        }

        // Moon properties - OFF at night to prevent ambient glow
        const moonColor = new THREE.Color(0xddeeff);
        if (this.moon) {
            this.moon.color.copy(moonColor);
            // Turn OFF moon light completely - we want ONLY headlights to provide light
            this.moon.intensity = 0;
            this.moon.visible = moonElevation > 0;
        }

        // Moon mesh visibility
        if (this.moonMesh) {
            this.moonMesh.visible = moonElevation > 0;
            if (moonElevation > 0 && this.moonMesh.material) {
                this.moonMesh.material.color.copy(moonColor);
            }
        }

        // === SIMPLE LIGHTING - dim at night, bright during day ===
        const skyDay = new THREE.Color(0x87ceeb);
        const skyNight = new THREE.Color(0x0a0a20);
        const groundDay = new THREE.Color(0x8b7355);
        const groundNight = new THREE.Color(0x0f0f0f);

        if (this.hemi) {
            this.hemi.color.copy(skyNight.clone().lerp(skyDay, dayFactor));
            this.hemi.groundColor.copy(groundNight.clone().lerp(groundDay, dayFactor));
            // KEY: ABSOLUTE MINIMUM at night (0.0), normal during day (0.6)
            // This removes the "lit rectangle" around car - only headlights provide light!
            this.hemi.intensity = nightNow ? 0.0 : THREE.MathUtils.lerp(0.0, 0.6, dayFactor);
        }

        if (this.ambient) {
            // KEY: ABSOLUTE MINIMUM at night (0.0), normal during day (0.3)
            // This ensures ONLY light sources (headlights) break through the darkness overlay
            this.ambient.intensity = nightNow ? 0.0 : THREE.MathUtils.lerp(0.0, 0.3, dayFactor);
            this.ambient.color.copy(this.hemi ? this.hemi.color : new THREE.Color(0x404040));
        }

        // === DARKNESS OVERLAY - makes world feel dark at night ===
        if (this.darkOverlay && this.darkOverlay.material) {
            // Smoothly fade overlay based on time
            let targetOpacity = 0;

            if (normalizedTime < 6) {
                // Deep night (0-6h): MAXIMUM DARKNESS - only lights break through
                targetOpacity = 0.98;
            } else if (normalizedTime < 7) {
                // Dawn (6-7h): fade out
                const t = normalizedTime - 6;
                targetOpacity = THREE.MathUtils.lerp(0.98, 0, t);
            } else if (normalizedTime < 17) {
                // Day (7-17h): no overlay
                targetOpacity = 0;
            } else if (normalizedTime < 18) {
                // Dusk (17-18h): fade in
                const t = normalizedTime - 17;
                targetOpacity = THREE.MathUtils.lerp(0, 0.98, t);
            } else {
                // Night (18-24h): MAXIMUM DARKNESS - only lights break through
                targetOpacity = 0.98;
            }

            // Smooth transition
            this.darkOverlay.material.opacity = THREE.MathUtils.lerp(
                this.darkOverlay.material.opacity,
                targetOpacity,
                0.02
            );
        }

        // Stars fade in at night
        if (this.starMaterial) {
            const starOpacity = THREE.MathUtils.clamp(1 - dayFactor * 1.5, 0, 1);
            this.starMaterial.opacity = THREE.MathUtils.lerp(
                this.starMaterial.opacity,
                starOpacity,
                0.05
            );
        }

        // Update sky gradient
        this._renderSkyCanvas(dayFactor, sunElevation);
    }

    _computeDayFactor() {
        const t = ((this.time % 24) + 24) % 24;
        if (t <= 6 || t >= 18) return 0;
        return (t - 6) / 12;
    }

    _positionCelestialBody(light, mesh, azimuth, elevation, distance) {
        const clampedElevation = THREE.MathUtils.clamp(elevation, -1, 1);
        const phi = azimuth;
        const theta = Math.asin(clampedElevation);

        const x = distance * Math.cos(theta) * Math.sin(phi);
        const y = distance * Math.sin(theta);
        const z = distance * Math.cos(theta) * Math.cos(phi);

        if (isNaN(x) || isNaN(y) || isNaN(z)) {
            console.warn('Invalid celestial position calculated, skipping update');
            return;
        }

        if (light && light.isDirectionalLight) {
            light.position.set(x, y, z);
            if (light.target) {
                light.target.position.set(0, 0, 0);
                light.target.updateMatrixWorld();
            }
        } else if (light && light.isPointLight) {
            light.position.set(x, y, z);
        }

        if (mesh) {
            if (y < 0) {
                mesh.position.set(0, -10000, 0);
            } else {
                mesh.position.set(x, y, z);
            }
        }
    }

    _renderSkyCanvas(dayFactor, elevation) {
        const ctx = this.skyCtx;
        const w = this.skyCanvas.width;
        const h = this.skyCanvas.height;

        let topColor, midColor, botColor;

        if (dayFactor < 0.1) {
            // Night
            topColor = new THREE.Color(0x000510);
            midColor = new THREE.Color(0x0a0a20);
            botColor = new THREE.Color(0x1a1a30);
        } else if (dayFactor < 0.3) {
            // Sunrise/sunset
            const t = dayFactor / 0.3;
            topColor = new THREE.Color(0x000510).lerp(new THREE.Color(0x4a7ba7), t);
            midColor = new THREE.Color(0x0a0a20).lerp(new THREE.Color(0xff9955), t);
            botColor = new THREE.Color(0x1a1a30).lerp(new THREE.Color(0xff6633), t);
        } else {
            // Day
            topColor = new THREE.Color(0x4a7ba7);
            midColor = new THREE.Color(0x87ceeb);
            botColor = new THREE.Color(0xa0d8ef);
        }

        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#' + topColor.getHexString());
        grad.addColorStop(0.4, '#' + midColor.getHexString());
        grad.addColorStop(1, '#' + botColor.getHexString());

        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);

        this.skyTexture.needsUpdate = true;
    }

    dispose() {
        if (this.sun) this.scene.remove(this.sun);
        if (this.moon) this.scene.remove(this.moon);
        if (this.hemi) this.scene.remove(this.hemi);
        if (this.ambient) this.scene.remove(this.ambient);
        if (this.sunMesh) {
            this.sunMesh.geometry.dispose();
            this.sunMesh.material.dispose();
            this.scene.remove(this.sunMesh);
        }
        if (this.moonMesh) {
            this.moonMesh.geometry.dispose();
            this.moonMesh.material.dispose();
            this.scene.remove(this.moonMesh);
        }
        if (this.stars) {
            this.stars.geometry.dispose();
            this.stars.material.dispose();
            this.scene.remove(this.stars);
        }
        if (this.darkOverlay) {
            this.darkOverlay.geometry.dispose();
            this.darkOverlay.material.dispose();
            if (this.darkOverlay.parent) {
                this.darkOverlay.parent.remove(this.darkOverlay);
            }
        }
    }
}

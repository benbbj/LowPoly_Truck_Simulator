// Mountains.js - procedural mountain ring/background generator
// Extracted from World.js to keep World smaller and focused.

import * as THREE from 'three';

// simple deterministic hash-based random for value noise
function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
}

function smoothstep(a, b, t) {
    const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return x * x * (3 - 2 * x);
}

function valueNoise(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const v00 = hash2(xi, yi);
    const v10 = hash2(xi + 1, yi);
    const v01 = hash2(xi, yi + 1);
    const v11 = hash2(xi + 1, yi + 1);
    const ux = xf * xf * (3 - 2 * xf);
    const uy = yf * yf * (3 - 2 * yf);
    const a = v00 * (1 - ux) + v10 * ux;
    const b = v01 * (1 - ux) + v11 * ux;
    return a * (1 - uy) + b * uy;
}

function fbm(x, y, oct = 4, scale = 1) {
    let amp = 0.5;
    let freq = 1.0;
    let sum = 0;
    for (let i = 0; i < oct; i++) {
        sum += amp * valueNoise(x * freq * scale, y * freq * scale);
        freq *= 2.0;
        amp *= 0.5;
    }
    return sum;
}

export const DEFAULT_MOUNTAIN_PARAMS = {
    innerRadius: 260,
    outerRadius: 480,
    maxHeight: 190,
    resolution: 220,
    noiseScale: 0.0065,
    octaves: 6,
    // optional overrides
    innerSink: -5.0,
    feather: undefined
};

export default class Mountains {
    constructor(scene, {rendererAniso = 4, params = {}} = {}) {
        this.scene = scene;
        this.rendererAniso = rendererAniso;
        this.params = Object.assign({}, DEFAULT_MOUNTAIN_PARAMS, params || {});

        this.group = null;
        this.visible = true;
    }

    create(params = {}) {
        this.params = Object.assign({}, this.params, params || {});
        const p = this.params;

        const innerSink = (typeof p.innerSink === 'number') ? p.innerSink : -5.0;
        const feather = (typeof p.feather === 'number')
            ? p.feather
            : Math.max(4.0, Math.min(16.0, p.maxHeight * 0.08));

        // remove old if present
        if (this.group && this.group.parent) this.scene.remove(this.group);
        this.group = new THREE.Group();

        const size = Math.max(p.outerRadius * 2 + 240, 1200);
        const segments = Math.max(64, Math.min(256, p.resolution || 128));
        const geom = new THREE.PlaneGeometry(size, size, segments, segments);
        geom.rotateX(-Math.PI / 2);

        // displace vertices
        const pos = geom.attributes.position;
        const centerX = 0, centerZ = 0;
        for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i);
            const vz = pos.getZ(i);
            const r = Math.hypot(vx - centerX, vz - centerZ);
            const t = smoothstep(p.innerRadius, p.outerRadius, r);
            // More "mountain-like" ridges: shape noise into sharper peaks
            const n = fbm(vx * p.noiseScale, vz * p.noiseScale, p.octaves, 1.0);
            const ridged = 1.0 - Math.abs(n * 2.0 - 1.0); // 0..1 ridges
            const ridgeBoost = Math.pow(ridged, 2.2);
            const base = 0.15 + 0.85 * Math.pow(n, 1.35);
            const height = (t * (0.35 * base + 0.65 * ridgeBoost)) * p.maxHeight;

            if (r < p.innerRadius - feather) {
                pos.setY(i, innerSink);
            } else if (r < p.innerRadius + feather) {
                const blendT = (r - (p.innerRadius - feather)) / (feather * 2);
                const eased = blendT * blendT * (3 - 2 * blendT);
                const blended = innerSink * (1 - eased) + height * eased;
                pos.setY(i, blended);
            } else {
                pos.setY(i, height);
            }
        }
        geom.computeVertexNormals();

        // build color texture from height data (simple gradient)
        const canvas = document.createElement('canvas');
        const tx = 1024;
        const ty = 1024;
        canvas.width = tx;
        canvas.height = ty;
        const ctx = canvas.getContext('2d');
        const img = ctx.createImageData(tx, ty);

        const lerp = (a, b, t) => a + (b - a) * t;
        const lerpColor = (c1, c2, t) => [
            Math.round(lerp(c1[0], c2[0], t)),
            Math.round(lerp(c1[1], c2[1], t)),
            Math.round(lerp(c1[2], c2[2], t))
        ];

        for (let y = 0; y < ty; y++) {
            for (let x = 0; x < tx; x++) {
                const u = (x / tx - 0.5) * size;
                const v = (y / ty - 0.5) * size;
                const r = Math.hypot(u, v);
                const tRad = smoothstep(p.innerRadius, p.outerRadius, r);
                const nval = fbm(u * p.noiseScale, v * p.noiseScale, p.octaves, 1.0);
                // Match vertex shaping for texture too
                const ridged = 1.0 - Math.abs(nval * 2.0 - 1.0);
                const ridgeBoost = Math.pow(ridged, 2.2);
                const base = 0.15 + 0.85 * Math.pow(nval, 1.35);
                const h = (tRad * (0.35 * base + 0.65 * ridgeBoost));

                // Better mountain palette
                const colFoothill = [70, 110, 70];
                const colDirt = [110, 95, 70];
                const colRock = [135, 135, 145];
                const colSnow = [248, 248, 252];

                const e = Math.max(0, Math.min(1, h));
                let rgb;
                if (e <= 0.30) {
                    rgb = lerpColor(colFoothill, colDirt, e / 0.30);
                } else if (e <= 0.70) {
                    rgb = lerpColor(colDirt, colRock, (e - 0.30) / (0.70 - 0.30));
                } else {
                    rgb = lerpColor(colRock, colSnow, (e - 0.70) / (1.0 - 0.70));
                }

                // Cleaner gradient: keep only subtle variation (less noisy / less "dirty")
                const noiseAmt = Math.floor((nval - 0.5) * 8);

                // Subtle atmospheric fade towards the outer edge
                const fog = THREE.MathUtils.clamp((r - p.innerRadius) / (p.outerRadius - p.innerRadius), 0, 1);
                const fogMix = 0.18 * fog;
                const fogColor = [165, 180, 195];

                const rr = rgb[0] * (1 - fogMix) + fogColor[0] * fogMix;
                const gg = rgb[1] * (1 - fogMix) + fogColor[1] * fogMix;
                const bb = rgb[2] * (1 - fogMix) + fogColor[2] * fogMix;

                // Apply tiny noise for natural variation
                const rcol = Math.max(0, Math.min(255, rr + noiseAmt));
                const gcol = Math.max(0, Math.min(255, gg + Math.floor(noiseAmt * 0.5)));
                const bcol = Math.max(0, Math.min(255, bb + Math.floor(noiseAmt * 0.35)));

                const idx = (y * tx + x) * 4;
                img.data[idx] = rcol;
                img.data[idx + 1] = gcol;
                img.data[idx + 2] = bcol;
                img.data[idx + 3] = 255;
            }
        }
        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 1);
        tex.anisotropy = Math.min(16, this.rendererAniso || 4);

        const mat = new THREE.MeshStandardMaterial({map: tex, roughness: 0.98, metalness: 0.0});
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = 1.5;
        mat.polygonOffsetUnits = 2.0;

        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.y = -0.02;
        mesh.receiveShadow = true;
        mesh.castShadow = false;
        mesh.name = 'MountainTerrain';
        this.group.add(mesh);

        // Removed old background cone silhouette (it looked like a big triangle)

        this.group.visible = this.visible;
        this.scene.add(this.group);
        return this.group;
    }

    setParams(params = {}) {
        this.params = Object.assign({}, this.params, params || {});
    }

    recreate(params = {}) {
        return this.create(params);
    }

    setVisible(v) {
        this.visible = !!v;
        if (this.group) this.group.visible = this.visible;
    }

    toggleVisible() {
        this.setVisible(!this.visible);
    }

    dispose() {
        try {
            if (this.group && this.group.parent) this.group.parent.remove(this.group);
        } catch {
        }
        this.group = null;
    }
}

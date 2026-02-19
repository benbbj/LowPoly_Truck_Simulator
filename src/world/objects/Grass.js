// Grass.js - procedural grass textures (color + normal)

import * as THREE from 'three';

// --- GRASS GROUND TEXTURE ---
export function createGrassTexture(size = 1024, maxAnisotropy = 4) {
    // Create a canvas-based procedural grass texture with subtle variation
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // base grass color
    ctx.fillStyle = '#4a8b2b'; // medium green
    ctx.fillRect(0, 0, size, size);

    // add darker blotches to simulate clumps/soil patches
    const blotches = Math.round(size * 0.08);
    for (let i = 0; i < blotches; i++) {
        const rx = Math.random() * size;
        const ry = Math.random() * size;
        const r = (Math.random() * 0.06 + 0.02) * size; // relative radius
        const g = ctx.createRadialGradient(rx, ry, 0, rx, ry, r);
        const a = 0.04 + Math.random() * 0.12;
        g.addColorStop(0, `rgba(40,80,20,${a})`);
        g.addColorStop(1, `rgba(60,140,40,0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(rx, ry, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // add lighter streaks/stripes to emulate grass blades and highlights
    ctx.globalCompositeOperation = 'lighter';
    const streaks = Math.round(size * 0.05);
    for (let i = 0; i < streaks; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const len = (Math.random() * 0.04 + 0.02) * size;
        const angle = (Math.random() - 0.5) * 0.8;
        ctx.strokeStyle = `rgba(120,200,100,${0.03 + Math.random() * 0.06})`;
        ctx.lineWidth = 1 + Math.random() * 1.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';

    // subtle noise overlay for realism
    const noise = ctx.createImageData(size, size);
    for (let i = 0; i < noise.data.length; i += 4) {
        const v = 128 + Math.floor((Math.random() - 0.5) * 18);
        noise.data[i] = v; // r
        noise.data[i + 1] = v + Math.floor((Math.random() - 0.5) * 8);
        noise.data[i + 2] = v - Math.floor((Math.random() - 0.5) * 8);
        noise.data[i + 3] = 6; // very low alpha
    }
    ctx.putImageData(noise, 0, 0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6); // repeat to tile across the ground
    tex.anisotropy = Math.min(16, Math.max(1, Number(maxAnisotropy) || 4));
    tex.needsUpdate = true;
    return tex;
}

// Create a simple normal map from procedural noise/streaks to fake surface detail for grass
export function createGrassNormal(size = 256) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Generate base grayscale noise/streaks similar to the color texture but finer
    const img = ctx.createImageData(size, size);
    // Fill with base mid-gray and add streaks
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4;
            let v = 128 + Math.floor((Math.random() - 0.5) * 24);
            // Add elongated streaks for grass blades
            if ((x + Math.floor(y * 0.4)) % 6 === 0 && Math.random() < 0.35) {
                v = Math.max(0, v + 30 - Math.floor(Math.random() * 40));
            }
            img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
            img.data[i + 3] = 255;
        }
    }
    ctx.putImageData(img, 0, 0);

    // Read back grayscale into array for gradient calculation
    const base = ctx.getImageData(0, 0, size, size).data;
    const normalData = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            const i = (y * size + x) * 4;
            // sample neighbors with clamp
            const read = (xx, yy) => {
                const sx = Math.max(0, Math.min(size - 1, xx));
                const sy = Math.max(0, Math.min(size - 1, yy));
                return base[(sy * size + sx) * 4];
            };
            const l = read(x - 1, y);
            const r = read(x + 1, y);
            const u = read(x, y - 1);
            const d = read(x, y + 1);
            // gradient
            const dx = (r - l) / 255.0;
            const dy = (d - u) / 255.0;
            // build normal vector
            let nx = -dx;
            let ny = -dy;
            let nz = 1.0;
            const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1.0;
            nx /= len;
            ny /= len;
            nz /= len;
            // encode into 0-255
            normalData.data[i] = Math.floor((nx * 0.5 + 0.5) * 255);
            normalData.data[i + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
            normalData.data[i + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
            normalData.data[i + 3] = 255;
        }
    }
    // Put the normal map into canvas
    ctx.putImageData(normalData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.needsUpdate = true;
    return tex;
}


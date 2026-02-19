import Renderer from "./renderer/Renderer.js";
import SceneManager from "./core/SceneManager.js";
import Input from "./core/Input.js";
import World from "./world/World.js";

export default class Game {
    constructor() {
        this.renderer = new Renderer();
        this.sceneManager = new SceneManager();
        // bind resize to update renderer size
        this.sceneManager.bindRendererResize((w, h) => this.renderer.setSize(w, h));
        this.input = new Input();
        this.world = new World(this.sceneManager.scene, this.sceneManager.camera, this.renderer.canvas, this.renderer.renderer);
        this.lastTime = performance.now();
        // Fixed timestep setup
        this.fixedStep = 1 / 60; // 60 Hz physics
        this.accumulator = 0;
        this.maxSubSteps = 5; // safety cap

        // FPS counter
        this._createFPSCounter();
        this.fpsFrames = 0;
        this.fpsTime = 0;
    }

    _createFPSCounter() {
        this.fpsDisplay = document.createElement('div');
        this.fpsDisplay.style.position = 'fixed';
        this.fpsDisplay.style.top = '10px';
        this.fpsDisplay.style.left = '10px';
        this.fpsDisplay.style.color = '#00ff00';
        this.fpsDisplay.style.fontFamily = 'monospace';
        this.fpsDisplay.style.fontSize = '16px';
        this.fpsDisplay.style.backgroundColor = 'rgba(0, 0, 0, 0.7)';
        this.fpsDisplay.style.padding = '5px 10px';
        this.fpsDisplay.style.borderRadius = '3px';
        this.fpsDisplay.style.zIndex = '10000';
        this.fpsDisplay.textContent = 'FPS: --';
        document.body.appendChild(this.fpsDisplay);
    }

    start() {
        requestAnimationFrame(this.loop.bind(this));
    }

    loop(time) {
        const loopStart = performance.now();

        let dt = (time - this.lastTime) / 1000;
        this.lastTime = time;
        // Clamp huge frame gaps (tab switch, hitch)
        if (dt > 0.25) dt = 0.25;

        // Update FPS counter
        this.fpsFrames++;
        this.fpsTime += dt;
        if (this.fpsTime >= 0.5) { // Update every 0.5 seconds
            const fps = Math.round(this.fpsFrames / this.fpsTime);
            const loopTime = performance.now() - loopStart;
            this.fpsDisplay.textContent = `FPS: ${fps} (${loopTime.toFixed(1)}ms)`;
            this.fpsDisplay.style.color = fps >= 55 ? '#00ff00' : fps >= 30 ? '#ffaa00' : '#ff0000';
            this.fpsFrames = 0;
            this.fpsTime = 0;
        }

        const updateStart = performance.now();
        this.accumulator += dt;
        let steps = 0;
        while (this.accumulator >= this.fixedStep && steps < this.maxSubSteps) {
            this.world.update(this.fixedStep, this.input);
            this.accumulator -= this.fixedStep;
            steps++;
        }
        const updateTime = performance.now() - updateStart;

        // Render after physics steps (no interpolation yet)
        const renderStart = performance.now();
        this.renderer.render(this.sceneManager.scene, this.sceneManager.camera);
        const renderTime = performance.now() - renderStart;

        // Log performance every 2 seconds
        if (!this._perfLogTime) this._perfLogTime = 0;
        this._perfLogTime += dt;
        if (this._perfLogTime >= 2) {
            this._perfLogTime = 0;
        }

        this.input.endFrame();
        requestAnimationFrame(this.loop.bind(this));
    }

    dispose() {
        // stop references so GC can collect
        try {
            // Remove FPS counter
            if (this.fpsDisplay && this.fpsDisplay.parentElement) {
                this.fpsDisplay.parentElement.removeChild(this.fpsDisplay);
            }
        } catch {}

        try {
            this.world?._destroyWorldForRestart?.();
        } catch {}

        // If scene manager created listeners, detach if supported
        try { this.sceneManager?.dispose?.(); } catch {}

        // Clear references
        this.world = null;
        this.input = null;
        this.sceneManager = null;
        // Renderer owns canvas; keep it simple: remove it from DOM
        try {
            if (this.renderer?.canvas && this.renderer.canvas.parentElement) {
                this.renderer.canvas.parentElement.removeChild(this.renderer.canvas);
            }
        } catch {}
        this.renderer = null;
    }
}

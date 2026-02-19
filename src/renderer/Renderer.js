import * as THREE from "three";

export default class Renderer {
    constructor() {
        this.renderer = new THREE.WebGLRenderer({
            antialias: false, // Disabled for better performance
            powerPreference: "high-performance" // Use high-performance GPU if available
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);

        // Performance: Use lower pixel ratio on high-DPI displays
        const pixelRatio = Math.min(window.devicePixelRatio, 2); // Cap at 2x
        this.renderer.setPixelRatio(pixelRatio);

        // Disable shadows for better performance (we have 288 lamp models)
        this.renderer.shadowMap.enabled = false;

        // Color management & tone mapping for better light visibility
        if (this.renderer.outputColorSpace !== undefined) {
            this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        } else {
            // backward compatibility (pre-r152)
            this.renderer.outputEncoding = THREE.sRGBEncoding;
        }
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0; // Normal exposure - materials are truly black at night now
        this.renderer.physicallyCorrectLights = false; // keep legacy falloff; we tune decay manually

        document.body.appendChild(this.renderer.domElement);

        console.log(`🎮 Renderer initialized: ${window.innerWidth}×${window.innerHeight} @ ${pixelRatio}x pixel ratio`);
    }

    get canvas() {
        return this.renderer.domElement;
    }

    setSize(w, h) {
        this.renderer.setSize(w, h);
    }

    render(scene, camera) {
        this.renderer.render(scene, camera);
    }
}

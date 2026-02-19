import * as THREE from "three";

export default class SceneManager {
    constructor() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87ceeb);

        // Perspective camera: extend far plane so distant city objects and sky are visible
        this.camera = new THREE.PerspectiveCamera(
            60,
            window.innerWidth / window.innerHeight,
            0.1,
            4000  // Increased far plane to allow long view distances
        );

        this.camera.position.set(0, 5, 10);
        this.camera.lookAt(0, 0, 0);

        const light = new THREE.DirectionalLight(0xffffff, 1);
        light.position.set(10, 20, 10);
        light.castShadow = true;
        light.shadow.mapSize.set(2048, 2048);
        // Expand directional light shadow frustum to cover larger scenes
        light.shadow.camera.left = -500;
        light.shadow.camera.right = 500;
        light.shadow.camera.top = 500;
        light.shadow.camera.bottom = -500;
        // Increase shadow camera far plane so shadows cast from distant sun are captured
        light.shadow.camera.far = 2000;
        light.shadow.camera.near = 0.5;
        console.log('SceneManager: camera.far set to', this.camera.far, 'shadow frustum expanded');

        this.scene.add(light);

        const ambient = new THREE.AmbientLight(0xffffff, 0.3);
        this.scene.add(ambient);

        // Runtime helper to tweak camera far for testing/performance
        window.setCameraFar = (v = 4000) => {
            const n = Math.max(50, Number(v) || 4000);
            this.camera.far = n;
            this.camera.updateProjectionMatrix();
            console.log('Camera far updated to', n);
        };

        window.addEventListener("resize", () => this.onResize());
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        // the Renderer instance will handle its own setSize via Game
        if (this.onResizeCallback) {
            this.onResizeCallback(window.innerWidth, window.innerHeight);
        }
    }

    bindRendererResize(cb) {
        this.onResizeCallback = cb;
        // call once to sync initial size
        cb(window.innerWidth, window.innerHeight);
    }
}

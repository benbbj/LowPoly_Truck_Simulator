import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * ModelLoader - utility for loading and caching GLB/GLTF models
 * Supports instancing for reused models to improve performance
 */
export default class ModelLoader {
    constructor(scene, roadIndex = null, showColliders = false) {
        this.scene = scene;
        this.loader = new GLTFLoader();
        this.cache = new Map(); // cache loaded models
        this.roadIndex = roadIndex; // optional road index (for road height + minimap)
        this.showColliders = showColliders; // debug visualization

        // Solid collider boxes collected during loading (to be fed into PhysicsEngine)
        this.solidColliderBoxes = [];

        console.log(`🏗️ ModelLoader created: roadIndex=${!!roadIndex}, showColliders=${showColliders}`);
    }

    getSolidColliderBoxes() {
        return this.solidColliderBoxes.slice();
    }

    /**
     * Load a GLB model and add it to the scene
     * @param {string} path - Path to the GLB file (relative to public/assets/models/)
     * @param {Object} options - Configuration options
     * @param {Array} options.position - [x, y, z] position
     * @param {number} options.rotation - Y-axis rotation in radians (default: 0)
     * @param {number|Array} options.scale - Uniform scale or [x, y, z] scale (default: 1)
     * @param {boolean} options.castShadow - Enable shadow casting (default: true)
     * @param {boolean} options.receiveShadow - Enable shadow receiving (default: true)
     * @param {boolean} options.noCollision - If true, do NOT add to collision manager
     * @param {number} options.colliderScale - Scale factor (0..1) to shrink collider box around model
     * @returns {Promise<THREE.Group>} The loaded model group
     */
    async load(path, options = {}) {
        const {
            position = [0, 0, 0],
            rotation = 0,
            scale = 1,
            castShadow = true,
            receiveShadow = true,
            noCollision = false,
            colliderScale = undefined
        } = options;

        try {
            // Check cache first
            let gltf;
            if (this.cache.has(path)) {
                // Clone the cached model
                const cached = this.cache.get(path);
                gltf = { scene: cached.scene.clone() };
            } else {
                // Load new model
                const fullPath = `../public/assets/models/${path}`;
                gltf = await this.loader.loadAsync(fullPath);
                // Cache the original
                this.cache.set(path, gltf);
            }

            const model = gltf.scene;

            // Set position
            model.position.set(position[0], position[1], position[2]);

            // Set rotation (Y-axis)
            model.rotation.y = rotation;

            // Set scale
            if (Array.isArray(scale)) {
                model.scale.set(scale[0], scale[1], scale[2]);
            } else {
                model.scale.setScalar(scale);
            }

            // Configure shadows and materials for proper lighting
            model.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = castShadow;
                    child.receiveShadow = receiveShadow;

                    // Ensure materials receive light properly
                    if (child.material) {
                        const materials = Array.isArray(child.material) ? child.material : [child.material];
                        materials.forEach(mat => {
                            // Make sure material can receive light
                            mat.needsUpdate = true;

                            // If it's a basic material, convert to standard for lighting
                            if (mat.type === 'MeshBasicMaterial') {
                                const standardMat = new THREE.MeshStandardMaterial({
                                    color: mat.color,
                                    map: mat.map,
                                    roughness: 0.8,
                                    metalness: 0.1
                                });
                                child.material = standardMat;
                            }

                            // Ensure proper settings for receiving light
                            if (mat.type === 'MeshStandardMaterial' || mat.type === 'MeshPhongMaterial' || mat.type === 'MeshLambertMaterial') {
                                mat.toneMapped = true;
                                mat.flatShading = false;
                            }
                        });
                    }
                }
            });

            // Add to scene
            this.scene.add(model);

             // Register road surfaces for height/minimap
             if (this.roadIndex && !noCollision) {
                  const isRoad = path.toLowerCase().includes('road') ||
                                path.toLowerCase().includes('street') ||
                                path.toLowerCase().includes('path');

                  const isCar = path.toLowerCase().includes('car');

                  if (isRoad) {
                     this.roadIndex.addRoadSurface(model, null);
                  }else if(isCar){
                      console.log("car is dynamic");
                  } else {
                     // For trees, create a custom smaller collider (trunk only)
                     const isTree = path.toLowerCase().includes('tree') || path.toLowerCase().includes('pine');
                     let customBox = null;

                     if (isTree) {
                         // Calculate model bounds
                         const modelBox = new THREE.Box3().setFromObject(model);
                         const size = new THREE.Vector3();
                         modelBox.getSize(size);
                         const center = new THREE.Vector3();
                         modelBox.getCenter(center);

                         // Create very tight box for trunk (10% of original width - just the trunk)
                         const trunkWidth = size.x * 0.10; // 10% of original width
                         const trunkDepth = size.z * 0.10; // 10% of original depth

                         customBox = new THREE.Box3(
                             new THREE.Vector3(center.x - trunkWidth/2, modelBox.min.y, center.z - trunkDepth/2),
                             new THREE.Vector3(center.x + trunkWidth/2, modelBox.max.y, center.z + trunkDepth/2)
                         );
                     }

                     // If a colliderScale is provided, compute scaled bounding box (scale around center)
                     let finalBox = customBox;
                     if (!finalBox) {
                         finalBox = new THREE.Box3().setFromObject(model);
                     }

                     if (typeof colliderScale === 'number' && colliderScale > 0 && colliderScale < 2) {
                         // Scale around center
                         const center = finalBox.getCenter(new THREE.Vector3());
                         const min = finalBox.min.clone();
                         const max = finalBox.max.clone();
                         const scaledMin = min.sub(center).multiplyScalar(colliderScale).add(center);
                         const scaledMax = max.sub(center).multiplyScalar(colliderScale).add(center);
                         finalBox = new THREE.Box3(scaledMin, scaledMax);
                     }

                    // Store solid box for PhysicsEngine static collider build
                    this.solidColliderBoxes.push(finalBox);
                 }
             }

            return model;
        } catch (error) {
            console.error(`Failed to load model: ${path}`, error);
            throw error;
        }
    }

     async loadMultiple(config) {
        // Reset solid colliders for this batch
        this.solidColliderBoxes = [];
         const promises = config.map(item =>
             this.load(item.model, {
                 position: item.position,
                 rotation: item.rotation,
                 scale: item.scale,
                 castShadow: item.castShadow,
                 receiveShadow: item.receiveShadow,
                 noCollision: item.noCollision,
                 colliderScale: item.colliderScale
             })
         );
         return Promise.all(promises);
     }

    /**
     * Generate procedural placement for models
     * Useful for trees, rocks, etc.
     * @param {string} modelPath - Path to the model
     * @param {Object} options - Generation options
     * @param {number} options.count - Number of instances to generate
     * @param {Object} options.area - {xMin, xMax, zMin, zMax} area bounds
     * @param {Function} options.filter - Optional filter function (x, z) => boolean
     * @param {Object} options.scaleRange - {min, max} scale variation (default: {min: 0.8, max: 1.2})
     * @param {boolean} options.randomRotation - Random Y rotation (default: true)
     * @returns {Promise<Array>} Array of generated models
     */
    async generateProceduralPlacement(modelPath, options = {}) {
        const {
            count = 10,
            area = { xMin: -100, xMax: 100, zMin: -100, zMax: 100 },
            filter = null,
            scaleRange = { min: 0.8, max: 1.2 },
            randomRotation = true,
            castShadow = true,
            receiveShadow = true
        } = options;

        const configs = [];
        let attempts = 0;
        const maxAttempts = count * 10; // Prevent infinite loops

        while (configs.length < count && attempts < maxAttempts) {
            attempts++;

            const x = THREE.MathUtils.randFloat(area.xMin, area.xMax);
            const z = THREE.MathUtils.randFloat(area.zMin, area.zMax);

            // Apply filter if provided
            if (filter && !filter(x, z)) {
                continue;
            }

            const scaleValue = THREE.MathUtils.randFloat(scaleRange.min, scaleRange.max);
            const rotationValue = randomRotation ? Math.random() * Math.PI * 2 : 0;

            configs.push({
                model: modelPath,
                position: [x, 0, z],
                rotation: rotationValue,
                scale: scaleValue,
                castShadow,
                receiveShadow
            });
        }

        return this.loadMultiple(configs);
    }

    /**
     * Clear cache and optionally remove all loaded models from scene
     * @param {boolean} removeFromScene - Whether to remove models from scene
     */
    clear(removeFromScene = false) {
        if (removeFromScene) {
            // Remove all models added by this loader (you'd need to track them)
            console.warn('Remove from scene not fully implemented - manually remove if needed');
        }
        this.cache.clear();
    }
}

import * as THREE from "three";
import Truck from "../vehichle/Truck.js";
import ModelLoader from "./ModelLoader.js";
import PhysicsEngine from "../core/PhysicsEngine.js";
import { mapObjects, proceduralConfig } from "./MapConfig.js";
import DayNightCycle2 from "./DayNightCycle2.js";
import Minimap from "../ui/Minimap.js";
import Mountains from "./objects/Mountains.js";
import { createGrassTexture, createGrassNormal } from "./objects/Grass.js";
import PlayerProgress from "../gameplay/PlayerProgress.js";
import MissionManager from "../gameplay/MissionManager.js";
import { pickupLocations, dropLocations } from "./MapConfig.js";
import MissionsMenu from "../ui/MissionsMenu.js";
import ProgressionMenu from "../ui/ProgressionMenu.js";
import Lamp from "./objects/Lamp.js";
import ParkingLot from "./objects/ParkingLot.js";
import SoundManager from "../core/SoundManager.js";
import HUD from "../ui/HUD.js";
import CollisionOverlay from "../ui/CollisionOverlay.js";
import MissionUI from "../ui/MissionUI.js";
import GameOverOverlay from "../ui/GameOverOverlay.js";
import MenuButtons from "../ui/MenuButtons.js";
import RoadIndex from "./objects/RoadIndex.js";
import PauseMenu from "../ui/PauseMenu.js";
import HowToPlayMenu from "../ui/HowToPlayMenu.js";
import SoundOptionsMenu from "../ui/SoundOptionsMenu.js";

const GRID_POSITIONS = [-144, -72, 0, 72, 144];
let BLOCK_MARGIN = 0; // default margin from road edge (can be tuned via window.setBlockMargin)
let MAX_GROUP_UPSCALE = 2.0; // allow groups to grow further to fill full block
let MIN_GROUP_DOWNSCALE = 0.4; // safety floor to avoid disappearing if models are huge
let GROUP_TARGET_FILL = 0.999; // scale groups to ~99.9% of inner block size when possible
const GROUND_Y = 0; // base plane height
const GROUP_Y_OFFSETS = {
    // Gas_Station: -2.5, // removed (gas station grouping disabled)
    Parking_Lot: 0.0
};

function snapToBlockCenter(value) {
    // Find the grid bracket [a,b] such that a <= value <= b and return (a+b)/2
    let a = null, b = null;
    for (let i = 0; i < GRID_POSITIONS.length - 1; i++) {
        const p = GRID_POSITIONS[i], q = GRID_POSITIONS[i + 1];
        if ((value >= p && value <= q) || (value >= q && value <= p)) {
            a = p; b = q; break;
        }
    }
    if (a === null) return value; // outside grid, do not move
    return (a + b) / 2;
}

function findCellBounds(value) {
    for (let i = 0; i < GRID_POSITIONS.length - 1; i++) {
        const min = GRID_POSITIONS[i];
        const max = GRID_POSITIONS[i + 1];
        if (value >= min && value <= max) return { min, max, idx: i };
    }
    return null;
}

function clampToBlock(value, padding = 8) {
    // Keep inside the interior of a block (away from road bounds) with given padding in world units
    const b = findCellBounds(value);
    if (!b) return value;
    return Math.min(b.max - padding, Math.max(b.min + padding, value));
}

function getGroupKeyFromModelName(modelName) {
    const lower = modelName.toLowerCase();
    // NOTE: gas station grouping disabled (was used for a composite gas station).
    // If we ever add a new composite area, add it explicitly here.
    // if (lower.startsWith('gas_station')) return 'Gas_Station';
    if (lower.startsWith('parking_lot')) return 'Parking_Lot';
    return null;
}

// Helper: compute inner block bounds from road colliders (placed here so it's available before World is defined)
function getInnerBlockBoundsFromRoads(roadIndex, cx, cz, margin = BLOCK_MARGIN) {
    if (!roadIndex || !roadIndex.roadSurfaces?.length) return null;
    const roads = roadIndex.roadSurfaces;
    const tol = 6.0; // tolerance to allow sidewalk/edge overlaps

    let left = null;  // candidate with greatest max.x <= cx
    let right = null; // candidate with smallest min.x >= cx
    let back = null;  // candidate with greatest max.z <= cz
    let front = null; // candidate with smallest min.z >= cz

    for (const r of roads) {
        const b = r.box;
        if (!b) continue;
        // left candidate
        if (b.max.x <= cx && cz >= (b.min.z - tol) && cz <= (b.max.z + tol)) {
            if (!left || b.max.x > left.maxX) left = { maxX: b.max.x };
        }
        // right candidate
        if (b.min.x >= cx && cz >= (b.min.z - tol) && cz <= (b.max.z + tol)) {
            if (!right || b.min.x < right.minX) right = { minX: b.min.x };
        }
        // back candidate
        if (b.max.z <= cz && cx >= (b.min.x - tol) && cx <= (b.max.x + tol)) {
            if (!back || b.max.z > back.maxZ) back = { maxZ: b.max.z };
        }
        // front candidate
        if (b.min.z >= cz && cx >= (b.min.x - tol) && cx <= (b.max.x + tol)) {
            if (!front || b.min.z < front.minZ) front = { minZ: b.min.z };
        }
    }

    if (!left || !right || !back || !front) return null;

    return {
        xMin: left.maxX + margin,
        xMax: right.minX - margin,
        zMin: back.maxZ + margin,
        zMax: front.minZ - margin
    };
}

export default class World {
    constructor(scene, camera, canvas, renderer) {
        this.scene = scene;
        this.camera = camera;
        this.canvas = canvas || document.body;
        // renderer passed in used locally where needed; do not store it on this if unused

        // First-person state (must exist before any listeners reference it)
        this.fp = {
            enabled: false,
            locked: false,
            yaw: 0,
            pitch: 0,
            sens: 0.0025,
            pitchLimit: Math.PI * 0.45
        };

        // Suppress extremely noisy camera clamp spam logs in console
        if (typeof window !== 'undefined' && !window.__consoleClampFilterInstalled) {
            window.__consoleClampFilterInstalled = true;
            const origLog = console.log.bind(console);
            console.log = (...a) => {
                try {
                    if (a && a.length) {
                        const s = String(a[0]);
                        if (s.includes('clamped: depth=') && s.includes('minDist=-100')) return;
                    }
                } catch (_) {
                }
                origLog(...a);
             };
         }

        // Truck starting position (edit these values to play with spawn)
        this.truckStartPos = new THREE.Vector3(15, 0, 0); // X, Y, Z in world units

        // === PHYSICS ENGINE (cannon-es backend) ===
        this.physics = new PhysicsEngine({useCannon: true, scene: this.scene, debugHelpersEnabled: false});
        window.physics = this.physics; // debug handle
        window.world = this; // debug handle

        // === ROAD INDEX (height queries + minimap AABBs) ===
        this.roadIndex = new RoadIndex();
        this.showColliders = false; // collider visualization disabled

        // === MODEL LOADER ===
        this.modelLoader = new ModelLoader(this.scene, this.roadIndex, this.showColliders);
        // Runtime tweak for block margin
        window.setBlockMargin = (n = 0) => {
            BLOCK_MARGIN = Math.max(0, Number(n) || 0);
        };
        window.setGroupUpscale = (n = 2.0) => {
            MAX_GROUP_UPSCALE = Math.max(1, Number(n) || 1);
        };
        window.setGroupDownscaleFloor = (n = 0.4) => {
            MIN_GROUP_DOWNSCALE = Math.max(0.1, Number(n) || 0.1);
        };
        window.setGroupTargetFill = (n = 0.999) => {
            GROUP_TARGET_FILL = THREE.MathUtils.clamp(Number(n) || 0.999, 0.8, 0.9999);
        };
        // Runtime tweak for Y offsets per group type, applied immediately
        window.setGroupYOffset = (type = 'Parking_Lot', y = 0.0) => {
            if (!['Parking_Lot'].includes(type)) {
                console.warn('Unknown group type. Use Parking_Lot');
                return;
            }
            GROUP_Y_OFFSETS[type] = Number(y) || 0;
            console.log(`GROUP_Y_OFFSETS[${type}] =`, GROUP_Y_OFFSETS[type]);
            this.applyGroupYOffsets();
        };

        // === GROUND ===
        // Pass renderer's maxAnisotropy if available to the texture generator
        const rendererAniso = (renderer && renderer.capabilities && typeof renderer.capabilities.getMaxAnisotropy === 'function') ? renderer.capabilities.getMaxAnisotropy() : 4;
        const groundTex = createGrassTexture(256, rendererAniso);
        groundTex.anisotropy = Math.min(8, rendererAniso || 4);
        const normalTex = createGrassNormal(256);
        normalTex.anisotropy = Math.min(8, rendererAniso || 4);
        const baseColor = new THREE.Color(0x6fa84a); // desaturated green
        const mat = new THREE.MeshStandardMaterial({
            color: baseColor,
            map: groundTex,
            normalMap: normalTex,
            normalScale: new THREE.Vector2(0.35, 0.35),
            roughness: 0.95,
            metalness: 0.0,
        });
        const geo = new THREE.PlaneGeometry(500, 500);
        this.ground = new THREE.Mesh(geo, mat);
        this.ground.rotation.x = -Math.PI / 2;
        this.ground.receiveShadow = true;
        this.scene.add(this.ground);

        // Add ground surface collider (entire play area at Y=0)
        const groundBox = new THREE.Box3(
            new THREE.Vector3(-1000, 0, -1000),
            new THREE.Vector3(1000, 0.01, 1000)  // Very thin box at ground level
        );
        this.roadIndex.addRoadSurface(this.ground, groundBox);

        // === MOUNTAINS / BACKGROUND ===
        this._mountainParams = {
            innerRadius: 260,
            outerRadius: 480,
            maxHeight: 120,
            resolution: 192,
            noiseScale: 0.008,
            octaves: 5
        };
        this.mountains = new Mountains(this.scene, {rendererAniso, params: this._mountainParams});
        this.mountains.create();

        // Keep existing dev helpers
        window.setMountainParams = (params) => {
            Object.assign(this._mountainParams, params || {});
            this.mountains?.recreate(this._mountainParams);
        };
        window.toggleMountains = (v) => {
            const next = typeof v === 'boolean' ? v : !this.mountains?.visible;
            this.mountains?.setVisible(next);
        };

        const groundHalf = 250;
        const gap = 8;
        const thickness = 40;
        const wallHeight = 200;
        const invisibleMat = new THREE.MeshBasicMaterial({color: 0x000000, transparent: true, opacity: 0.0});

        const createBoundaryWall = (x, y, z, sx, sy, sz, name) => {
            const geom = new THREE.BoxGeometry(sx, sy, sz);
            const mesh = new THREE.Mesh(geom, invisibleMat);
            mesh.position.set(x, y, z);
            mesh.name = name;
            mesh.visible = false; // keep invisible
            this.scene.add(mesh);
             return mesh;
         };

        // Left wall (negative X)
        createBoundaryWall(-(groundHalf + gap + thickness * 0.5), wallHeight * 0.5 - 1.0, 0, thickness, wallHeight, groundHalf * 2 + thickness * 2, 'Boundary_Left');
        // Right wall (positive X)
        createBoundaryWall((groundHalf + gap + thickness * 0.5), wallHeight * 0.5 - 1.0, 0, thickness, wallHeight, groundHalf * 2 + thickness * 2, 'Boundary_Right');
        // Back wall (negative Z)
        createBoundaryWall(0, wallHeight * 0.5 - 1.0, -(groundHalf + gap + thickness * 0.5), groundHalf * 2 + thickness * 2, wallHeight, thickness, 'Boundary_Back');
        // Front wall (positive Z)
        createBoundaryWall(0, wallHeight * 0.5 - 1.0, (groundHalf + gap + thickness * 0.5), groundHalf * 2 + thickness * 2, wallHeight, thickness, 'Boundary_Front');


        this.truck = new Truck(this.scene, this.roadIndex);
        this._applyTruckStartPosition();
        try {
            this.physics.attachVehicleBody(this.truck, {mass: Math.max(1200, this.truck.getEffectiveMass?.() || 8000)});
        } catch {
        }

        // Expose a quick helper in the browser to tweak start position live
        window.setTruckStartPosition = (x = 0, y = 0, z = 0) => {
            this.truckStartPos.set(x, y, z);
            this._applyTruckStartPosition();
        };
        // === DAY/NIGHT CYCLE v2 (simple darkness overlay approach) ===
        // Start at midday by default so the world loads in daylight (avoids immediate darkness overlay)
        this.dayNight = new DayNightCycle2(this.scene, this.camera, {
            startTime: 12,  // midday
            speed: 0.02     // 0.02 hours per second (slower cycle)
        });

        // Expose helper to set time quickly from console: window.setTimeOfDay(hour)
        window.setTimeOfDay = (h = 12) => {
            if (this.dayNight && typeof this.dayNight.setTime === 'function') {
                this.dayNight.setTime(Number(h) || 0);
            }
        };

        // === SOUND MANAGER ===
        this.soundManager = new SoundManager({
            enabled: true,
            masterVolume: 0.5
        });
        // Start sounds on first user interaction (click anywhere)
        const startSounds = () => {
            this.soundManager.start();
            document.removeEventListener('click', startSounds);
            document.removeEventListener('keydown', startSounds);
        };
        document.addEventListener('click', startSounds);
        document.addEventListener('keydown', startSounds);

        // Keybind to toggle sound: P key
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyP') {
                this.soundManager.setEnabled(!this.soundManager.enabled);
            }
        });

        // === UI ===
        this.hud = new HUD();
        this.hud.mount();
        this.missionUI = new MissionUI();
        this.collisionOverlayUI = new CollisionOverlay({zIndex: 999, maxAlpha: 0.3, decay: 5});
        this.collisionOverlayUI.mount();

        // === MINIMAP ===
        this.minimap = new Minimap(this.scene, this.camera, this.truck, {
            size: 200,
            zoom: 1.2, // more zoomed-in than before (was 2.0)
            widthMultiplier: 1.8,
            aabbInflate: 1.35,
            intersectionSizePx: 30
        });

        // === CAMERA CONTROL STATE ===
        this.cam = {
            dist: 11,
            minDist: 5,
            maxDist: 40,
            yawOffset: 0,
            pitch: THREE.MathUtils.degToRad(18),
            minPitch: THREE.MathUtils.degToRad(2),  // Allow almost ground level
            maxPitch: THREE.MathUtils.degToRad(89), // Allow almost top-down view
            smooth: 0.3,
            dragging: false,
            lastX: 0,
            lastY: 0,
            sensX: 0.005,
            sensY: 0.004,
            autoCenter: false,
            autoCenterSpeed: 0.6,
        };

        this.camera.position.set(0, 6, -this.cam.dist);
        this.camera.lookAt(new THREE.Vector3(0, 1.5, 0));

        // === MOUSE CONTROLS ===
        this._onPointerDown = (e) => {
            this.cam.dragging = true;
            this.cam.lastX = e.clientX;
            this.cam.lastY = e.clientY;
            this.canvas.setPointerCapture?.(e.pointerId);
        };
        this._onPointerMove = (e) => {
            if (!this.cam.dragging) return;
            const dx = e.clientX - this.cam.lastX;
            const dy = e.clientY - this.cam.lastY;
            this.cam.lastX = e.clientX;
            this.cam.lastY = e.clientY;
            this.cam.yawOffset -= dx * this.cam.sensX;
            this.cam.pitch += dy * this.cam.sensY;
            this.cam.pitch = THREE.MathUtils.clamp(this.cam.pitch, this.cam.minPitch, this.cam.maxPitch);
        };
        this._onPointerUp = (e) => {
            this.cam.dragging = false;
            this.canvas.releasePointerCapture?.(e.pointerId);
        };
        this._onWheel = (e) => {
            e.preventDefault();
            const delta = Math.sign(e.deltaY);
            const factor = 1 + 0.12 * delta;
            this.cam.dist = THREE.MathUtils.clamp(this.cam.dist * factor, this.cam.minDist, this.cam.maxDist);
        };

        this.canvas.addEventListener("pointerdown", this._onPointerDown);
        window.addEventListener("pointermove", this._onPointerMove, {passive: true});
        window.addEventListener("pointerup", this._onPointerUp, {passive: true});
        this.canvas.addEventListener("wheel", this._onWheel, {passive: false});
        this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());

        this._onPointerLockChange = () => {
            if (!this.fp) return;
            this.fp.locked = document.pointerLockElement === this.canvas;
        };
        this._onMouseMoveFP = (e) => {
            if (!this.fp || !this.fp.enabled || !this.fp.locked) return;
            const dx = e.movementX || e.mozMovementX || e.webkitMovementX || 0;
            const dy = e.movementY || e.mozMovementY || e.webkitMovementY || 0;
            this.fp.yaw -= dx * this.fp.sens;
            this.fp.pitch -= dy * this.fp.sens;
            this.fp.pitch = Math.max(-this.fp.pitchLimit, Math.min(this.fp.pitchLimit, this.fp.pitch));
            // apply to camera mount rotation
            const mount = this.truck?.getCameraMount();
            if (mount) {
                mount.rotation.y = this.fp.yaw;
                mount.rotation.x = this.fp.pitch;
            }
        };
        document.addEventListener('pointerlockchange', this._onPointerLockChange);
        window.addEventListener('mousemove', this._onMouseMoveFP, {passive: true});

        // toggle first-person on key press V
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyV') {
                this.setFirstPerson(!(this.fp && this.fp.enabled));
            }
            if (e.code === 'KeyN' && this.dayNight) {
                this.dayNight.setTime(this.dayNight.time - 1);
            }
            if (e.code === 'KeyM' && this.dayNight) {
                this.dayNight.setTime(this.dayNight.time + 1);
            }
        });

        // Add key controls for minimap zoom: [ to zoom in (smaller), ] to zoom out (larger)
        window.addEventListener('keydown', (e) => {
            if (!this.minimap) return;
            if (e.code === 'BracketLeft') {
                this.minimap.setZoom(this.minimap.zoom * 0.9);
            }
            if (e.code === 'BracketRight') {
                this.minimap.setZoom(this.minimap.zoom / 0.9);
            }
        });

        // === LOAD MAP OBJECTS ===
        // Note: async loading is awaited via this.ready
        this._mapLoadPromise = this.loadMapObjects();

        // === PROGRESSION & MISSIONS ===
        this.progress = new PlayerProgress();
        this.progress.money = 1000; // Starting money for testing
        this.missions = new MissionManager(this.scene, {
            pickupLocations: pickupLocations,
            dropLocations: dropLocations
        });
        this.progress.applyTruckUpgrades(this.truck);
        this.missions.regenerateList(this.progress.level);
        this.missionsMenu = new MissionsMenu(
            () => ({
                list: this.missions.missions,
                current: this.missions.current,
                level: this.progress.level,
                truckPos: this.truck?.model?.position,
                stage: this.missions.current?.stage || null
            }),
            (index) => this.missions.accept(index),
            () => this.missions.cancelActive(this.progress)
        );
        this.menuButtons = new MenuButtons({
            onMissions: () => this.missionsMenu.show(),
            onUpgrades: () => this.progressionMenu.show()
        });
        this.menuButtons.mount();

        // Auto-open missions menu on first mission (optional)
        setTimeout(() => this.missionsMenu.show(), 500);
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyM') {
                this.missionsMenu.show();
            }
        });

        // === PROGRESSION MENU ===
        this.progressionMenu = new ProgressionMenu(
            () => {
                const s = this.progress.getStats();
                // Enrich with runtime truck status for better UX in the upgrades menu
                try {
                    if (this.truck) {
                        s.fuelL = this.truck.fuelL;
                        s.fuelCapacityL = this.truck.fuelCapacityL;
                    }
                } catch {}
                return s;
            },
            (key) => {
                if (key === 'pneuRepairOneOff') {
                    const cost = 400;
                    if (!this.progress) return false;
                    if (this.progress.money < cost) return false;
                    this.progress.money -= cost;
                    try {
                        if (this.truck) this.truck.pneuHealth = [100,100,100,100];
                        const el = document.createElement('div');
                        el.style.position = 'fixed'; el.style.top = '70px'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)';
                        el.style.background = 'rgba(0,0,0,0.85)'; el.style.color = '#00ff00'; el.style.padding = '8px 12px';
                        el.style.border = '2px solid #00ff00'; el.style.borderRadius = '8px'; el.style.fontFamily = 'monospace'; el.style.zIndex = '10050';
                        el.textContent = `Tyres repaired ($${cost})`;
                        document.body.appendChild(el);
                        setTimeout(() => { try { el.parentElement && el.parentElement.removeChild(el); } catch{} }, 3000);
                        return true;
                    } catch (e) { console.warn('pneuRepairOneOff failed', e); return false; }
                }

                if (key === 'refuel') {
                    const cost = this.progress?._categoryPricing?.('refuel') ?? 250;
                    if (!this.progress) return false;
                    if (this.progress.money < cost) return false;
                    // If no truck yet, still allow purchase (banked), but normally truck exists.
                    if (this.truck && typeof this.truck.fuelCapacityL === 'number' && typeof this.truck.fuelL === 'number') {
                        if (this.truck.fuelL >= this.truck.fuelCapacityL - 0.01) return false;
                    }
                    this.progress.money -= cost;
                    try {
                        if (this.truck) {
                            this.truck.fuelL = this.truck.fuelCapacityL;
                            this.truck.engineOn = true;
                        }
                        const el = document.createElement('div');
                        el.style.position = 'fixed'; el.style.top = '70px'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)';
                        el.style.background = 'rgba(0,0,0,0.85)'; el.style.color = '#00ff00'; el.style.padding = '8px 12px';
                        el.style.border = '2px solid #00ff00'; el.style.borderRadius = '8px'; el.style.fontFamily = 'monospace'; el.style.zIndex = '10050';
                        el.textContent = `Refueled ($${cost})`;
                        document.body.appendChild(el);
                        setTimeout(() => { try { el.parentElement && el.parentElement.removeChild(el); } catch{} }, 2500);
                        return true;
                    } catch (e) {
                        console.warn('refuel purchase failed', e);
                        return false;
                    }
                }

                if (!this.progress.canPurchase(key)) return false;
                const ok = this.progress.purchaseUpgrade(key);
                if (!ok) return false;
                 if (key === 'pneuRepair') {
                     try {
                         if (this.truck) {
                             this.truck.pneuHealth = [100,100,100,100];
                             // small confirmation toast
                             const el = document.createElement('div');
                             el.style.position = 'fixed'; el.style.top = '70px'; el.style.left = '50%'; el.style.transform = 'translateX(-50%)';
                             el.style.background = 'rgba(0,0,0,0.8)'; el.style.color = '#00ff00'; el.style.padding = '8px 12px';
                             el.style.border = '2px solid #00ff00'; el.style.borderRadius = '8px'; el.style.fontFamily = 'monospace'; el.style.zIndex = '10050';
                             el.textContent = 'Tyres repaired'; document.body.appendChild(el);
                             setTimeout(() => { try { el.parentElement && el.parentElement.removeChild(el); } catch{} }, 3000);
                         }
                     } catch (e) { console.warn('pneuRepair handling failed', e); }
                     return true;
                 }
                 this.progress.applyTruckUpgrades(this.truck);
                 return true;
             }
        );
        window.addEventListener('keydown', (e) => {
            if (e.code === 'KeyU') {
                this.progressionMenu.show();
            }
        });

        // --- DEBUG --- //
        this._unlitHidden = false; // track if unlit debug visuals are hidden (night)

        // Game over overlay UI
        this.gameOverUI = new GameOverOverlay({
            getStats: () => ({money: this.progress?.money || 0, level: this.progress?.level || 1}),
            onRetry: () => {
                // Full restart: dispose everything and go back to main menu
                try {
                    if (typeof window.restartGame === 'function') {
                        window.restartGame();
                        return;
                    }
                } catch (e) {
                    console.warn('window.restartGame failed', e);
                }

                // Fallback: old behavior
                try {
                    this._destroyWorldForRestart();
                } catch (e) {
                    console.warn('Restart cleanup failed', e);
                }
                this._hideGameOver();
                if (window.mainMenu) window.mainMenu.show();
                else location.reload();
            },
            onMainMenu: () => {
                try {
                    if (typeof window.restartGame === 'function') {
                        window.restartGame();
                        return;
                    }
                } catch (e) {
                    console.warn('window.restartGame failed', e);
                }

                try {
                    this._destroyWorldForRestart();
                } catch (e) {
                    console.warn('Menu cleanup failed', e);
                }
                this._hideGameOver();
                if (window.mainMenu) window.mainMenu.show();
                else location.reload();
            }
        });

        // Keep references to placed group members for runtime Y offset adjustments
        this.groupsOnMap = {
            Parking_Lot: []
        };

        // === PARKING LOT LOGICAL INSTANCE ===
        this.parkingLots = [];

        // Create parking lot instance
        this.parkingLots.push(new ParkingLot(this.scene, this.roadIndex, {
            position: [-23, 0, 23],
            rotationY: 0,
            scale: 11.5,
            showColliders: this.showColliders,
            physics: this.physics
        }));

        // Load & integrate physics
        this._parkingLotLoadPromise = (async () => {
            for (const lot of this.parkingLots) {
                try {
                    await lot.load();
                } catch (e) {
                    console.warn('ParkingLot load failed', e);
                }
            }
        })();

        // World async readiness hook (used by loading screen)
        this.ready = this._initAsync();
    }

    async _initAsync() {
        try {
            // Wait until constructor sets the promises (next microtask)
            await Promise.resolve();
            await Promise.all([
                this._mapLoadPromise,
                this._parkingLotLoadPromise
            ].filter(Boolean));
        } catch (e) {
            // Don't hard-fail startup if a single asset fails; log and continue.
            console.warn('World async init had errors:', e);
        }
        return true;
    }

    async loadMapObjects() {
        try {
            const prepped = mapObjects.filter(cfg => !ParkingLot.isParkingLotConfig(cfg)).map(cfg => {
                if (cfg && cfg.snapToGrid && Array.isArray(cfg.position)) {
                    const [x, y, z] = cfg.position;
                    const nx = snapToBlockCenter(x);
                    const nz = snapToBlockCenter(z);
                    const ny = (typeof y === 'number') ? y : 0;
                    return {...cfg, position: [nx, ny, nz]};
                }
                return cfg;
            });

            // Load static objects from config (optionally snapped)
            const loaded = await this.modelLoader.loadMultiple(prepped);

            // Collect solid collider boxes from the loader and feed them into physics
            const solidBoxes = this.modelLoader.getSolidColliderBoxes?.() || [];

            // Build groups for complex areas (gas station, parking lot) to place them as a unit
            const groups = new Map(); // key -> { indices: number[], models: Object3D[], cfgs: any[] }
            for (let i = 0; i < prepped.length; i++) {
                const cfg = prepped[i];
                const model = loaded[i];
                if (!cfg || !cfg.model || !model) continue;
                const key = getGroupKeyFromModelName(cfg.model);
                if (key) {
                    if (!groups.has(key)) groups.set(key, {indices: [], models: [], cfgs: []});
                    const g = groups.get(key);
                    g.indices.push(i);
                    g.models.push(model);
                    g.cfgs.push(cfg);
                }
            }

            // Helper to move a group inside the block bounded by 4 intersections
            const placeGroupInsideBlock = (g) => {
                if (!g.models.length) return;
                let box = new THREE.Box3();
                g.models.forEach(m => box.union(new THREE.Box3().setFromObject(m)));
                let center = box.getCenter(new THREE.Vector3());
                let size = box.getSize(new THREE.Vector3());
                const groupType = getGroupKeyFromModelName(g.cfgs[0]?.model || '');
                const yOffset = GROUP_Y_OFFSETS[groupType] ?? 0;

                const inner = getInnerBlockBoundsFromRoads(this.roadIndex, center.x, center.z, BLOCK_MARGIN);
                let xMin, xMax, zMin, zMax;
                if (inner) {
                    ({xMin, xMax, zMin, zMax} = inner);
                } else {
                    const cellX = findCellBounds(center.x);
                    const cellZ = findCellBounds(center.z);
                    if (!cellX || !cellZ) return; // outside grid
                    xMin = cellX.min + BLOCK_MARGIN;
                    xMax = cellX.max - BLOCK_MARGIN;
                    zMin = cellZ.min + BLOCK_MARGIN;
                    zMax = cellZ.max - BLOCK_MARGIN;
                }

                const innerW = Math.max(0, xMax - xMin);
                const innerD = Math.max(0, zMax - zMin);

                const sNeededX = innerW / size.x;
                const sNeededZ = innerD / size.z;
                let sFit = Math.min(sNeededX, sNeededZ) * GROUP_TARGET_FILL;
                const s = THREE.MathUtils.clamp(sFit, MIN_GROUP_DOWNSCALE, MAX_GROUP_UPSCALE);
                if (Math.abs(s - 1) > 0.001) {
                    g.models.forEach(m => {
                        if (m.scale && m.scale.isVector3) m.scale.multiplyScalar(s);
                    });
                    box = new THREE.Box3();
                    g.models.forEach(m => box.union(new THREE.Box3().setFromObject(m)));
                    center = box.getCenter(new THREE.Vector3());
                    size = box.getSize(new THREE.Vector3());
                }

                const halfW = size.x * 0.5;
                const halfD = size.z * 0.5;

                const centerX = (xMin + xMax) * 0.5;
                const centerZ = (zMin + zMax) * 0.5;
                let desiredX = THREE.MathUtils.clamp(centerX, xMin + halfW, xMax - halfW);
                let desiredZ = THREE.MathUtils.clamp(centerZ, zMin + halfD, zMax - halfD);
                const dx = desiredX - center.x;
                const dz = desiredZ - center.z;

                g.models.forEach(m => {
                    if (dx || dz) {
                        m.position.x += dx;
                        m.position.z += dz;
                    }
                    m.position.y = GROUND_Y + yOffset;
                    if (groupType) {
                        this.groupsOnMap[groupType]?.push(m);
                    }
                });
            };

            groups.forEach(placeGroupInsideBlock);

            for (let i = 0; i < prepped.length; i++) {
                const cfg = prepped[i];
                const model = loaded[i];
                if (!model || !cfg?.snapToGrid) continue;
                const key = cfg.model ? getGroupKeyFromModelName(cfg.model) : null;
                if (key && groups.has(key) && groups.get(key).indices.includes(i)) continue;

                const [x, , z] = cfg.position; // skip y (unused)
                const nx = clampToBlock(x, BLOCK_MARGIN);
                const nz = clampToBlock(z, BLOCK_MARGIN);
                model.position.set(nx, GROUND_Y, nz);
            }

            this.lamps = [];
            this.staticObjects = []; // Store all static objects for render distance culling
            let lampCount = 0;
            for (let i = 0; i < prepped.length; i++) {
                const cfg = prepped[i];
                const model = loaded[i];
                if (!cfg || !cfg.model) continue;

                if (model) {
                    model.frustumCulled = true;
                    this.staticObjects.push(model);
                }

                const name = cfg.model.toLowerCase();
                if (name.includes('lamp') || name.includes('street_lamp') || name.includes('parking_lot_lamp')) {
                    lampCount++;
                    const lamp = new Lamp(cfg, this.scene, this.dayNight, this.physics);
                    if (model) lamp.attachModel(model);
                    this.lamps.push(lamp);
                }

                const isCar = (name.includes('parking_lot_car') || name.includes('gas_station_car') || name.includes('car_old_truck') || name.includes('tractor_car') || name.includes('schoolbus'));
                if (isCar && this.physics && model) {
                    try {
                        this.physics.addDynamicObject(model, {
                            type: 'car',
                            mass: 1200,
                            colliderScaleX: 2,
                            colliderScaleZ: 1,
                            colliderHeightScale: 1.0,
                            friction: 0.9,
                            restitution: 0.05
                        });
                    } catch (e) {
                        console.warn('Car physics add failed:', e);
                    }
                }
            }

            if (proceduralConfig.trees) {

                const treeModels = proceduralConfig.trees.models;
                for (const treeModel of treeModels) {
                    const count = Math.floor(proceduralConfig.trees.count / treeModels.length);

                    const checkCollisionFree = (x, z, minDistance = 12) => {
                         const safetyMargin = 5; // Additional safety distance

                        if (this.roadIndex && this.roadIndex.roadSurfaces) {
                            for (const road of this.roadIndex.roadSurfaces) {
                                if (!road || !road.box) continue;
                                const roadBox = road.box;

                                const boxSize = roadBox.max.x - roadBox.min.x;
                                if (boxSize > 500) continue; // Ground plane is 2000x2000

                                const margin = 3;
                                if (x >= roadBox.min.x - margin && x <= roadBox.max.x + margin &&
                                    z >= roadBox.min.z - margin && z <= roadBox.max.z + margin) {
                                    return false; // Position is on a road
                                }
                            }
                        }

                        for (const obj of this.staticObjects) {
                            if (!obj) continue;
                            
                            const objBox = new THREE.Box3().setFromObject(obj);
                            
                            if (!objBox || !isFinite(objBox.min.x)) continue;

                            const expandedBox = objBox.clone();
                            expandedBox.min.x -= (minDistance + safetyMargin);
                            expandedBox.max.x += (minDistance + safetyMargin);
                            expandedBox.min.z -= (minDistance + safetyMargin);
                            expandedBox.max.z += (minDistance + safetyMargin);
                            
                            if (x >= expandedBox.min.x && x <= expandedBox.max.x &&
                                z >= expandedBox.min.z && z <= expandedBox.max.z) {
                                return false;
                            }
                        }
                        
                        return true;
                    };
                    
                    const generated = await this.modelLoader.generateProceduralPlacement(treeModel, {
                        count,
                        area: proceduralConfig.trees.area,
                        scaleRange: proceduralConfig.trees.scaleRange,
                        filter: (x, z) => {
                            if (proceduralConfig.trees.filter && !proceduralConfig.trees.filter(x, z)) {
                                return false;
                            }
                            return checkCollisionFree(x, z);
                        }
                    });

                    if (generated && Array.isArray(generated)) {
                        for (const gm of generated) {
                            if (!gm) continue;
                            gm.position.y = GROUND_Y;
                            this.staticObjects.push(gm);
                        }
                    } else {
                        console.warn(`   ⚠️ Failed to generate ${treeModel} - returned:`, generated);
                    }
                }
            }

            if (this.physics) {
                try {
                    this.physics.buildStaticFromBoxes(solidBoxes);
                 } catch (e) {
                     console.warn('Physics static build failed:', e);
                 }
             }

            if (this.minimap) {
                this.minimap.scanForRoads(this.roadIndex);
            }

            this.applyGroupYOffsets();
        } catch (error) {
            console.error('Error loading map objects:', error);
            if (this.minimap && !this.minimap.canvas?.parentElement) {
                this.minimap.createMinimapOverlay?.();
            }
        }
    }

    applyGroupYOffsets() {
        try {
            ['Parking_Lot'].forEach(type => {
                const arr = this.groupsOnMap[type];
                if (!arr || !arr.length) return;
                const y = GROUND_Y + (GROUP_Y_OFFSETS[type] ?? 0);
                arr.forEach(m => {
                    m.position.y = y;
                    // no-op: RoadIndex doesn't track solids
                });
            });
        } catch (e) {
            console.warn('applyGroupYOffsets error:', e);
        }
    }

    _showCollisionEffect() {
        this.collisionOverlayUI?.trigger();
    }

    setFirstPerson(enabled) {
        if (enabled === this.fp.enabled) return;
        this.fp.enabled = enabled;
        const mount = this.truck?.getCameraMount();
        if (enabled) {
            if (!mount) {
                console.warn('First-person: camera mount not ready yet');
                return;
            }
            this._prevCameraParent = this.camera.parent || null;
            this._prevCameraPos = this.camera.position.clone();
            this._prevCameraQuat = this.camera.quaternion.clone();

            mount.add(this.camera);
            const offset = mount.userData.defaultCameraOffset || new THREE.Vector3(0, 0, 0);
            this.camera.position.copy(offset);

            // Face forward in mount local space (fixes backward FP view)
            this.camera.rotation.set(0, Math.PI, 0);

            this.camera.near = 0.03;
            this.camera.updateProjectionMatrix();

            this.canvas.requestPointerLock?.();
        } else {
            document.exitPointerLock?.();
            try {
                if (this._prevCameraParent) this._prevCameraParent.add(this.camera); else this.scene.add(this.camera);
            } catch (e) {
                this.scene.add(this.camera);
            }
            if (this._prevCameraPos) this.camera.position.copy(this._prevCameraPos);
            if (this._prevCameraQuat) this.camera.quaternion.copy(this._prevCameraQuat);
            this.camera.near = 0.1;
            this.camera.updateProjectionMatrix();
            if (mount) {
                mount.rotation.x = 0;
                mount.rotation.y = 0;
            }
        }
    }

    _applyTruckStartPosition() {
        if (this.truck) {
            if (this.truck.position) {
                this.truck.position.copy(this.truckStartPos);
            }
            if (this.truck.model) {
                this.truck.model.position.copy(this.truckStartPos);
            }
        }
    }

    // === PAUSE MENU / IN-GAME OPTIONS ===
    _ensurePauseUI() {
        if (!this.howToPlayMenu) {
            this.howToPlayMenu = new HowToPlayMenu({
                onBack: () => {
                    this.pauseMenu?.show();
                }
            });
        }

        if (!this.soundOptionsMenu) {
            this.soundOptionsMenu = new SoundOptionsMenu({
                soundManager: this.soundManager || null,
                onBack: () => {
                    this.pauseMenu?.show();
                },
                title: 'SOUND OPTIONS'
            });
        } else {
            this.soundOptionsMenu.soundManager = this.soundManager || this.soundOptionsMenu.soundManager;
        }

        if (!this.pauseMenu) {
            this.pauseMenu = new PauseMenu({
                onResume: () => {
                    this.pauseMenu?.hide();
                    this.isPaused = false;
                },
                onHowToPlay: () => {
                    this.pauseMenu?.hide();
                    this.howToPlayMenu?.show();
                },
                onSound: () => {
                    this.pauseMenu?.hide();
                    this.soundOptionsMenu?.show();
                }
            });
        }
    }

    _togglePause() {
        this._ensurePauseUI();

        if (!this.isPaused) {
            this.isPaused = true;
            this.pauseMenu?.show();
            return;
        }

        // if a sub menu is open, close it back to pause
        if (this.soundOptionsMenu?.root) {
            this.soundOptionsMenu.hide();
            this.pauseMenu?.show();
            return;
        }
        if (this.howToPlayMenu?.root) {
            this.howToPlayMenu.hide();
            this.pauseMenu?.show();
            return;
        }

        // resume
        this.pauseMenu?.hide();
        this.isPaused = false;
    }

    // --- UPDATE ---
    update(dt, input) {
        const actions = (input && typeof input.updateActions === 'function') ? input.updateActions() : null;

        // ESC toggles pause
        if (actions?.pause) {
            this._togglePause();
        }

        // When paused: freeze gameplay simulation
        if (this.isPaused) {
            // keep overlays responsive but stop sim
            try { this.collisionOverlayUI?.update(0); } catch {}
            return;
        }

        if (this.dayNight) {
            try {
                this.dayNight.update(dt);
            } catch (err) {
                console.error('Day/Night cycle error:', err);
                this.dayNight = null;
            }
        }


        if (this.truck) {
            this.truck.update(dt, input);

            if (this.soundManager) {
                const truckState = {
                    speed: this.truck.speed || 0,
                    isAccelerating: !!(actions?.throttle),
                    isBraking: !!(actions?.brake || actions?.handbrake),
                    isReversing: this.truck.speed < -0.1
                };
                this.soundManager.update(truckState);
            }

            const collisionResult = this.physics.step(this.truck, dt);

            if (collisionResult.collided) {
                const minVfxKmh = (typeof this.truck?.minDamageSpeedKmh === 'number') ? this.truck.minDamageSpeedKmh : 12;
                const impactKmh = Math.abs(collisionResult.impactSpeed || 0) * 3.6;
                if (impactKmh >= minVfxKmh) {
                    this._showCollisionEffect();
                }

                this.truck.takeDamage(collisionResult.impactSpeed);

                if (this.truck.gameOver) {
                    this._showGameOver();
                    this.truck.speed = 0;
                    this.truck.engineOn = false;
                    this.truck.crashed = true;
                }
            }

            if (this.dayNight && this.truck.setHeadlightsOn) {
                const night = this.dayNight.isNight();

                // If player manually touched headlights, don't override their choice
                if (!this.truck.headlightsManual) {
                    if (night) {
                        // Auto-enable low beams at night
                        if (!this.truck.headlightsOn || this.truck.highBeamsOn) {
                            this.truck.setHeadlightsOn(true, false);
                        }
                    } else {
                        // Auto turn off during day
                        if (this.truck.headlightsOn) {
                            this.truck.setHeadlightsOn(false, false);
                        }
                    }
                }
            }

            if (this.dayNight) {
                const night = this.dayNight.isNight();
                if (night && !this._unlitHidden) {
                    this._unlitHidden = true;
                } else if (!night && this._unlitHidden) {
                    this._unlitHidden = false;
                }
            }
        }

        if (this.fp.enabled && this.truck?.getCameraMount()) {
            this.hud?.update({progress: this.progress, truck: this.truck, dt});
            if (this.minimap) {
                this._minimapCounter = (this._minimapCounter || 0) + 1;
                if (this._minimapCounter % 10 === 0) this.minimap.update();
            }
            return;
        }

        const targetPos = this.truck?.model.position ?? new THREE.Vector3();
        const heading = this.truck?.model.rotation.y ?? 0;
        const yaw = heading + this.cam.yawOffset;
        const cosP = Math.cos(this.cam.pitch);
        const sinP = Math.sin(this.cam.pitch);

        const camHeight = 1.8;
        const lookHeight = 1.4;

        const desired = new THREE.Vector3(
            Math.sin(yaw) * cosP * this.cam.dist + targetPos.x,
            sinP * this.cam.dist + (targetPos.y + camHeight),
            Math.cos(yaw) * cosP * this.cam.dist + targetPos.z
        );

        const current = this.camera.position.clone();
        current.lerp(desired, this.cam.smooth);
        this.camera.position.copy(current);
        this.camera.lookAt(new THREE.Vector3(targetPos.x, targetPos.y + lookHeight, targetPos.z));

        this.hud?.update({progress: this.progress, truck: this.truck, dt});
        this.collisionOverlayUI?.update(dt);
        // Minimap update (throttled)
        if (this.minimap) {
            this._minimapCounter = (this._minimapCounter || 0) + 1;
            if (this._minimapCounter % 10 === 0) this.minimap.update();
        }

        // Mission progression
        if (this.missions) {
            this.missions.update(this.truck, this.progress, (msg) => {
                this.menuButtons?.setMissionsActive(!!this.missions.current);
                 // Update minimap targets and active stage
                 const t = this.missions.current;
                 if (this.minimap) {
                     this.minimap.setTargets(t?.pickup || null, t?.drop || null);
                     this.minimap.setActiveStage(t?.stage || null);
                 }
                this.missionUI?.showToast(msg);
             }, (reward) => {
                this.missionUI?.showMissionComplete(reward);
             });
        }

        // Update lamps each frame so lights toggle with day/night
        if (this.lamps && this.lamps.length) {
            const p = this.truck?.model?.position || null;
            for (const l of this.lamps) l.update(dt, p);
        }
        // NEW: Update dynamic physics objects (lamps, etc.) so helpers and transforms stay in sync
        if (this.physics) {
            try {
                this.physics.updateDynamicObjects();
            } catch {
            }
        }
    }

    // ---------- GAME OVER UI ---------
    _showGameOver() {
        this.gameOverUI?.show();
        try {
            if (this.physics && typeof this.physics.pause === 'function') this.physics.pause();
        } catch {
        }
    }

    _hideGameOver() {
        this.gameOverUI?.hide();
        try {
            if (this.physics && typeof this.physics.resume === 'function') this.physics.resume();
        } catch {
        }
    }

    _destroyWorldForRestart() {
        // Basic cleanup: remove HUDs and overlays
        try { this.missionUI?.dispose(); } catch {}
        try { this.hud?.dispose(); } catch {}
        try { this.collisionOverlayUI?.dispose(); } catch {}
        try { this.menuButtons?.dispose(); } catch {}
        try { this.gameOverUI?.dispose(); } catch {}

        // NEW: dispose pause-related UI
        try { this.pauseMenu?.hide?.(); } catch {}
        try { this.howToPlayMenu?.hide?.(); } catch {}
        try { this.soundOptionsMenu?.hide?.(); } catch {}
        this.pauseMenu = null;
        this.howToPlayMenu = null;
        this.soundOptionsMenu = null;

        try { this.minimap?.dispose(); } catch {}
        try { this.mountains?.dispose(); } catch {}

        // NEW: dispose sound manager
        try { this.soundManager?.dispose?.(); } catch {}

        // detach physics
        try {
            if (this.physics && typeof this.physics.dispose === 'function') this.physics.dispose();
        } catch {}
    }
}


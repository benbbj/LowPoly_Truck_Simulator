export default class Input {
    constructor() {
        this.keys = {};
        this._justPressed = new Set();

        // High-level action state (computed each frame)
        this.actions = {
            throttle: 0,   // 0..1
            brake: 0,      // 0..1
            steer: 0,      // -1..1
            handbrake: 0,  // 0..1
            // one-shots
            reset: false,
            refuel: false,
            cargoDown: false,
            cargoUp: false,
            toggleHeadlights: false,
            toggleHighBeams: false,
            pause: false,
        };

        // Key bindings (can be expanded later)
        this.bindings = {
            throttle: ["KeyW", "ArrowUp"],
            brake: ["KeyS", "ArrowDown"],
            steerLeft: ["KeyA", "ArrowLeft"],
            steerRight: ["KeyD", "ArrowRight"],
            handbrake: ["Space"],
            reset: ["KeyC"],
            refuel: ["KeyR"],
            cargoDown: ["KeyJ"],
            cargoUp: ["KeyK"],
            toggleHeadlights: ["KeyL"],
            toggleHighBeams: ["KeyH"],
            pause: ["Escape"],
        };

        const prevent = new Set([
            "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"
        ]);

        window.addEventListener("keydown", (e) => {
            if (!this.keys[e.code]) {
                this._justPressed.add(e.code);
            }
            this.keys[e.code] = true;
            if (prevent.has(e.code)) e.preventDefault();
        }, { passive: false });

        window.addEventListener("keyup", (e) => {
            this.keys[e.code] = false;
            if (prevent.has(e.code)) e.preventDefault();
        }, { passive: false });
    }

    // returns true only once per key-down
    consume(code) {
        if (this._justPressed.has(code)) {
            this._justPressed.delete(code);
            return true;
        }
        return false;
    }

    endFrame() {
        // clear any unconsumed one-shots to avoid stale presses spanning frames
        this._justPressed.clear();

        // clear one-shot actions
        this.actions.reset = false;
        this.actions.refuel = false;
        this.actions.cargoDown = false;
        this.actions.cargoUp = false;
        this.actions.toggleHeadlights = false;
        this.actions.toggleHighBeams = false;
        this.actions.pause = false;
    }

    _anyDown(codes) {
        for (const c of codes) {
            if (this.keys[c]) return true;
        }
        return false;
    }

    _anyConsume(codes) {
        for (const c of codes) {
            if (this.consume(c)) return true;
        }
        return false;
    }

    /**
     * Compute high-level (car/truck) actions from raw keys.
     * Call once per frame (World.update does this).
     */
    updateActions() {
        const left = this._anyDown(this.bindings.steerLeft);
        const right = this._anyDown(this.bindings.steerRight);
        const throttle = this._anyDown(this.bindings.throttle);
        const brake = this._anyDown(this.bindings.brake);
        const handbrake = this._anyDown(this.bindings.handbrake);

        this.actions.throttle = throttle ? 1 : 0;
        this.actions.brake = brake ? 1 : 0;
        this.actions.handbrake = handbrake ? 1 : 0;
        this.actions.steer = (left ? -1 : 0) + (right ? 1 : 0);

        // one-shot buttons
        this.actions.reset = this._anyConsume(this.bindings.reset);
        this.actions.refuel = this._anyConsume(this.bindings.refuel);
        this.actions.cargoDown = this._anyConsume(this.bindings.cargoDown);
        this.actions.cargoUp = this._anyConsume(this.bindings.cargoUp);
        this.actions.toggleHeadlights = this._anyConsume(this.bindings.toggleHeadlights);
        this.actions.toggleHighBeams = this._anyConsume(this.bindings.toggleHighBeams);
        this.actions.pause = this._anyConsume(this.bindings.pause);

        return this.actions;
    }
}

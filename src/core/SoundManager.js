/**
 * SoundManager - Manages game sounds, especially truck engine sounds
 * Handles smooth transitions between different truck states (idle, driving, braking, backing up)
 */
export default class SoundManager {
    constructor(options = {}) {
        this.enabled = options.enabled ?? true;
        this.masterVolume = options.masterVolume ?? 0.5;
        
        // Sound states
        this.currentState = 'idle'; // 'idle' | 'driving' | 'braking' | 'backing_up'
        this.previousState = null;
        
        // Audio elements for truck sounds
        this.sounds = {
            idle: null,
            driving: null,
            braking: null,
            backing_up: null
        };
        
        // Fade control
        this.fadeSpeed = 0.05; // Volume change per update
        this.targetVolumes = {
            idle: 0,
            driving: 0,
            braking: 0,
            backing_up: 0
        };
        
        // Load sounds
        this.loadSounds();
        
        this._started = false;

        console.log('🔊 SoundManager initialized');
    }
    
    loadSounds() {
        try {
            // Truck Idle Running (loops)
            this.sounds.idle = new Audio('../public/assets/sounds/Truck_Idle_Running.mp3');
            this.sounds.idle.loop = true;
            this.sounds.idle.volume = 0;
            
            // Truck Driving (loops)
            this.sounds.driving = new Audio('../public/assets/sounds/Truck_Driving.mp3');
            this.sounds.driving.loop = true;
            this.sounds.driving.volume = 0;
            
            // Truck Slow Down / Braking (loops)
            this.sounds.braking = new Audio('../public/assets/sounds/Truck_Slow_Down.mp3');
            this.sounds.braking.loop = true;
            this.sounds.braking.volume = 0;
            
            // Truck Backing Up Beep (loops)
            this.sounds.backing_up = new Audio('../public/assets/sounds/Truck_Backing_Up_Beep.mp3');
            this.sounds.backing_up.loop = true;
            this.sounds.backing_up.volume = 0;
            
        } catch (error) {
            console.error('❌ Error loading sounds:', error);
            this.enabled = false;
        }
    }
    
    /**
     * Start playing all sounds (muted initially)
     * Call this after user interaction to bypass browser autoplay restrictions
     */
    async start() {
        if (!this.enabled) {
            // Don't start if disabled, but mark as not started so we can retry when enabled.
            this._started = false;
            return;
        }

        try {
            for (const sound of Object.values(this.sounds)) {
                if (sound && sound.paused) {
                    await sound.play();
                }
            }
            this._started = true;
        } catch (error) {
            // Autoplay restriction - keep _started false so we can retry after another interaction
            this._started = false;
            console.warn('⚠️ Could not start sounds (user interaction required):', error);
        }
    }
    
    /**
     * Update truck sound based on movement state
     * @param {Object} truckState - { speed, isAccelerating, isBraking, isReversing }
     */
    update(truckState) {
        if (!this.enabled) return;
        
        const { speed, isAccelerating, isBraking, isReversing } = truckState;
        const absSpeed = Math.abs(speed);
        
        // Determine current state based on truck movement
        let newState = 'idle';
        
        if (isReversing && absSpeed > 0.1) {
            newState = 'backing_up';
        } else if (isBraking && speed > 0.5) {
            newState = 'braking';
        } else if (isAccelerating || speed > 1) {
            newState = 'driving';
        } else {
            newState = 'idle';
        }
        
        // Update state if changed
        if (newState !== this.currentState) {
            this.setState(newState);
        }
        
        // Smoothly adjust volumes toward target
        this.updateVolumes();
    }
    
    /**
     * Set the current sound state
     * @param {string} state - 'idle' | 'driving' | 'braking' | 'backing_up'
     */
    setState(state) {
        if (this.currentState === state) return;
        
        this.previousState = this.currentState;
        this.currentState = state;
        
        // Set target volumes (fade to new state)
        for (const key in this.targetVolumes) {
            this.targetVolumes[key] = (key === state) ? this.masterVolume : 0;
        }
        
        console.log(`🔊 Sound state: ${this.previousState} → ${this.currentState}`);
    }
    
    /**
     * Smoothly update volumes (fade in/out)
     */
    updateVolumes() {
        for (const [key, sound] of Object.entries(this.sounds)) {
            if (!sound) continue;
            
            const target = this.targetVolumes[key];
            const current = sound.volume;
            
            if (Math.abs(target - current) > 0.01) {
                // Fade toward target
                if (current < target) {
                    sound.volume = Math.min(current + this.fadeSpeed, target);
                } else {
                    sound.volume = Math.max(current - this.fadeSpeed, target);
                }
            } else {
                sound.volume = target;
            }
        }
    }
    
    /**
     * Set master volume (0.0 to 1.0)
     */
    setVolume(volume) {
        this.masterVolume = Math.max(0, Math.min(1, volume));
        // Update target for current active sound
        if (this.currentState) {
            this.targetVolumes[this.currentState] = this.masterVolume;
        }
        console.log(`🔊 Master volume set to ${(this.masterVolume * 100).toFixed(0)}%`);
    }
    
    /**
     * Mute/unmute all sounds
     */
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled) {
            // Mute all sounds immediately
            for (const sound of Object.values(this.sounds)) {
                if (sound) sound.volume = 0;
            }
        } else {
            // IMPORTANT: if the user started the game with sound off, sounds were never "play()"ed.
            // Try to start them now (may still be blocked until a user interaction).
            if (!this._started) {
                // fire-and-forget; any error is handled in start()
                this.start();
            }
            // Restore current state volume
            this.setState(this.currentState);
        }
        console.log(`🔊 Sound ${enabled ? 'enabled' : 'muted'}`);
    }
    
    /**
     * Stop all sounds and clean up
     */
    dispose() {
        for (const sound of Object.values(this.sounds)) {
            if (sound) {
                sound.pause();
                sound.currentTime = 0;
            }
        }
        console.log('🔊 SoundManager disposed');
    }
}

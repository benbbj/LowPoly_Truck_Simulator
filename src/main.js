import MainMenu from "./ui/MainMenu.js";
import LoadingScreen from "./ui/LoadingScreen.js";
import HowToPlayMenu from "./ui/HowToPlayMenu.js";
import SoundOptionsMenu from "./ui/SoundOptionsMenu.js";

// --- Global settings (persisted) ---
const SETTINGS_KEY = 'truckSimSettings.v1';
const defaultSettings = {
    soundEnabled: true,
    masterVolume: 0.5,
};

function loadSettings() {
    try {
        const raw = localStorage.getItem(SETTINGS_KEY);
        if (!raw) return { ...defaultSettings };
        const parsed = JSON.parse(raw);
        return {
            soundEnabled: (typeof parsed.soundEnabled === 'boolean') ? parsed.soundEnabled : defaultSettings.soundEnabled,
            masterVolume: (typeof parsed.masterVolume === 'number') ? parsed.masterVolume : defaultSettings.masterVolume,
        };
    } catch {
        return { ...defaultSettings };
    }
}

function saveSettings(next) {
    try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
        // ignore
    }
}

let settings = loadSettings();
window.gameSettings = settings;

function applySoundSettingsToWorld(world) {
    const sm = world?.soundManager;
    if (!sm) return;
    try {
        if (typeof sm.setEnabled === 'function') sm.setEnabled(!!settings.soundEnabled);
        if (typeof sm.setVolume === 'function') sm.setVolume(Number(settings.masterVolume) || 0);
    } catch (e) {
        console.warn('Failed applying sound settings:', e);
    }
}

let game = null;

async function startGame() {
    const loading = new LoadingScreen({ title: 'Loading game…' });
    loading.show({ progress: null, detail: 'Starting…' });

    const module = await import("./game.js");
    const Game = module.default;
    game = new Game();
    window.game = game;

    // Provide a hard restart hook for GameOverOverlay
    window.restartGame = async () => {
        try {
            game?.dispose?.();
        } catch (e) {
            console.warn('Game dispose failed:', e);
        }
        game = null;
        window.game = null;
        // Start again from menu
        menu.show?.();
    };

    // Apply settings immediately after world is created
    applySoundSettingsToWorld(game?.world);

    try {
        if (game?.world?.ready && typeof game.world.ready.then === 'function') {
            loading.update({ progress: null, detail: 'Loading world…' });
            await game.world.ready;
        }
    } catch (e) {
        console.warn('World ready wait failed:', e);
    }

    loading.hide();
    game.start();
}

const VERSION = "2025-12-03-v3.0-MAINMENU";
const timestamp = new Date().toISOString();

console.log("\u2554\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2557");
console.log("\u2551  \ud83d\ude80 GAME VERSION: " + VERSION.padEnd(24) + "\u2551");
console.log("\u2551  \ud83e\udded Main Menu ACTIVE                      \u2551");
console.log("\u2551  \u23f0 Loaded: " + timestamp + " \u2551");
console.log("\u255a\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u2550\u255d");

let howToPlay = null;
let soundOptions = null;

const menu = new MainMenu({
    onPlay: async () => {
        try {
            menu.hide?.();
            await startGame();
        } catch (e) {
            console.error('Failed to start game:', e);
            menu.show?.();
        }
    },
    onHowToPlay: () => {
        howToPlay ??= new HowToPlayMenu({
            onBack: () => {
                menu.show?.();
            }
        });
        howToPlay.show();
    },
    onSoundOptions: () => {
        soundOptions ??= new SoundOptionsMenu({
            soundManager: game?.world?.soundManager || null,
            onBack: () => menu.show?.(),
            title: 'SOUND OPTIONS',
            // NEW: persist + apply even when game isn't started yet
            getSettings: () => ({ ...settings }),
            onSettingsChange: (next) => {
                settings = { ...settings, ...next };
                window.gameSettings = settings;
                saveSettings(settings);
                // Apply live when possible
                applySoundSettingsToWorld(game?.world);
            }
        });
        // refresh reference in case game started after menu creation
        soundOptions.soundManager = game?.world?.soundManager || soundOptions.soundManager;
        soundOptions.show();
    },
    onOptions: () => {
        // deprecated
    }
});

window.mainMenu = menu;
menu.show();

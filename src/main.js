import Phaser from 'phaser';
import { SaveSystem } from './systems/SaveSystem.js';
import { AudioSystem } from './systems/AudioSystem.js';
import { Playables, CloudStorage } from './platform/Playables.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { WorldSelectScene } from './scenes/WorldSelectScene.js';
import { LevelSelectScene } from './scenes/LevelSelectScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { CreditsScene } from './scenes/CreditsScene.js';
import { GameOverScene } from './scenes/GameOverScene.js';
import { GameScene } from './scenes/GameScene.js';

let local = null;
// Inside Playables the only progress store is the cloud save (certification Integration 4), so localStorage is not touched there.
if (!Playables.active) { try { local = window.localStorage; local.getItem('ll_probe'); } catch { local = null; } }
const store = new CloudStorage(local), save = new SaveSystem(store), audio = new AudioSystem(save);
audio.setPlatformAudio(Playables.isAudioEnabled());
// Boot waits (briefly) for cloud data so the menu shows the merged progress.
// saveData is held back until loadData has finished (store.setGate); the boot screen waits at most 2 s for it.
const loaded = Playables.loadData().then(raw => { if (raw && save.mergeFrom(raw)) save.save(); });
store.setGate(loaded);
const cloud = Promise.race([loaded, new Promise(r => setTimeout(r, 2000))]);
// Touch pad: shown for touch devices, and always in Playables builds so every interaction also works with a mouse.
const showPad = () => document.body.classList.add('touch');
if (Playables.active || (typeof __PLAYABLES_BUILD__ !== 'undefined' && __PLAYABLES_BUILD__) || navigator.maxTouchPoints > 0 || (window.matchMedia && matchMedia('(pointer:coarse)').matches)) showPad();
window.addEventListener('touchstart', showPad, { once: true, passive: true });
window.addEventListener('error', () => Playables.logError());
window.addEventListener('unhandledrejection', () => Playables.logError());

// Render at 1920x1080 (2x of the 960x540 logical world) for crisp graphics and text on high-DPI & large displays.
const RENDER_SCALE = 2;
const origText = Phaser.GameObjects.GameObjectFactory.prototype.text;
Phaser.GameObjects.GameObjectFactory.prototype.text = function (x, y, text, style) {
  return origText.call(this, x, y, text, { resolution: RENDER_SCALE, ...style });
};
const origStart = Phaser.Scenes.Systems.prototype.start;
Phaser.Scenes.Systems.prototype.start = function (data) {
  origStart.call(this, data);
  if (this.cameras && this.cameras.main) this.cameras.main.setZoom(RENDER_SCALE).centerOn(480, 270);
};

const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: 960 * RENDER_SCALE, height: 540 * RENDER_SCALE, backgroundColor: '#050818',
  audio: { noAudio: true },
  input: { mouse: { preventDefaultDown: false }, activePointers: 3 },
  physics: { default: 'arcade', arcade: { gravity: { y: 1500 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, autoRound: true },
  callbacks: {
    preBoot: g => {
      g.registry.set('save', save); g.registry.set('audio', audio); g.registry.set('ready', cloud); g.registry.set('cloudLoaded', loaded);
    }
  },
  scene: [BootScene, MenuScene, WorldSelectScene, LevelSelectScene, SettingsScene, CreditsScene, GameOverScene, GameScene]
});

// Keep iframe keyboard focus active when clicking canvas or on-screen buttons inside Test Suite / YouTube embeds.
const focusGame = () => { try { window.focus(); game.canvas && game.canvas.focus && game.canvas.focus(); } catch { /* ignore */ } };
window.addEventListener('pointerdown', focusGame, true);
window.addEventListener('click', focusGame, true);
game.events.once(Phaser.Core.Events.READY, () => {
  if (game.canvas) game.canvas.setAttribute('tabindex', '0');
  focusGame();
});

// Recover cleanly if a mobile WebView initially mounts the container at 0x0 dimensions.
const gameEl = document.getElementById('game');
const syncSize = () => { if (gameEl && gameEl.clientWidth > 0 && gameEl.clientHeight > 0 && game.scale) game.scale.refresh(); };
if (typeof ResizeObserver === 'function' && gameEl) new ResizeObserver(syncSize).observe(gameEl);
window.addEventListener('resize', syncSize);

let sleepTimer = null;
Playables.onPause(() => {
  clearTimeout(sleepTimer);
  game.events.emit('yt-pause'); audio.suspend(); save.save(); store.flush();
  sleepTimer = setTimeout(() => { if (!game.isPaused) game.pause(); game.loop.sleep(); }, 60);
});
Playables.onResume(() => {
  clearTimeout(sleepTimer);
  if (game.isPaused) game.resume();
  game.loop.wake(); audio.resume(); game.events.emit('yt-resume');
});
Playables.onAudioEnabledChange(on => audio.setPlatformAudio(on));

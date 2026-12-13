import Phaser from 'phaser';
import { Playables } from '../platform/Playables.js';
// Procedural textures only: no external assets to fail loading. Doubles as the loading screen.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    this.add.rectangle(480, 270, 960, 540, 0x050818);
    this.add.text(480, 270, 'LUMA LOOP\nloading...', { fontFamily: 'system-ui,sans-serif', fontSize: '32px', color: '#aaeeff', align: 'center' }).setOrigin(.5);
    // Call firstFrameReady only once the loading frame has actually rendered, and before gameReady can run.
    const firstPaint = new Promise(r => this.events.once('render', () => { Playables.firstFrameReady(); r(); }));
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    for (let r = 28; r > 0; r -= 2) { g.fillStyle(0xffffff, r > 22 ? .08 : r > 16 ? .2 : 1); g.fillCircle(28, 28, r); }
    g.generateTexture('orb', 56, 56); g.clear();
    g.fillStyle(0xffffff, .25); g.fillRect(2, 2, 16, 16); g.fillStyle(0xffffff, 1); g.fillRect(6, 6, 8, 8); g.generateTexture('frag', 20, 20); g.clear();
    g.lineStyle(4, 0xffffff, 1); for (let i = 0; i < 3; i++) g.strokeEllipse(60, 80, (28 + i * 12) * 2, (52 + i * 6) * 2); g.generateTexture('portal', 120, 160); g.clear();
    g.fillStyle(0xffffff, 1); g.fillRect(0, 0, 4, 4); g.generateTexture('dot', 4, 4); g.destroy();
    Promise.all([firstPaint, Promise.resolve(this.registry.get('ready')).catch(() => {})]).then(() => this.scene.start('Menu'));
  }
}

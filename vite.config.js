// base './' keeps asset URLs relative, so the build works under a GitHub Pages repo subpath.
// `vite build --mode playables` injects the official Playables SDK script (before game code) and writes dist-playables/.
const PHASER_FLAGS = {
  'typeof CANVAS_RENDERER': 'true',
  'typeof WEBGL_RENDERER': 'true',
  'typeof WEBGL_DEBUG': 'false',
  'typeof EXPERIMENTAL': 'false',
  'typeof PLUGIN_3D': 'false',
  'typeof PLUGIN_CAMERA3D': 'false',
  'typeof PLUGIN_FBINSTANT': 'false',
  'typeof FEATURE_SOUND': 'false'
};
const FLAG_RE = new RegExp(`\\b(${Object.keys(PHASER_FLAGS).join('|')})\\b`, 'g');

export default ({ mode }) => {
  const playables = mode === 'playables';
  return {
    base: './',
    resolve: { alias: { phaser: 'phaser/src/phaser-arcade-physics.js' } },
    define: { global: 'globalThis', __PLAYABLES_BUILD__: JSON.stringify(playables) },
    build: {
      outDir: playables ? 'dist-playables' : 'dist',
      chunkSizeWarningLimit: 1600
    },
    plugins: [
      {
        name: 'playables-sdk',
        transformIndexHtml: html => playables
          ? html.replace('<head>', '<head>\n<script src="https://www.youtube.com/game_api/v1"></script>')
          : html
      },
      {
        name: 'phaser-custom-build',
        transform(code, id) {
          const norm = id.replace(/\\/g, '/');
          if (!norm.includes('/node_modules/phaser/src/')) return null;
          if (playables && norm.endsWith('/phaser/src/core/VisibilityHandler.js')) {
            return 'module.exports = function (game) { if (window.focus && game.config.autoFocus) { window.focus(); } };';
          }
          let out = code.replace(FLAG_RE, m => PHASER_FLAGS[m]);
          if (playables && norm.endsWith('/phaser/src/device/Features.js')) {
            out = out.replace(/!!localStorage\.getItem/g, 'false');
          }
          return out === code ? null : out;
        }
      }
    ]
  };
};

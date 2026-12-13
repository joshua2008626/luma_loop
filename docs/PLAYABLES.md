# YouTube Playables integration

Status: **prepared, not submitted, not approved.** Playables access may require an invitation; nothing here claims publication or certification.

Sources: the official Getting Started and SDK reference pages at https://developers.google.com/youtube/gaming/playables (re-check them before submitting; the SDK can change).

## What is implemented (`src/platform/Playables.js`, wired in `src/main.js`)
| Requirement | Implementation |
|---|---|
| SDK loading | `npm run build:playables` injects `<script src="https://www.youtube.com/game_api/v1">` first in `<head>`. Standalone builds do not load it. |
| Standalone fallback | Every call checks `globalThis.ytgame` and `IN_PLAYABLES_ENV`; without them it is a no-op and saves use localStorage. |
| `firstFrameReady` / `gameReady` | `firstFrameReady` fires after the BootScene loading screen paints (`render`); `gameReady` fires on the first update of the interactive main menu. |
| Pause / resume | `system.onPause` opens the in-game pause menu, suspends audio, flushes cloud save, and sleeps the Phaser loop; `onResume` wakes it. Phaser's `VisibilityHandler` (`visibilitychange`) is disabled in Playables builds so only SDK lifecycle callbacks control pause/resume. |
| Audio | Initial `isAudioEnabled()` and `onAudioEnabledChange` drive a platform mute in AudioSystem. Phaser's built-in SoundManager is disabled (`noAudio: true`), and audio starts only after a user click. |
| Cloud save | Inside Playables the cloud save is the only progress store (no localStorage). `loadData()` runs at boot (boot waits at most 2 s); `saveData()` is held until it finishes, enforces the `< 3 MiB` limit, is debounced 500 ms, and flushes on `onPause`. Cloud data is merged (best of each level, max stats, union of achievements). |
| Score | `engagement.sendScore({value})` with the total of best level scores (integer), gated on `loadData()` completion so it matches the merged cloud save. |
| Language & errors | `system.getLanguage()` is exposed (`navigator.language` is never used). Both `window` `error` and `unhandledrejection` call `health.logError()`. |
| Display & input | Crisp `1920x1080` rendering (`2x` camera & text resolution), Phaser `FIT` scaling, zero-dimension WebView resize recovery, responsive touch/mouse pad hidden during overlays, `Pause` button placed clear of YouTube header controls, `Esc` closes modals/sub-menus without `preventDefault()`. |
| Packaging | `npm run package:playables` builds `dist-playables/`, runs `npm run audit:bundle`, and packages `luma-loop-playables.zip` with `index.html` at the ZIP root. |

## Submission checklist (all open until you run them)
- [ ] `npm install && npm run build:playables` succeeds; open `dist-playables/` via a local static server
- [ ] Run the official test suite from the Playables docs against the build
- [ ] Confirm first frame is fast and the game never autoplays audio
- [ ] Verify pause/resume, mute toggle and cloud save inside the Playables test environment
- [ ] Check bundle size and total assets against current Playables limits (read the current docs)
- [ ] Apply for / confirm developer access, then submit through the official process

See `PLAYABLES_AUDIT.md` for the full audit against the current certification requirements, and `npm run audit:bundle` to check a built `dist-playables/` folder.

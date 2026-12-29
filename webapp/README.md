# DENDY CLASSIC PWA

Installable mobile-first NES collection built with Vite, JSNES, and vite-plugin-pwa.

## Development
`npm install`
`npm run dev`

## Build
`npm run build`

The PWA stores imported ROM files and save states locally in IndexedDB. No ROMs are bundled. Only import games you have the right to use.

## Current prototype
- Installable PWA shell and service-worker update prompt.
- Local .nes import and IndexedDB library.
- Touch D-pad, A/B, Start/Select controls.
- Basic emulator playback, pause/reset and save-state buttons.
- Sound, richer catalog, per-game control editor and broader mapper compatibility remain follow-up work.

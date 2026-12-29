# DENDY CLASSIC

An Android NES game launcher and touch-first emulator frontend.

## Project status

Early project scaffold. The current build is a native Android application shell; NES emulation, legally distributable game catalog, ROM import, save states, configurable touch controls, and in-app APK update delivery are planned milestones and are not implemented yet.

## Build

GitHub Actions builds a debug APK on pushes to `main` and on manual workflow dispatch. Download the APK from the workflow run's Artifacts section.

## Legal approach

The app will only offer ROM downloads where redistribution is explicitly permitted by the rights holder or license. Users can import their own legally obtained `.nes` files. Commercial game ROMs will not be bundled or mirrored without permission.

## Package

`com.dendyclassic.app`

# Admin Improvements and New Game Modes

**Date**: 2026-02-09
**Author**: Antigravity

## Summary
Improved the Admin interface to support creating and editing games with new round types: Multiple Choice, True/False, and List Guessing.

## Changes

### Data Model
- Updated `Round` interface in `types/game.ts` to include:
    - `type`: Extended to include "TRUE_FALSE" and "LIST_GUESSING".
    - `options`: Array of strings for Multiple Choice options.
    - `correctAnswer`: String for the correct answer in MC/TF.
    - `listAnswers`: Array of strings for List Guessing mode.

### Admin Interface
- Enhanced `GameEditor` component to support new round types.
- Added UI for managing options and answers based on selected round type.

### Backend
- (Planned) Updated `api/games` to handle new fields validation if necessary.

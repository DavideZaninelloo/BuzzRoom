# Case Study: Manuel Games - Realtime Quiz Platform

## 🎯 Project Overview
**Manuel Games** is a bespoke, real-time multiplayer quiz platform designed to bring the excitement of TV game shows into the living room. It replaces traditional board games or pen-and-paper quizzes with a digital experience where players use their smartphones as controllers and the game is displayed on a main screen (TV/Projector).

### Key Features
- **Real-time Buzzer System**: Millisecond-precision buzzers for "fastest finger first" rounds.
- **Multiple Round Types**: 
    - 🚨 **Buzzer/Speed**: First to buzz gets to answer.
    - 🔠 **Multiple Choice**: Everyone answers simultaneously.
    - ✅ **True/False**: Rapid-fire binary choices.
    - 🎤 **List Guessing**: Verbal interaction with Master validation.
- **Admin Dashboard**: Full control panel to manage rounds, score, teams, and game flow.
- **Big Screen Experience**: Dedicated view for the TV with animations, leaderboards, and QR code joining.
- **Mobile Controller**: Responsive UI for players without login friction.

## 🏗️ Technical Architecture

### Tech Stack
- **Framework**: [Next.js 15](https://nextjs.org/) (App Router)
- **Language**: TypeScript
- **Real-time Engine**: [Socket.io](https://socket.io/) (Custom Server)
- **Styling**: Tailwind CSS
- **State Management**: React `useReducer` + Custom Hooks + Server Memory Store
- **Persistence**: LowDB (JSON file-based database for session recovery)

### Architecture Decisions
1.  **Custom Node Server**: Standard Next.js serverless functions don't support long-lived WebSocket connections. We implemented a custom server setup (`server.ts`) that initializes Socket.io alongside the Next.js handler.
2.  **In-Memory Store with Persistence**: Game state is held in memory for speed (crucial for buzzers) but backed up to disk asynchronously to survive server restarts/crashes.
3.  **Event-Driven Communication**: The client and server communicate via specific events (`BUZZ`, `SUBMIT_ANSWER`, `ROOM_STATE`) ensuring decoupled and reactive UI updates.

## 🧩 Challenges & Solutions

### 1. The Race Condition Problem (Buzzers)
**Challenge**: In a network-based buzzer system, network latency impacts fairness. A player with a faster connection might register a "buzz" before someone who pressed the button physically earlier.
**Solution**: 
- Implemented **Server-side timestamp validation**.
- Clients send a timestamp with their buzz.
- The server compares timestamps but also enforces a "first to arrive within margin" policy to prevent cheating with fake timestamps.
- **Status**: ✅ Solved. System feels fair and responsive.

### 2. State Persistence on Restart
**Challenge**: Updating the server code (or a crash) would wipe all active game rooms, disconnecting players and losing scores.
**Solution**:
- Implemented `lib/storage.ts` using `lowdb`.
- State is saved to `data/db.json` on critical events (score change, round end).
- On server startup, rooms are re-hydrated from disk.
- **Status**: ✅ Solved. Games persist across restarts.

### 3. Duplicate Answers in Multiplayer
**Challenge**: In Multiple Choice rounds, rapid clicking or network glitches could send multiple answers for the same player, messing up scoring logic.
**Solution**:
- **Server**: Track `answeredPlayers` Set per round to reject subsequent requests.
- **Client**: Optimistic UI updates (disable buttons immediately) + Rejection handling.
- **Status**: ✅ Solved. Strict one-answer-per-player enforcement.

### 4. Admin Security
**Challenge**: The admin dashboard controls the entire game flow and was initially exposed.
**Solution**:
- Implemented Proxy (`proxy.ts`, ex-middleware) for route protection.
- Simple cookie-based authentication for the Master.
- **Status**: ✅ Solved. Secured critical routes.

## 🚀 Future Roadmap
- [ ] **Music Engine**: Add background music that reacts to game state (tension during questions, fanfare for winners).
- [ ] **Question Bank**: Database of pre-made questions imported from OpenTriviaDB.
- [ ] **Team Avatars**: Allow teams to upload or generate avatars.
- [ ] **Spectator Mode**: View for people watching from home via Twitch/Stream.

---

*This document is auto-generated and serves as a living record of the project's development lifecycle.*

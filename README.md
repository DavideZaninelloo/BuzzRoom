# Manuel Games 🎮

> A professional, real-time multiplayer quiz platform built for the modern living room.

**Manuel Games** transforms any gathering into a TV-style game show. One host controls the flow, while players use their phones as buzzers and answer pads, all synchronized in real-time on a main shared screen.

![Project Status](https://img.shields.io/badge/Status-Active_Development-green)
![Tech Stack](https://img.shields.io/badge/Stack-Next.js_|_Socket.io_|_Tailwind-blue)

## ✨ Features

- **📱 Mobile-First Controllers**: Players join via QR code. No app download required.
- **⚡ Real-Time Latency**: Instant feedback buzzers (<50ms latency).
- **🖥️ Big Screen Mode**: Dedicated projector/TV view with animations and live leaderboards.
- **🛠️ Admin Dashboard**: Full control over questions, scoring, and game state.
- **🔄 Session Persistence**: Games survive server restarts.

## 📚 Documentation

For a deep dive into how this was built, including the technical challenges we solved (like handling race conditions in a buzzer system), check out the **[Case Study & Technical Journal](CASE_STUDY.md)**.

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- npm/yarn/pnpm

### Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/DavideZaninelloo/Manuel_Games.git
    cd Manuel_Games
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

3.  Run the development server:
    ```bash
    npm run dev
    ```

4.  Open `http://localhost:3000` for the landing page.
    - **Admin**: `http://localhost:3000/admin` (Password required)
    - **Host**: `http://localhost:3000/screen` (Main display)
    - **Player**: `http://localhost:3000/play` (Mobile controller)

## 🛠️ Built With

- **[Next.js](https://nextjs.org/)**: The React Framework for the Web.
- **[Socket.io](https://socket.io/)**: Real-time bidirectional event-based communication.
- **[Tailwind CSS](https://tailwindcss.com/)**: Rapid UI development.
- **[LowDB](https://github.com/typicode/lowdb)**: Lightweight local JSON database.

## 📄 License

This project is licensed under the MIT License.

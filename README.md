# Frokey

**Frokey** is an online typing platform designed to help users develop typing speed, accuracy and consistency through adaptive practice, typing tests and real-time multiplayer competition.

[Website](https://frokey.pages.dev) · [Report an issue](https://github.com/raiditz/frokey/issues) · [Contact](mailto:frokey.support@gmail.com)

---

## Overview

Frokey combines structured typing practice with performance analysis and competitive typing experiences.

The platform includes an adaptive practice engine that generates lessons based on individual key performance, customizable typing tests, multiplayer races and detailed typing statistics.

## Features

- **Adaptive Practice** — Dynamically generated lessons focused on weaker keys and individual typing performance.
- **Typing Tests** — Customizable tests with real-time speed and accuracy feedback.
- **Multiplayer** — Real-time typing races with room-based matchmaking.
- **Statistics** — Detailed performance analysis, including per-key speed and accuracy.
- **Leaderboard** — Compare verified typing-test results with other users.
- **Progression System** — Experience points, ranks and achievements.
- **Daily Challenges** — Daily objectives and typing streaks.
- **Fun Zone** — A collection of interactive typing-related games.
- **Themes** — Customizable visual themes and game-inspired interfaces.
- **User Accounts** — Google authentication and cloud-synchronized progress.

## Preview

Screenshots of the application:

### Home

![Frokey Home](screenshots/home.png)

### Practice

![Frokey Practice](screenshots/practice.png)

### Typing Test

![Frokey Typing Test](screenshots/typing-test.png)

### Multiplayer

![Frokey Multiplayer](screenshots/multiplayer.png)

### Statistics

![Frokey Statistics](screenshots/statistics.png)

## Technology

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL |
| Multiplayer | Firebase Realtime Database |
| Hosting | Cloudflare Pages |
| Version Control | Git |

## Getting Started

Clone the repository:

```bash
git clone https://github.com/raiditz/frokey.git
cd frokey
```

Start a local static server:

```bash
npx serve .
```

Open the local address provided by the server.

Opening the HTML files directly using `file://` is not supported for authentication and multiplayer functionality.

## Backend Configuration

Frokey uses two backend services:

**Supabase**
- Google authentication
- User profiles
- Progress synchronization
- Typing-test results and leaderboard

**Firebase**
- Anonymous authentication for multiplayer
- Realtime Database for race synchronization
- Database security rules

Refer to the configuration files and database setup instructions in the repository for complete setup details.

## Contributing

Bug reports, feature suggestions and improvements are welcome.

- [Report a bug](https://github.com/raiditz/frokey/issues)
- [Suggest a feature](https://github.com/raiditz/frokey/issues)

## Contact

For general enquiries and support:

[frokey.support@gmail.com](mailto:frokey.support@gmail.com)

## License

See the repository's license information for applicable usage and redistribution terms.

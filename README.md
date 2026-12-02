# Arawkopotchi — Tamagotchi-style Pet Game

A mobile-friendly virtual pet game built with HTML, CSS, vanilla JavaScript/Canvas and an ASP.NET Core .NET 11 minimal API.

## Run locally in VS Code

1. Install the .NET 11 SDK.
2. Extract this project and open the project folder (the one containing `PixelPet.csproj`) in VS Code.
3. Open **Terminal → New Terminal**.
4. Run:

```powershell
dotnet restore
dotnet build
dotnet run
```

5. Open `http://localhost:5000`.

## Main features

- Responsive layout for phones and desktop, installable as a Progressive Web App with an offline app shell.
- Mochi the cat with idle, walk, jump, sleep and happy animations. Accessories (crown, glasses, bow, scarf, cape, bell) follow Mochi's head as it bobs.
- Feeding: drag a snack onto Mochi's mouth (or press Enter on a snack). Mochi opens wide, chews in time with the chomp sounds, then smiles. There is exactly one mouth - it is part of the character sprite, not an overlay.
- Rooms: living room, kitchen, bedroom, bathroom (scrub with the sponge, then rinse), arcade, shop and inventory.
- Stats, a seven-day journey (7-minute days, +200 coins and a fresh journey at the end), levels, coins, a daily reward and 10 awards.
- 12 mini-games: Hoops, Catch, Breaker, Runner, Rhythm, Cooking, Fishing, Shooter, Flappy Pet, Whack-a-Mole, Memory Match and Pixel Pong.
- Saves: a JSON file per browser-generated player id on the server, with a localStorage copy that keeps the game playable offline.
- Canvases render at your screen's real resolution, so text and art stay sharp on phones.

## Publish the game with Render

This project includes a `Dockerfile` and `render.yaml` for Render's Docker web service.

1. Create a GitHub repository for the project.
2. Upload/push the contents of this folder to the repository. The `Dockerfile` must be in the repository root.
3. Sign in to Render and choose **New → Web Service**.
4. Connect your GitHub repository.
5. Choose the Docker runtime (Render should detect the Dockerfile).
6. Deploy. The app binds to Render's `PORT` environment variable and exposes `/health`.
7. Open the HTTPS `onrender.com` URL on your phone.

Render's free web service filesystem is not persistent across all restarts/redeploys. Each player's browser also keeps its own local save in localStorage. For durable server-side saves and cross-device account sync, add a persistent disk or a database and user accounts before launching to a large public audience.

## Install on mobile

The hosted site must use HTTPS for PWA installation.

- **Android:** Open the published HTTPS URL in Chrome, then use the browser's **Install app** or **Add to Home screen** option. If the in-page INSTALL button appears, it can also be used.
- **iPhone:** Open the published HTTPS URL in Safari, tap **Share**, then **Add to Home Screen**. iOS does not support the same `beforeinstallprompt` install button as Android.

The PWA manifest provides the app name/icons and standalone display mode. The service worker caches the game shell for repeat/offline loading; API saves and leaderboard updates still need an internet connection.

## Mobile testing checklist

- Test on a real Android/iPhone, not only desktop responsive mode.
- Confirm food can be dragged from the tray to Mochi's mouth.
- Confirm the correct food appears in the eating animation.
- Test all mini-games with touch (Rhythm should flash the pattern before you repeat it).
- Test portrait and landscape orientation.
- Confirm saving after refresh and after reopening the installed app.

## Important production notes

- Current server saves are separated by a random browser ID, not a verified user account. Clearing browser data creates a new local identity.
- Render's free container filesystem can reset; localStorage remains on that same browser/device. Add persistent storage/database before promising cross-device or permanent cloud saves.
- Leaderboards are public. Scores are capped on the server, but there is no real anti-cheat (the browser reports its own score and coins).
- The .NET 11 Docker image tags should be available in the deployment environment; if a platform reports an image-tag issue, verify the current Microsoft .NET 11 container tag.

## Game balance and audio

- One in-game day lasts 7 minutes (420 seconds). The seven-day journey therefore spans 49 minutes of active game time.
- Starting a mini-game costs 8 Energy and 3 Hunger.
- Active mini-game play drains an additional 0.14 Energy and 0.10 Hunger per second; ordinary time decay continues too.
- Mochi gains a small Happiness bonus for starting a game.
- Web Audio sound effects are generated in code; the first user interaction unlocks audio.

## How the feeding animation works

`wwwroot/js/sprites.js` bakes four feeding frames (closed, small open, wide open, chewing) once at load time from the normal transparent idle sprite: the painted mouth is wiped with the fur colour and a single new mouth is drawn in its place. The old `mochi-mouth-frames.png` was a fully opaque picture with a second mouth painted on it, which is what caused the extra-mouth pop-up. If you ever replace `mochi-sprites.png`, re-measure `MOUTH` and `CELL_W/CELL_H` at the top of `sprites.js` (they are in sprite-sheet pixels).

See `CHANGELOG.md` for everything that was fixed.

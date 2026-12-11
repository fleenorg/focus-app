# Lumen

Lumen is a guest-first Pomodoro timer for focused study and work. It combines a reliable countdown, a personal task list, YouTube-based focus music, and session statistics. The temporary product name lives in `src/config/app.ts` so it can be renamed later.

The first version is a fully client-side MVP. There is no account system, database, or paid API. Guest data stays in this browser.

## Features

- Deadline-based Pomodoro timer (Focus 25m, Short Break 5m, Long Break 15m, long break every 4 focus sessions)
- Start, pause, resume, reset, skip, and session switching
- Task list with an active task, edit, complete, delete, and undo
- Focus Music panel that embeds official YouTube playback from a pasted URL
- Daily and weekly statistics derived from completed focus sessions only
- Local persistence through a versioned `localStorage` adapter
- Dark, keyboard-accessible interface

## Requirements

- Node.js 22 or later
- npm 10 or later

## Local development

Install dependencies and start the Next.js dev server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Quality checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

`npm start` serves the production build after `npm run build`.

## How guest data is stored

Lumen writes JSON to `localStorage` under `lumen.v1.*` keys:

- Timer settings and a snapshot of the active timer
- Tasks and the selected active task
- Completed focus-session history
- The last YouTube URL and music-panel collapsed state
- An anonymous local guest id for future account migration

This is not a backup. Clearing site data, using another browser, or another device will not keep your history. Use **Settings → Reset local data** to delete it on purpose.

Guest profile data remains in localStorage. The YouTube playlist importer uses a separate short-lived, encrypted, HttpOnly cookie for its temporary access token; it is not part of the guest profile and is cleared after playlist browsing ends or the dialog closes.

## YouTube Focus Music

Paste a YouTube or YouTube Music URL and choose **Load**. Supported examples:

- `https://www.youtube.com/watch?v=VIDEO_ID`
- `https://youtu.be/VIDEO_ID`
- `https://www.youtube.com/playlist?list=PLAYLIST_ID`

Playback uses the official YouTube IFrame Player API. Lumen does not download, extract, or re-host audio. Some videos cannot be embedded. Ads, age restrictions, and regional limits are controlled by YouTube. Loading the player may allow Google to collect data under Google’s policies. The player is independent of the timer: pausing a Pomodoro does not pause the music.

### Import playlists from YouTube

The Music page can import playlists owned by the Google account you authorize. Imports save playlist metadata and the canonical playlist URL to the existing local guest music library. They do not download or copy videos or audio. The API does not expose a user's complete list of playlists saved from other creators; continue to add those with the existing paste-a-link flow.

#### Environment variables

Copy `.env.example` to `.env.local` and fill in these server-only values. Do not commit `.env.local` or expose these variables with a `NEXT_PUBLIC_` prefix.

```dotenv
YOUTUBE_API_KEY=YOUR_API_KEY_HERE
GOOGLE_CLIENT_ID=YOUR_GOOGLE_OAUTH_CLIENT_ID
GOOGLE_CLIENT_SECRET=YOUR_GOOGLE_OAUTH_CLIENT_SECRET
APP_URL=http://localhost:3000
```

For production, set `APP_URL` to the site's HTTPS origin (for example `https://focus.example.com`) with no trailing slash or path. Set the same values in your production host's server environment. The API key, OAuth client ID, and client secret are configured in Google Cloud Console; `APP_URL` is the origin being deployed.

#### Google Cloud Console setup

1. Create or select a Google Cloud project and enable **YouTube Data API v3** in **APIs & Services → Library**.
2. Configure **Google Auth Platform** (or **APIs & Services → OAuth consent screen**): choose the audience that matches the app, add the app name, support email, and developer contact email, then add the `https://www.googleapis.com/auth/youtube.readonly` scope. This is read-only access used to list the signed-in account's own playlists.
3. If the app is **External** and remains in **Testing**, add each Google account that will try the importer under **Audience → Test users**. Accounts not listed there cannot authorize while the app is in testing. Follow Google's verification and publishing steps before making an external app generally available.
4. Create an OAuth client with application type **Web application**. Add these exact **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/youtube/callback`
   - Production: `https://YOUR_PRODUCTION_DOMAIN/api/youtube/callback`
5. Copy the OAuth client ID to `GOOGLE_CLIENT_ID` and its secret to `GOOGLE_CLIENT_SECRET`. Create an API key and set it as `YOUTUBE_API_KEY`; restrict the key to **YouTube Data API v3**. The server sends this key only from its route handler.
6. Copy `.env.example` to `.env.local`, set `APP_URL=http://localhost:3000`, and paste the credentials into `.env.local`. For production, set `APP_URL` to the production origin and add the same secrets in the host's environment settings.

The callback uses OAuth authorization code flow with PKCE and a state check. The app requests online access and does not request a refresh token. The access token stays in a short-lived, encrypted, HttpOnly cookie dedicated to this import flow; playlist API calls happen on the server. The cookie is cleared after the last page of playlists is fetched or when the import dialog closes. Google credentials are never written to guest-profile local storage.

#### Testing

Run the app with `npm run dev`, sign into a Google account listed as a test user, then open **Music → Your library → Import from YouTube**. Test selection, importing, duplicate detection, cancellation, and manual URL import. For production, use the HTTPS `APP_URL`, register the matching production callback URI, and configure the OAuth consent screen and verification status for the intended audience.

## Architecture notes

- `src/features/timer` owns timer state as a reducer. Remaining time is calculated from an absolute deadline, not by subtracting one second per tick.
- `src/lib/storage.ts` is the only module that talks to `localStorage`.
- Tasks, sessions, and guest identity are modeled so a later authenticated backend can replace local storage without rewriting the UI.
- Collaborative study rooms are not implemented. The header includes a disabled **Rooms** label as a future-facing hint only.

## Testing

Vitest covers timer calculations, pause/resume, skip/reset, exactly-once completion, task updates, YouTube URL parsing, stats aggregation, and malformed storage payloads.

## Self-hosting later

This MVP is a standard Next.js application (`next build` / `next start`). When you are ready to host it on an Ubuntu server, a reverse proxy and HTTPS should sit in front of the Node process. Do not treat this README as a completed production deployment guide; no server, domain, or TLS setup is included yet.

## Known limitations

- Data is local to one browser.
- YouTube autoplay is not attempted; you must press play on the embedded player.
- Browser notification support varies; permission is requested from Settings.
- Completion chime uses the Web Audio API and stays off until enabled.
- Study rooms, accounts, and server sync are out of scope for the MVP.

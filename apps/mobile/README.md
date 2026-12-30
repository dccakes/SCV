# OSWP mobile

The couple's companion app, built with Expo (React Native). Android first; iOS is not set up yet.

- **Etta** is the home screen: chat, photos, and the numbers couples check most.
- **Guests** and **Wedding** are quick lookups: RSVPs, contact details, events, tasks, booked vendors.
- OSWP appears in Android's share menu, so a link, text or photo from any app can go to Etta.

It is a client of the existing API. There is no business logic here: data comes from tRPC
(`/api/trpc`), chat from `/api/etta`, and sign-in from Better Auth.

## Run it

The app imports API **types** and a few dependency-free helpers from the web app's `src/`, so install
both. They keep separate lockfiles because Expo pins its own React version.

```bash
npm install            # in the repository root
cd apps/mobile
npm install
cp .env.example .env.local   # set EXPO_PUBLIC_API_URL to use a local server
npm run android        # needs Android Studio, or a phone with USB debugging
```

```bash
npm test
npm run type-check
npm run build:apk      # android/app/build/outputs/apk/release/app-release.apk
```

`build:apk` signs with the Android debug key. That is fine for installing on your own phone, but the
Play Store needs a private upload key.

## Rules that are easy to break

- **Server first.** `src/lib/auth.ts` must trust the `oswp://` scheme, so a server without that change
  rejects sign-in from the app.
- **Import only types from `~/server`.** Anything else pulls server code into the app. Runtime imports
  are limited to `~/lib` files without dependencies (see `metro.config.js`).
- **Match the server's tRPC and AI SDK versions.** `@trpc/*` types must match exactly, and the chat
  stream format can change between `ai` releases.
- **Mutations need the `x-expected-wedding-id` header.** The app only reads over tRPC today, so it
  does not send it yet.

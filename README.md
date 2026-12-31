# PetFinance

An expense tracker for two. Log spending, split bills, see who owes whom, and raise a pet together. Open it on a phone and add it to the home screen to use it like an app.

**Live app: [pet-finance-myself.firebaseapp.com](https://pet-finance-myself.firebaseapp.com)** (sign in with Google)

## Deploy your own

You need a Google account, Node.js 22 or newer, and a Firebase project on the Spark plan, which is free and needs no card.

1. Open the [Firebase console](https://console.firebase.google.com) and create a project. Google Analytics is not needed. Note the **Project ID**.
2. In that project, open Authentication, click Get started, choose Google, enable it and save.
3. In this folder, run:

   ```sh
   npm install
   npm run deploy -- <Project ID>
   ```

   The first run opens a browser to sign in. Use the Google account that owns the project.

The script creates the database in Singapore, publishes the security rules and the site, then prints the link. It saves the Project ID in `.firebaserc`, so later deploys only need `npm run deploy`.

Use the `firebaseapp.com` link. Google sign-in on Safari works only when the site and the sign-in page share a domain. The `web.app` link redirects there.

## Development

```sh
npm run dev          # http://localhost:5173 with local Firebase emulators, needs Java 21 or newer
npm test             # money, dates and pet logic
npm run test:rules   # database privacy rules, needs Java
npm run test:e2e     # two accounts at once in a real browser, needs Java
```

The Google sign-in popup does not work with the emulators, so tests sign in with `window.signInAs('name')`. It exists only in emulator mode.

## Structure

The browser talks to Firebase directly. There is no separate backend server.

- `src/domain`: money, dates and pet logic, independent of Firebase
- `src/data`: Firestore reads and writes, and sign-in
- `src/ui`: screens
- `firestore.rules`: who can read and write what

| Stored in | Who can see it |
| --- | --- |
| `users/{uid}/entries`: personal expenses | Only the owner |
| `groups/{id}`: the pet and member names | Group members |
| `groups/{id}/entries`, `offsets`: shared bills | Group members |
| `invites/{code}`: invitations | Anyone signed in who has the code |

Amounts are stored as whole satang (1 baht = 100 satang).

Built with React, TypeScript, Vite, and Firebase (Authentication, Firestore, Hosting).

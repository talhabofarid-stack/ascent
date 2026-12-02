# ASCENT Versus Arcade — Supabase setup

ASCENT Versus Arcade uses short room codes for two players on separate devices. It now includes ten quick minigames. The static GitHub Pages site talks directly to Supabase through narrowly scoped database functions and does **not** need a separate app server.

## What you need

- A Supabase project.
- Access to its **SQL Editor** and **Project Settings → API**.
- The public Project URL and public **anon/publishable** key.

> Never use a `service_role` key, database password, personal access token, or any other private credential in this repository or in `multiplayer-config.js`.

## 1. Create the Supabase project

1. Go to [Supabase](https://supabase.com/dashboard) and create a project.
2. Choose a strong database password and keep it in Supabase only. ASCENT never needs that password.
3. Wait until the project is ready.

## 2. Install the room schema and migrations

1. Open **SQL Editor** in the project.
2. Run the complete original schema in `supabase/migrations/20261121_create_ascent_versus.sql` once.
3. Run these migrations in order after the original schema:
   - `supabase/migrations/20261121_fix_ascent_versus_pgcrypto_schema.sql`
   - `supabase/migrations/20261121_add_ascent_versus_drones.sql`
   - `supabase/migrations/20261202082557_add_ascent_versus_arcade_modes.sql`
   - `supabase/migrations/20261202084340_add_ascent_versus_extra_modes.sql`

The schema and migrations create:

- seven English-only word categories, including **FACIAL EXPRESSIONS**;
- private room, player, and accepted-answer tables, including validated cosmetic flight-drone keys;
- **ten game modes**: Word Sprint, Letter Lock, Word Chain, Signal Scramble, Math Dash, Number Sequence, Memory Matrix, Cipher Pulse, Prime Pulse, and Reaction Gate;
- secure RPC functions for room creation/joining, round starts, answer checking, reaction timing, state polling, and leaving;
- row-level security with **no direct browser table access**.

Supabase independently validates category words, starting letters, puzzle solutions, reaction windows, and scores against the database clock. Puzzle answers and accepted-answer lists remain private until a round closes. Memory Matrix shows its arrow sequence only during the shared three-second ready countdown; the room-state RPC removes it as soon as play begins. The browser uses narrowly scoped RPC functions that require each player's opaque room credential.

Both Arcade migrations are additive; the four-argument legacy Word Sprint room RPC remains compatible with existing clients.

## 3. Get the two public browser values

Open **Project Settings → API** and copy:

1. **Project URL** — it looks like `https://your-project-ref.supabase.co`
2. **Publishable key** (or the legacy **anon** key)

These are intended to be visible in a browser application. They are not administrative credentials.

## 4. Give the public values to the ASCENT maintainer

The maintainer should place them in `multiplayer-config.js`:

```js
window.ASCENT_MULTIPLAYER = Object.freeze({
  url: 'https://your-project-ref.supabase.co',
  anonKey: 'your-public-anon-or-publishable-key'
});
```

Then deploy the changed file with the rest of the Versus Arcade feature. Do **not** commit a service-role key.

## How rooms work

- Before opening or joining, each player selects one of six flight drones. The selection, callsign, and launch line are cosmetic only; they are visible to the other player but never affect timing, categories, or scoring.
- A host receives a six-character code such as `N7K4QP`.
- One guest joins with that code from another device.
- The host chooses one mode before opening the room: **Word Sprint** (25-second category race), **Letter Lock** (category words match a server-chosen first letter), **Word Chain** (both players extend one shared, unique-word chain), **Signal Scramble** (decode a shuffled English word), **Math Dash** (solve an arithmetic challenge), **Number Sequence** (find the next number in a fixed-step series), **Memory Matrix** (repeat a six-arrow sequence), **Cipher Pulse** (decode a Caesar-shifted category word), **Prime Pulse** (classify a server-picked number), or **Reaction Gate** (tap only after green; false starts score zero).
- The host starts a shared round. Supabase creates the challenge and enforces answer checks, start/end timestamps, reaction timing, and points on the database clock rather than either device clock. Word Sprint, Letter Lock, Word Chain, Signal Scramble, and Cipher Pulse use the shared English answer bank.
- Realtime Broadcast sends data-free “refresh” signals for faster score/state updates; secure RPC polling keeps rooms correct if a browser or project blocks Broadcast. No raw game table is added to Realtime database replication.
- Word Sprint and Letter Lock let both players score the same valid word independently; each player cannot repeat their own word. Word Chain is a single shared chain: each accepted word is unique across both players and the server advances the required starting letter. Puzzle modes award one server-checked solve per player. Reaction Gate uses the Supabase clock to measure reaction time.
- Invalid category words are rejected locally where possible. Puzzle guesses and stale or duplicate Word Chain attempts are sent for immediate server validation but are not stored when rejected. Accepted submissions, a display name, selected cosmetic drone key, room code, score, and temporary opaque room credential are used only to run the room. The credential remains in the browser session; Supabase stores only its SHA-256 hash.
- Each open browser sends a lightweight room-state heartbeat. If the other player stops responding for about 12 seconds, the lobby labels them as reconnecting and the host cannot start a fresh round until they return. An explicit **Leave room** removes a guest and returns the host to the one-player lobby; a host leaving closes the room for both players.
- Rooms expire after two hours. The database cleans expired rooms when the service is used; for stricter retention, enable a scheduled Supabase cleanup that runs `select public.ascent_cleanup_expired_rooms();`.

## Verification checklist

After configuration, test with two separate browsers/devices:

1. Open `versus.html` on both and choose different cosmetic flight drones.
2. Host selects any of the ten games, creates a room, and shares the six-character code; the guest joins that room on the second device.
3. Confirm both see the same selected game and lobby players.
4. Try Word Sprint and Letter Lock; valid category words and points should synchronize, and repeated or wrong-letter answers should not count.
5. Try Word Chain; alternate accepted links from the shared letter and confirm a used word or stale starting letter is rejected.
6. Try Signal Scramble, Math Dash, Number Sequence, Memory Matrix, Cipher Pulse, and Prime Pulse; correct answers should be accepted by Supabase and wrong guesses should remain unscored. For Memory Matrix, confirm the sequence disappears when the ready countdown ends.
7. Try Reaction Gate; an early tap must score zero, while a green-light tap is timed and scored by the Supabase server.
8. Confirm results reveal the round's accepted submissions only after it closes and that each drone remains cosmetic.
9. Check that direct raw-table requests are denied for the anon key; the browser should use only the secure RPC endpoints.

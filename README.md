# Boole

A code-breaking deduction game with endless generated puzzles, in English and Portuguese.

The secret code has three digits from 1 to 5. Each verifier secretly checks one rule from its
card; test codes against the verifiers to work out the rules, and from them the only code that
passes them all.

## Run

    cp .env.example .env      # then set PUZZLE_SALT to a long random string
    docker compose up -d --build

The game is served on port 3000 (change `BOOLE_PORT` in `.env`).

Without Docker: `npm start` (Node 20+, no dependencies). Tests: `npm test`.

## How it works

- `server/cards.js`: the criteria library. Each card is a list of rules (a test plus EN/PT text).
- `server/generator.js`: builds a puzzle from `(difficulty, seed, PUZZLE_SALT)`. Every puzzle has
  exactly one solution and no redundant verifier.
- `server/server.js`: serves `public/` and the API. Solutions never leave the server:
  `GET /api/puzzle`, `POST /api/test`, `POST /api/solve`.
- `public/`: the client. Progress and notes are kept in the browser's localStorage.

A puzzle is identified by its URL (`/?d=easy&s=ABC123`), so links can be shared. "Today's puzzle"
uses the date as the seed, so everyone gets the same one.

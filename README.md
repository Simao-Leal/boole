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

## Classroom rooms

A teacher opens **Classroom**, chooses how many puzzles of each difficulty, and gets a five-letter
room code plus a leaderboard page to show on screen. Students open the site, choose Classroom and
join with the code and a name. When the teacher presses Start, everyone gets the same puzzles.

- Scoring: most puzzles solved wins; ties go to fewer rounds, then fewer tests (over solved puzzles).
- Each student gets one answer attempt per puzzle. Rounds and tests are counted on the server.
- Rooms are saved in `DATA_DIR/rooms.json` (the `boole-data` volume in Docker) and deleted after 7 days.
- The teacher's controls belong to the browser that created the room; anyone else opening
  `/?host=CODE` sees the leaderboard read-only.

## How it works

- `server/rooms.js`: classroom rooms, players, and the leaderboard.
- `server/puzzles.js`: puzzle cache shared by solo play and rooms.
- `server/cards.js`: the criteria library. Each card is a list of rules (a test plus EN/PT text).
- `server/generator.js`: builds a puzzle from `(difficulty, seed, PUZZLE_SALT)`. Every puzzle has
  exactly one solution and no redundant verifier.
- `server/server.js`: serves `public/` and the API. Solutions never leave the server.
- `public/`: the client (`game.js` is the board; `solo.js`, `room.js` and `host.js` are the three
  ways to use it). Solo progress and all notes are kept in the browser's localStorage.

A puzzle is identified by its URL (`/?d=easy&s=ABC123`), so links can be shared. "Today's puzzle"
uses the date as the seed, so everyone gets the same one.

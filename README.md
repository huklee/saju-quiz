# Saju Quiz

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node 20+](https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white)
![Vanilla JS](https://img.shields.io/badge/frontend-vanilla%20JS-F7DF1E?logo=javascript&logoColor=black)
![Vercel](https://img.shields.io/badge/deploy-Vercel-000000?logo=vercel&logoColor=white)
![Upstash Redis](https://img.shields.io/badge/storage-Upstash%20Redis-00E9A3?logo=upstash&logoColor=white)
![UI: Korean](https://img.shields.io/badge/UI-Korean-lightgrey)
[![Last commit](https://img.shields.io/github/last-commit/huklee/saju-quiz)](https://github.com/huklee/saju-quiz/commits/main)
[![Top language](https://img.shields.io/github/languages/top/huklee/saju-quiz)](https://github.com/huklee/saju-quiz)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](#contributing)

![The title slide: 14 characters from the sample data](docs/screenshots/deck-title.jpg)

A live, phone-based quiz for a team year-end party. Each teammate's **saju** (Korean four-pillars astrology, computed from their birth date) is matched to an animated-film character and a light-hearted fortune for 2027 (the year of the Red Sheep, 丁未). The host presents slides; everyone answers "whose saju is this?" on their phone, with live scoring.

- No framework: static HTML/CSS/JS, a few Vercel functions (Node) and Upstash Redis.
- Runs locally with one dependency ([`lunar-javascript`](https://www.npmjs.com/package/lunar-javascript)) and a single Node server (in-memory storage).
- Birth dates are encrypted in the browser; the server never sees them in plain text.
- The UI and the generated content are in Korean.

## Features

- **Live quiz**: the host deck drives the game; players join by QR and answer on their phones. Faster correct answers score more, with streak bonuses, and the deck shows a live leaderboard and chat.
- **Encrypted birth-date intake**: players submit their birth date, calendar (solar/lunar) and optional birth time. They are encrypted with RSA-OAEP in the browser and can only be opened in the host's browser with a passphrase.
- **Saju pipeline**: the server computes each person's pillars and five-element counts, then builds a prompt for Claude (or any LLM) plus a JSON template. Paste the answer back to apply it to the slides.
- **Partial selection**: choose which people go into the prompt and the slides (at least 4).
- **Presets**: save the applied result under a name, browse what each preset contains, and load it back.
- **Fine-tuning**: replace one person's reading, add a team-wide element reading, reshuffle the quiz without touching the content, or redraw only the choices. Choices never offer someone already revealed as an answer, and mix in members outside the quiz, so the last questions stay open.
- **Character photos**: upload and crop a photo per character; it is reused whenever that character appears again.
- **Anonymous mode**: a button on the title slide swaps every teammate's name for a random animal, everywhere (slides, choices, answers, phones), so the deck can be shown or shared without real names. The same animals stay across reloads.

## Screenshots

All screenshots use the bundled sample data: placeholder teammates (팀원 A to N) and made-up birth dates.

| Answer slide | Team element total |
| --- | --- |
| ![Answer slide: the character card, the 2027 fortune and three luck gauges](docs/screenshots/deck-answer.jpg) | ![Team element total: radar chart, per-element bars and the team reading](docs/screenshots/deck-elements.jpg) |

| Player phone (`/play`) | Host list (`/birthday-list`) |
| --- | --- |
| <img src="docs/screenshots/play-phone.jpg" alt="Player phone: the question card and answers 1 to 4" width="300"> | <img src="docs/screenshots/birthday-list.jpg" alt="Host list: decrypted sample birth dates and a preset preview" width="420"> |

With anonymous mode on, names become animals:

| Question slide (anonymous) | Best project combos (anonymous) |
| --- | --- |
| ![Question slide in anonymous mode: the four choices are animal names](docs/screenshots/anon-question.jpg) | ![Best project combos in anonymous mode: every teammate shown as an animal](docs/screenshots/anon-combos.jpg) |

## Screens

| Path | Who | What |
| --- | --- | --- |
| `/` | Host | The slide deck, behind a deck password (`middleware.js`). Press **H** for the side panel: join QR, live scores and chat. |
| `/play` | Players | Join with a name, pick answer 1 to 4, chat. |
| `/birthday` | Players | Enter a birth date; it is encrypted before it is sent. |
| `/birthday-list` | Host | Open the list (host PIN + passphrase), build the saju prompt, apply results, manage presets. |
| `/character` | Host | Upload and crop character photos (host PIN). |

## Quick start (local)

Requires Node 20 or later.

```sh
git clone https://github.com/huklee/saju-quiz.git
cd saju-quiz
(cd public && npm install)
echo 0000 > .host-pin                 # host PIN for local use (git-ignored)
BIRTHDAY_PASS='choose-a-passphrase' node tools/birthday-keys.mjs make   # only needed for /birthday
./run.sh                              # http://127.0.0.1:58451  (PORT=3000 ./run.sh to change)
```

Notes:

- The local server does not run `middleware.js`, so the deck opens without a password.
- Everything is kept in memory and is lost when the server restarts.
- To let phones join, put an HTTPS proxy in front (for example `tailscale serve` or `cloudflared`).
- Locally, register the wrapped key with `node tools/birthday-keys.mjs register http://127.0.0.1:58451 .host-pin` after starting the server.

## Deploying to Vercel

1. Create an Upstash Redis database (Vercel Marketplace or directly) and set these environment variables on the project:

   | Variable | Meaning |
   | --- | --- |
   | `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Upstash REST URL and token (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work) |
   | `HOST_PIN` | Host PIN for the score panel, the birthday list, applying results and photos |

2. Create the deck password file (see [Deck password](#deck-password)).
3. If you collect birth dates, create the encryption keys (see [Birth-date encryption](#birth-date-encryption)).
4. Deploy the `public` folder:

   ```sh
   cd public && npx vercel deploy . --prod --yes
   ```

`vercel.json` only sets `cleanUrls` (`/play.html` → `/play`) and the function region. Deploy exclusions live in `public/.vercelignore`, separate from `.gitignore`, so the git-ignored `deck-secret.js` and `birthday-key.json` are still deployed.

### Deck password

The deck (`/`, `app.js`, `host.js`) asks for a password. Only hashes are used, and they are read from `public/deck-secret.js`, which is git-ignored.

```sh
cd public
cp deck-secret.example.js deck-secret.js
node -e 'const c=require("crypto");console.log("CHECK ",c.createHash("sha256").update("ye27-check:"+process.argv[1]).digest("hex"));console.log("COOKIE",c.randomBytes(32).toString("hex"))' 'your-deck-password'
```

Put the two values into `CHECK` and `COOKIE`. `COOKIE` is the login cookie's value itself, so keep it private. Changing it signs everyone out.

### Birth-date encryption

- `/birthday` encrypts `{date, calendar, time}` in the browser with the public key in `public/birthday-key.json` (RSA-OAEP 3072). The server stores only the name and the ciphertext; a second entry under the same name replaces the first.
- The private key is wrapped with a passphrase (PBKDF2, 600,000 iterations, then AES-GCM) and stored on the server. `/birthday-list` unwraps it in the browser when the host types the passphrase.

```sh
BIRTHDAY_PASS='your-passphrase' node tools/birthday-keys.mjs make
#  -> public/birthday-key.json (public key) and .birthday-wrapped.json (wrapped private key backup), both git-ignored
(cd public && npx vercel deploy . --prod --yes)
node tools/birthday-keys.mjs register https://<your-deployment> .host-pin
```

`register` never overwrites a key that is already on the server; delete `birthday:privkey` in Upstash first to replace it. If the passphrase is lost, entries already collected cannot be opened.

## Running the event

1. **Collect birth dates**: send players the `/birthday` link.
2. **Open the list**: on `/birthday-list`, enter the host PIN, then the passphrase.
3. **Choose people**: in the bulk copy section, tick who to include (everyone by default, at least 4). Only ticked people go into the copied list, the prompts, the template and the applied result.
4. **Get the saju prompt**: "사주 프롬프트 복사" copies a prompt with the computed pillars, day master and element counts plus a JSON template. Birth dates themselves are not in the prompt. Paste it into Claude.
5. **Apply the result**: paste the JSON answer and press "슬라이드에 적용" twice. Results with unfilled `<...>` placeholders are rejected. The result is stored as `saju:data`, and the deck uses it instead of `data.json`.
6. **Fine-tune (optional)**
   - Replace one person's character and reading; name, elements, photo and quiz stay.
   - Add the team-wide element reading for the team-total slide.
   - Reshuffle the quiz order and choices only.
   - Reset to the sample data in `data.json`.
7. **Presets**: save the applied result (readings, quiz, combos, team reading) under a name, up to 20. Picking a preset shows each person's character, title, strongest element and keywords, plus the quiz order and combos. "슬라이드에 불러오기" (press twice) puts it back on the slides. Presets need only the host PIN.
8. **Photos**: upload character photos on `/character`. Photos are stored per character name, so they survive new saju results.
9. **On the day**
   - Open the deck and press **H** (host PIN once).
   - Players scan the QR and join on `/play`.
   - Just advance the slides: a question slide opens that question on phones, and the answer slide scores it.
   - After a rehearsal, "점수 초기화" (press twice) clears players, scores, answers and chat.
   - Afterwards, "연결 끊기" (press twice) makes every open screen stop polling, so Upstash usage drops to zero. "다시 연결" resumes.

Slide order: title, rules, practice question, 9 scored questions grouped by theme, character gallery, element groups, team element total, top-3 fortunes, best combos, final ranking, ending.

## Scoring

- A correct answer scores 500 to 1,000 points, decreasing over 20 seconds.
- Each consecutive correct answer adds a +100 streak bonus, up to +500.
- A wrong answer or no answer scores 0 and breaks the streak.
- The practice question does not count; the ranking is the total over the 9 scored questions.

Everything (joins, opened questions, answers, reveals, chat, resets) is appended to one event log. Every screen fetches new lines once a second and computes the scores itself (`public/game.js`); the server only stores the log.

## Project layout

```
README.md
LICENSE
docs/screenshots/         README screenshots (sample data only)
run.sh                    starts the local server (passes .host-pin as HOST_PIN)
server.mjs                local Node server: static files + /api/* with in-memory stores
prompts/saju-prompt.md    prompt for writing data.json-shaped saju JSON from scratch
tools/birthday-keys.mjs   creates and registers the birth-date encryption keys
public/                   deployed to Vercel as-is
  index.html, app.js      the deck
  host.js                 host side panel (QR, scores, chat)
  game.js                 event log -> scores (shared by deck and phones)
  play.html, play.js      player screen
  birthday.html           birth-date form
  birthday-list.html      list, saju prompt and apply, presets
  character.html          character photos
  data.json               sample data (14 placeholder teammates)
  img/m01-m14.jpg         sample photos (credits below)
  middleware.js           deck password gate (Vercel Routing Middleware)
  deck-secret.example.js  template for the git-ignored deck-secret.js
  api/                    Vercel functions
    _core.js      log.js        event log: joins, answers, scoring events, chat
    _saju.js      saju.js       pillars, prompts, applying results, presets
    _birthday.js  birthday.js   encrypted birth dates
    _character.js character.js  character photos
    _pin.js                     host PIN check with lockout
    _redis.js                   Upstash REST client shared by the functions
```

Files starting with `_` hold the logic and take their storage as a parameter, so the Vercel functions (Upstash) and the local server (memory) share the same code.

## Data format (`public/data.json`)

Used as-is until a saju result is applied. It ships with placeholder teammates A to N.

- `event`: title, subtitle, date and rules text. Set `sample` to `false` once real data is in, to hide the sample notice.
- `members[]`: `id`, `name`, `theme` (`breakthrough`, `strategy`, `chemistry` or `intuition`), `character`, `title`, three `keywords`, `reason`, `elements` (counts of wood, fire, earth, metal, water), `nature`, `clue` (a work-life hint), `y2027` (fortune, lucky items, caution), `image`, `imageAlt`, `credit`
- `quiz`: `practice` (member id), `main` (9 member ids), `choices` (4 names per question, in answer order 1 to 4)
- `combos[]`: best pairings of 2 or 3 members, ordered so their strongest elements feed each other
- `themes`, `elementInfo`, `year`, `ending`: slide text

## Storage keys (Upstash)

| Key | Content |
| --- | --- |
| `quiz:log` | event log (joins, answers, chat) |
| `pin:fails` | failed PIN counter: 10 failures in 15 minutes lock all PIN checks for 15 minutes |
| `birthday:people` | names and encrypted birth dates |
| `birthday:privkey` | passphrase-wrapped private key |
| `saju:data` | the saju result currently on the slides |
| `saju:presets` | saved presets (hash: name to result) |
| `char:img:<character>` | character photo (JPEG) |

## Security and privacy

- Birth dates are encrypted in the browser; the server and Upstash hold only ciphertext. When the host applies results, the decrypted dates are sent once to compute the pillars and are not stored.
- Every host action requires `HOST_PIN`, with a lockout after repeated failures.
- The applied result (`GET /api/saju`) is readable without a PIN because the deck needs it. It contains names, characters and element counts; the prompt tells the model not to include birth dates, ages or zodiac animals.
- These files are git-ignored and must never be committed:

  | File | Why |
  | --- | --- |
  | `.host-pin` | host PIN |
  | `.birthday-wrapped.json` | wrapped private key backup |
  | `public/deck-secret.js` | deck password hash and login cookie value |
  | `public/birthday-key.json` | per-deployment public key (made by `tools/birthday-keys.mjs make`) |
  | `.vercel/`, `.env*` | Vercel project link, environment variables |

## Contributing

Issues and pull requests are welcome. Please keep the project dependency-free on the front end, follow the existing structure (logic in `api/_*.js`, storage injected), and never commit PINs, keys, passphrases or real birth dates. Check a change locally with `./run.sh` before opening a pull request.

## License

The code is released under the [MIT License](LICENSE).

The sample photos in `public/img/` are from Wikimedia Commons and keep their own licenses (CC0, public domain, CC BY 2.0, CC BY-SA 2.0/3.0/4.0). The author, license and source page of each one are in the `credit` field of its member in `data.json`, and the slides show the author and license on each card. Character names belong to their owners and are used only as quiz text; no character artwork is included.

# HUMAN 3D

Explore the human body. Understand every detail.

An interactive anatomy lab for the browser: 1,637 separate structures from a real anatomical dataset, which you can turn, take apart, see through, search and read about.

**Status: ready to deploy, not published yet.** The 3D workspace, cross-sections, comparison, learning tools, server, accounts and HUMAN AI are working. See the [roadmap](docs/ROADMAP.md).

> For education only. HUMAN 3D is not a medical device. It does not diagnose, and it does not replace a health professional.

## Run it

Requires Node.js 24, [MongoDB](https://www.mongodb.com/docs/manual/installation/) running on this computer, and a browser with WebGL 2.

```bash
npm install
npm run dev        # http://localhost:5173
```

The first start fills the `human3d` database with the anatomy content, and later starts update it when it changed. No settings are needed for development. To change one, copy `server/.env.example` to `server/.env`.

Without MongoDB the server stops with a message, and the app still works: only accounts are missing.

| Command | What it does |
| --- | --- |
| `npm run dev` | App on port 5173 and API on port 4000 |
| `npm run build` | Production build in `client/dist` |
| `npm start` | Serves the API and the production build from one address |
| `npm run seed` | Writes the anatomy content to the database again, even if it did not change. Accounts and progress are kept |
| `npm run check:deploy -- https://…` | Checks a published site from the outside |
| `npm run admin -- person@example.com` | Makes an existing account an administrator |
| `npm test` | Unit, component and API tests (Vitest). Needs MongoDB |
| `npm run test:e2e` | Browser tests against the production build and the real server (Playwright). Needs MongoDB |
| `npm run assets:fetch` | Downloads the raw anatomical data, about 140 MB. Only needed to change the models |
| `npm run assets:build` | Rebuilds the models in `client/public/models` |

The browser tests need Chromium once: `npx playwright install chromium`. Tests use their own databases, whose names start with `human3d_test_`.

The browser tests draw the 3D body on the processor. If they time out while other programs are busy, run them one at a time: `npm run test:e2e -w client -- --workers=1`.

## Accounts and roles

An account is optional. It keeps progress, scores and bookmarks the same on every device. What was done before signing in is added to it.

| Role | Can also |
| --- | --- |
| `USER`, `STUDENT` | Nothing more. The two have the same rights for now |
| `EDUCATOR` | See quiz results over all accounts, without names |
| `SUPER_ADMIN` | See accounts and account events, change roles, disable accounts |

New accounts are `USER`. Create one on the website, then run `npm run admin -- your@email` for the first administrator.

**Password reset** needs a mail server (`SMTP_URL`). Without one, the link appears in the server's log in development, and reset is off in production.

## Production

The site is prepared for Render and MongoDB Atlas. [DEPLOYMENT.md](docs/DEPLOYMENT.md) has the steps, the settings, what it costs, and what to do before the public can use it.

## Use the workspace

- **Drag** to rotate, **right-drag** to pan, **scroll** or pinch to zoom.
- **Click** an organ to select it whole. Click it again to select the part under the pointer.
- **Eye icons** cycle a system through visible, transparent and hidden.
- **Section** cuts the body with a sagittal, coronal or transverse plane. Move it with the slider, cut from the other side, or click a structure on the cut face. With a structure selected, the plane passes through it.
- **Compare** opens two structures side by side: `/compare?a=aorta&b=heart`.
- The address always holds the current system and structure: `/explore?system=cardiovascular&structure=heart`.

## Learn

- **Learning center** (`/learn`): five guided tours, nine quizzes, and cards for each of the twelve systems.
- **Tours** play in the workspace: `/explore?tour=digestive&stop=4`. You can look around at any stop and come back to it.
- **Bookmark** a structure with the button next to its name.
- **Progress** (`/progress`): structures opened, tours, scores, bookmarks and days in a row. It is saved in the browser, and in your account when you are signed in. The same page can erase it.

## Ask HUMAN AI

`/ask` answers questions in English from the app's own entries. It needs no key, no account and no server, and questions stay in the browser.

- "What does the liver do?", "Which muscle bends the elbow?", "Compare the radius and the ulna", "Summarize the respiratory system". "Where is it?" works after an answer.
- Every anatomical statement is quoted word for word, with its textbook chapter and a link into 3D when a model exists.
- When the entries do not answer a question, it says so. Questions about symptoms or treatment are sent to a health professional.

## Shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| `/` | Search | `L` | Labels |
| `1` to `6` | Front, back, left, right, top, bottom | `F` | Full screen |
| `I` | Isolate | `R` | Reset |
| `H` | Hide | `+` `-` | Zoom |
| `X` | X-ray | `Esc` | Clear selection |
| `C` | Section on or off | | |

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [API](docs/API.md)
- [3D assets, sources and licenses](docs/ASSETS.md)
- [Known limitations](docs/LIMITATIONS.md)
- [Roadmap](docs/ROADMAP.md)

## Credits

3D body: BodyParts3D, © The Database Center for Life Science, licensed under [CC Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/). Lungs: Human Reference Atlas, CC BY 4.0. Both were modified; see [ASSETS.md](docs/ASSETS.md). These credits must stay visible in any deployment.

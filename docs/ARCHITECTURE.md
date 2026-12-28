# Architecture

An npm workspace with two packages: `client`, the app, and `server`, the API, built as a modular monolith.

```
tools/                     Asset pipeline: raw anatomical data -> optimized GLB packs + catalog.json
client/
  public/models/           Generated. One GLB per system, plus catalog.json
  src/
    data/                  Written content: systems, structure entries, references, tours, quizzes
    lib/                   Logic without UI: catalog (search, tree, lookups), appearance, section planes, comparison, quiz, study, HUMAN AI (ask.js), hooks
    store/useAtlas.js      Viewer state and every action on it, including the current tour stop
    store/useStudy.js      What the reader has done, saved in localStorage
    store/useAsk.js        The conversation with HUMAN AI, in memory only
    store/useAccount.js    Who is signed in, and sending progress to the server
    engine/                Three.js: model, materials, camera, picking, sections, labels
    features/landing/      Landing page
    features/workspace/    Anatomy workspace
    features/compare/      Comparison of two structures
    features/ask/          HUMAN AI
    features/privacy/      Privacy notice
    features/learn/        Learning center, quiz, cards, progress
    features/account/      Sign-in, registration, password reset, own account
    features/admin/        Results, accounts and account events
    components/            Shared UI (components/ui is shadcn/ui)
  tests/unit, tests/e2e
server/
  src/
    modules/               One file for each area of the API: auth, users, progress, anatomy, learning, analytics, administration
    models/                Mongoose schemas: content.js (anatomy, learning), account.js (people, progress)
    lib/                   Sessions, passwords, rate limits, mail, input checks and errors
    app.js, index.js       The Express app, and the program that starts it
    seed.js, make-admin.js Commands
  tests/                   Each file runs on its own database
```

## Data flow

```
catalog.json + data/*.js --> createCatalog() --> units (structure | organ | entry without a model)
                                                    |
user action --> useAtlas (Zustand) --> computeAppearance() --> one opacity per structure --> GPU
```

- `computeAppearance` is the only place that decides what is visible. Layers, isolation, X-ray, hiding and picking all follow it, so the interface cannot disagree with the scene.
- A **unit** is anything a person can select. An entry without a 3D model is a unit with `available: false`: it is searchable and readable, and it says why it has no model.

## Rendering

- Each system is merged into one geometry, so 641 vessels cost one draw call instead of 641. Every vertex stores the index of its structure.
- Per-structure state (opacity, highlight, color, fiber direction) lives in small data textures. Changing the state rewrites a few kilobytes, never the geometry.
- Two materials share each geometry. *Solid* is physically based, with baked ambient occlusion and procedural tissue detail; it dithers while fading, so depth stays correct. *Ghost* draws translucent shells. A pass with nothing to draw is skipped.
- Picking runs on the CPU: bounding boxes first, then triangles. It ignores translucent structures, so clicks pass through the skin.
- The canvas renders on demand. A still scene uses no GPU time.
- Packs load only when a visible system needs them, and are kept in memory once loaded. The first view needs two packs, 3.6 MB.

## Sections

The meshes are surfaces, so clipping alone would show hollow shells. `engine/slice.js` computes the real cut instead:

1. For each solid structure whose box crosses the plane, every crossed triangle gives one segment. Segments join into closed contours, and small gaps in a mesh are bridged.
2. Outer contours and holes are told apart by winding, then filled.
3. Faces are drawn from the largest to the smallest, so a structure inside another stays visible. The shaders discard the removed side.

Picking uses the same contours, so the structure under the pointer on the cut face is the one that gets selected. Cutting all 1,637 structures took 5 to 16 ms on average on the development machine, 36 ms at worst, so the cut follows the slider.

Coordinates are in meters, y up, feet at y = 0, facing +z. The body's left is +x.

## Learning

- **Facts are written once.** A tour stop names an entry and adds one linking sentence. A quiz question names an entry and one of its functions, its location, its system or its model. Both show the entry's own text and references.
- **Wrong options are chosen by hand** in `data/quizzes.js`, because an option picked at random can also be true. The tests check that each question has four different options, one right answer, and does not name it.
- **`useStudy` holds records, not totals.** The progress page computes every figure from them (`lib/study.js`), so the figures cannot drift. Saved data is checked when it is read, and damaged records are dropped.

## HUMAN AI

```
question --> assistant.ask() --> read: medical? which structures? which words are left? --> quotes + references + links
```

- **It quotes, it does not write.** `lib/ask.js` finds an entry or a sentence and returns it unchanged with its references. Its own text only frames the answer. A test asks about every entry in five ways and checks that each quote exists word for word in `data/`.
- **It says how sure it is.** Each answer has a `kind`: `answer`, `closest` (the entries do not answer this directly), `spelling`, `unknown`, `medical` or `about`. The shape is described at the top of `ask.js`.
- **The provider can be replaced.** The page only knows `lib/assistant.js`, whose one method is `ask({ question, about, catalog })`. To use a language model, add a route such as `POST /api/ai/ask` that holds the key, gives the model the matching entries and returns the same shape. The key must never reach the client. Keep the medical check in front of the model, and the local answers as the fallback.

## Server

- **The content files are the source.** `seed.js` turns `client/src/data` and `catalog.json` into database records. The server does this at its start when the files changed. The app keeps its own copy, so it works offline and without a server. The API serves the same content to other programs and marks quizzes.
- **Sessions, not tokens.** The cookie holds a random value and the database holds its hash. Signing out, disabling an account or changing a role therefore works at once. Expired sessions are removed by MongoDB.
- **Passwords** are hashed with scrypt from Node.js, with the settings stored next to each hash.
- **One address for app and API**, so no other site needs access and none is given. Requests that change something are refused when their `Origin` is foreign.
- **The privacy notice** (`features/privacy/Privacy.jsx`) describes what is saved, logged and sent. Change it together with the code.
- **Input** is checked with Zod before it reaches a query. Only plain strings, numbers and booleans get through, so a query cannot be injected.

## Keeping progress in step

```
action --> useStudy: records + outbox (localStorage) --> POST /users/progress/sync --> MongoDB
                 ^                                                    |
                 +------------ all records, then what still waits ----+
```

- Each action is an operation, applied by the same small rules in the browser (`lib/study-ops.js`) and on the server (`modules/progress.js`). The browser shows it at once and keeps it in `outbox` until the server has confirmed it.
- Sending a list twice gives the same result, so a lost answer does no harm.
- Signing in turns the records made without an account into operations. Records of another account are never mixed in: they carry the id of their `owner`.
- Two devices that change the same thing: the last one to reach the server wins. The latest visit and a finished tour are never lost.
- Quiz answers are sent, and the server marks them itself.

## Add content

- **Describe a structure:** add an entry to `client/src/data/content.js`. The key is the structure's name in lowercase without its side, such as `femur`, or an organ id. `npm test` checks that the entry is complete, cited and linked to existing structures.
- **Add a quiz question or a tour stop:** edit `client/src/data/quizzes.js` or `tours.js`. Before adding a wrong option, check that it is wrong for this question.
- **Add a reference:** add it to `client/src/data/references.js`. Only add pages you have opened.
- **Regroup or rename structures:** edit `tools/taxonomy.mjs`, then run `npm run assets:build`.
- **Replace or add a model:** see [ASSETS.md](ASSETS.md#replace-or-add-models).

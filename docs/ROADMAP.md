# Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 1. Foundation and 3D | Design system, landing page, workspace, 3D body, camera, selection, systems, information panel | Done |
| 2. Anatomy engine | Hierarchy, search, visibility, isolation, transparency, layers, views, cross-sections with a movable plane, comparison of two structures | Done |
| 3. Learning | Learning center, five guided tours, quizzes, cards, progress, bookmarks | Done |
| 4a. Server | Express, MongoDB, accounts and roles, synced progress, REST API and its documentation, results for educators | Done |
| 4b. HUMAN AI | Assistant that quotes the app's own entries, behind a replaceable provider | Done |
| 4c. Outside AI service | A provider that calls a language model through the server, limited to the same entries | Not started, optional |
| 5a. Launch preparation | Setup for Render and Atlas, automatic tests, own security review, accessibility and speed checks, privacy notice | Done |
| 5b. Launch | Publishing, review of the texts by an expert, independent security review, tests on real devices | Not started |

Tours, quizzes and cards read their facts from `client/src/data`, so that each fact is written and cited once. The same files are the source of the database, and HUMAN AI quotes them.

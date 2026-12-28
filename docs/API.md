# API

Base address: `/api`. Everything is JSON. In development, `http://localhost:5173/api` is forwarded to the server on port 4000.

## Conventions

- **Sign-in** is a cookie that scripts cannot read. There are no tokens to handle.
- **Requests that change something** must come from the app's own address. A request with a foreign `Origin` gets `403`.
- **Lists** accept `page` (from 1) and `limit` (1 to 100, default 20) and return `{ items, page, pages, total }`, unless the table says otherwise.
- **Unknown or misspelled parameters** are refused with `400`, not ignored.
- **Errors** always look like this. `fields` is present when a value can be corrected.

```json
{ "error": { "code": "invalid_input", "message": "Some of the information is missing or not valid.", "fields": { "email": "Enter a valid email address." } } }
```

| Status | Meaning |
| --- | --- |
| 400 | Something in the request is not valid |
| 401 | Sign-in needed, or wrong email or password |
| 403 | Not allowed for this role, wrong current password, disabled account, or foreign origin |
| 404 | Not found |
| 409 | Email already used, another account is signed in, or an administrator changing their own account |
| 429 | Too many attempts |
| 503 | Password reset without a mail service |

## Accounts

| Request | Body | Answer |
| --- | --- | --- |
| `GET /auth/me` | | `{ user }`, or `{ user: null }` |
| `POST /auth/register` | `name`, `email`, `password` (10 to 128 characters) | `201 { user }`, signed in |
| `POST /auth/login` | `email`, `password` | `{ user }` |
| `POST /auth/logout` | | `204` |
| `POST /auth/forgot-password` | `email` | `202 { delivery }`: `email` or `log`. The same whether or not the account exists |
| `POST /auth/reset-password` | `token`, `password` | `204`. Ends every session |
| `PATCH /users/me` | `name` | `{ user }` |
| `PUT /users/me/password` | `password`, `newPassword` | `204`. Ends every other session |
| `DELETE /users/me` | `password` | `204`. Erases the account and everything in it |

## Progress (sign-in needed)

| Request | Body | Answer |
| --- | --- | --- |
| `GET /users/progress` | | All records of the reader |
| `POST /users/progress/sync` | `user`, `ops` (at most 500) | All records after applying `ops` |
| `DELETE /users/progress` | | `204` |
| `GET /users/bookmarks` | | `{ items: [{ id, at }] }`, all of them |
| `POST /users/bookmarks` | `id` | `201 { id, at }` |
| `DELETE /users/bookmarks/:id` | | `204` |

`ops` is a list of what the reader did, oldest first. `at` is in milliseconds, `day` is the reader's own calendar day.

```json
[
  { "type": "visit", "id": "heart", "at": 1798320934797, "day": "2026-12-26" },
  { "type": "bookmark", "id": "heart", "on": true, "at": 1798320934797, "day": "2026-12-26" },
  { "type": "tour", "id": "digestive", "step": 3, "done": null, "at": 1798320934797, "day": "2026-12-26" },
  { "type": "card", "id": "femur", "known": true, "at": 1798320934797, "day": "2026-12-26" },
  { "type": "quiz", "id": "skeletal", "answers": { "function:femur:0": "femur" }, "at": 1798320934797, "day": "2026-12-26" },
  { "type": "day", "day": "2026-12-25" },
  { "type": "clear" }
]
```

An operation that is not valid is left out and the rest is applied. Sending the same list twice changes nothing.

## Anatomy (public)

| Request | Answer |
| --- | --- |
| `GET /anatomy/systems` | The 12 systems, not paged |
| `GET /anatomy/systems/:id` | One system with its main structures |
| `GET /anatomy/structures?system=&kind=&available=` | Structures, paged. `kind` is `structure`, `organ` or `entry` (described, but without a 3D model) |
| `GET /anatomy/structures/:id` | One structure with its text, references, related structures, parts and 3D file |
| `GET /anatomy/organs/:id` | The same, for organs only |
| `GET /anatomy/search?q=heart&system=&limit=` | `{ items }`, best match first, in the same order as the app |

## Learning

| Request | Answer |
| --- | --- |
| `GET /learning/tours`, `GET /learning/tours/:id` | Tours with their stops |
| `GET /learning/quizzes` | Quizzes without questions |
| `GET /learning/quizzes/:id` | A quiz with questions and options, without the answers |
| `POST /learning/quizzes/:id/submit` | Sign-in needed. Body `{ answers: { questionId: optionId } }`. Marks and saves the attempt |

Quizzes are for practice, not for exams: question ids and the app's own code reveal the answers.

## Educators and administrators

| Request | Role | Answer |
| --- | --- | --- |
| `GET /analytics/overview` | `EDUCATOR`, `SUPER_ADMIN` | Totals, average by quiz and the ten questions missed most often. No names |
| `GET /admin/users?q=&role=` | `SUPER_ADMIN` | Accounts, paged |
| `PATCH /admin/users/:id` | `SUPER_ADMIN` | Body `role`, `disabled` or both. Applies at once |
| `GET /admin/activity` | `SUPER_ADMIN` | Account events of the last year, paged |

`GET /health` answers `200 { "ready": true }`, or `503` while the database is away.

# Deployment

The site runs as one [Render](https://render.com) web service with a [MongoDB Atlas](https://www.mongodb.com/atlas) database.

**Why Render:** the app and the API share one address, so sign-in cookies stay strict. The server is an ordinary long-running Node.js process, which is what its rate limits need. The setup is in one file, [render.yaml](../render.yaml), and the same build runs on any other Node.js host.

| | Free | Smallest paid |
| --- | --- | --- |
| Price in December 2026 | $0 | $7 a month |
| Sleeps after 15 quiet minutes | Yes | No |
| Start, measured with the same limits | 21 to 25 seconds, plus Render's own time | Under 7 seconds |
| One sign-in, measured with the same limits | 3 to 4 seconds | Under 1 second |
| Mail servers on ports 465 and 587 | Blocked | Allowed |

Start with the free plan to try it. Use the paid plan before a class depends on it: change `plan: free` to `plan: 0.5c-512mb` in `render.yaml`. The measurements were made on a computer that imitated the limits, not on Render.

## First deployment

**1. Put the project on GitHub.** Create an empty private repository there, then run in the project folder, with your own address:

```powershell
git init -b main
```
```powershell
git add .
```
```powershell
git commit -m "HUMAN 3D"
```
```powershell
git remote add origin https://github.com/YOUR-NAME/human3d.git
```
```powershell
git push -u origin main
```

GitHub then runs the tests by itself ([test.yml](../.github/workflows/test.yml)). Render publishes a change only after they pass.

**2. Create the database** on MongoDB Atlas.

1. Create a free cluster in Frankfurt, the same area as `region` in `render.yaml`.
2. Create a database user with the role "Read and write to any database" and a long generated password.
3. Copy the connection string for drivers. Put the password in it, and the name `human3d` before the question mark: `mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/human3d?retryWrites=true`

**3. Create the service** on Render: New, Blueprint, then choose the repository. It asks for `MONGODB_URL`. The first deployment waits for the database in the next step, so it may fail once.

**4. Let Render reach the database.** In the Render service, open Connect, then Outbound, and copy the address ranges. Add each of them in Atlas under Network Access. Then choose Manual Deploy in Render. Do not open the database to every address.

**5. Check the site** from your computer:

```powershell
npm run check:deploy -- https://YOUR-SERVICE.onrender.com
```

It tests https, security headers, the database, compression, and that the rate limits see the visitor's own address, and that the privacy notice is complete. `TRUST_PROXY` starts at 3, which Render users report but Render does not document. If the check says it is too high or too low, change it in `render.yaml` and push.

**6. Name the administrator.** Create your account on the site. Add your own address to Network Access in Atlas. Then, in the project folder:

```powershell
$env:MONGODB_URL = Read-Host "Connection string"
```
```powershell
npm run admin -- your@email
```
```powershell
Remove-Item Env:MONGODB_URL
```

Remove your address from Network Access afterwards.

## Settings

| Variable | Needed | Meaning |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production`. Set in `render.yaml` |
| `MONGODB_URL` | Yes | Connection string. Secret |
| `APP_URL` | Elsewhere than on Render, or with your own domain | The https address people open. Without it the Render address is used |
| `TRUST_PROXY` | Yes | Number of proxies in front of the server |
| `SMTP_URL`, `MAIL_FROM` | For password reset | Mail service and sender. Secret. On the free plan the service must offer another port, such as 2525 |

Secrets belong in the Environment page of the service, never in a file of the project.

**Your own domain:** add it in Render under Custom Domains, set `APP_URL` to it, deploy, and run the check again.

## After the launch

- **Update:** push to `main`. Changed anatomy content reaches the database by itself. Pages that are open during an update load the new version when they need it.
- **Go back:** choose Rollback on an earlier deployment in Render.
- **Back up:** free Atlas clusters have no regular backups. Until you use a paid cluster, save a copy every week and before big changes with [mongodump](https://www.mongodb.com/docs/database-tools/mongodump/). It holds names and email addresses, so keep it private, and delete copies older than 30 days: the privacy notice promises it.
- **Watch:** Turn on failure notifications in Render, so it mails you when a deployment fails. Errors are in the service's log, which contains no passwords, cookies or email addresses from ordinary requests.
- **Limits of the free database:** 0.5 GB and 500 connections. Atlas pauses it after 30 days without a connection. You then resume it in Atlas.
- **One instance only.** The rate limits are counted in the server's memory.

## Before the public can use it

- Ask an anatomy expert to review the texts.
- Read the privacy notice (`/privacy`) once more. The name and email address in it are public. They are in `client/src/data/site.js`.
- Have the notice checked for your country. It describes what the software does. It is not legal advice. Ask in particular about the legal basis, about users who are minors, and about contracts with Render and MongoDB.
- If you choose other companies or another area, change them in the same file.
- Keep the credits for the 3D data visible. The license requires it.
- Try password reset with your real mail service.

## Another host

Any host with Node.js 24 works: run `npm ci --include=dev`, `npm run build` and `npm start`, with the settings above.

Sources, read in December 2026: Render on [free services](https://render.com/docs/free), [Blueprints](https://render.com/docs/blueprint-spec), [pricing](https://render.com/pricing) and [outbound addresses](https://render.com/docs/outbound-ip-addresses). Atlas on [free clusters](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/).

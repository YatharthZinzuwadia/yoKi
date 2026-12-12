# Guide 04 — Put it online for free

## Current setup — Firebase Hosting with automatic deploys (GitHub Actions)

The site lives on Firebase Hosting. `.github/workflows/firebase-deploy.yml` runs on every push and pull request:

- **Push to `main`** → install, type-check, build, deploy to the live site.
- **Pull request** → same build, deployed to a 7-day preview URL that gets posted on the PR.
- **Actions tab → "Build and deploy" → Run workflow** → redeploy without a commit.

Hosting settings (output folder `dist`, cache headers) are in `firebase.json`.

### One-time setup (2 values in GitHub)

1. **Service-account key.** Firebase console → your project → ⚙ Project settings → **Service accounts** → **Generate new private key**. A JSON file downloads. (Or, in a terminal in the repo: `npx firebase-tools init hosting:github`, which creates the key and the secret for you; answer "no" when it asks to overwrite the workflow or `firebase.json`.)
2. **Add the secret.** GitHub → repo → Settings → Secrets and variables → Actions → **Secrets** → New repository secret. Name `FIREBASE_SERVICE_ACCOUNT`, value = the whole JSON file's contents. Then delete the downloaded file.
3. **Add the project id.** Same page → **Variables** tab → New repository variable. Name `FIREBASE_PROJECT_ID`, value = the project id (shown in Project settings → General, e.g. `yoki-12345`).
4. Push anything to `main` (or use Run workflow) and watch the Actions tab.

Never commit the JSON key: the repo is public.

## Older options (not in use)

## Option A — Cloudflare Pages via GitHub (recommended: free, fast worldwide, auto-deploys)

1. Create an **empty private repo** on GitHub named `yoki`. Don't add a README.
2. Push the project:

   ```bash
   cd "/home/yoki/Desktop/work shi/yoKi/yoki-mythobiography-v2.0-final-vision-pack"
   git remote add origin git@github.com:YatharthZinzuwadia/yoki.git
   git push -u origin main
   ```
3. Go to https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → pick the `yoki` repo.
4. Build settings:

   | Setting | Value |
   |---|---|
   | Framework preset | None |
   | Build command | `yarn build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION` = `22` (or newer) |
5. **Save and Deploy.** You get a `*.pages.dev` URL. Every `git push` redeploys automatically.
6. (Optional) **Custom domain:** in the Pages project, go to Custom domains → add your domain.

## Option B — Netlify drag-and-drop (no Git needed)

```bash
yarn build
```

Then open https://app.netlify.com/drop and drag the `dist` folder onto the page. You get a URL in seconds.

## Before sharing

- Run `yarn build && yarn preview` and watch the whole film once on the built version.
- The loader's content line (`18+ · …`) is already there.

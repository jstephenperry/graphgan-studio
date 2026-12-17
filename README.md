# Graphgan Studio

Draw a crochet chart and turn it into row-by-row instructions. The editor runs in your browser and saves designs locally as you work.

## Draw and compile a chart

1. Choose a yarn color and paint the chart. Each square represents one US single crochet stitch.
2. Choose **Row 1 direction**, then compile the pattern. The **Start** arrow marks the first stitch at the bottom left or bottom right. The setting changes the reading order and keeps your drawing in place. Each successive row reverses direction.
3. Work the color counts in the order shown. For example, a row that reads “3 Cream, 2 Rose” calls for three single crochet stitches in Cream followed by two in Rose. Turn between rows.

Saved designs stay with the browser profile and site address where you created them. They do not sync to other devices. Clearing site data removes them, and private browsing may discard them when the session ends.

The editor opens with an editable sample. **New design** creates a blank chart with 1–150 stitches across and 1–150 rows. The first yarn is the background and eraser color. Set yarn names with the three-dot buttons. Resize from **Grid settings** to keep the bottom-left corner fixed.

**Compile pattern** lets you check off rows, copy the instructions as text, or print. Checkmarks last for the current page session and reset when the compiled rows change.

## Run locally

From the repository root, start a local server with Python 3.

```sh
python3 -m http.server 8000
```

Open [localhost:8000](http://localhost:8000) in your browser. The app has no build step or dependencies to install.

## Run tests

Use Node.js 24 or newer with npm. Run the whole suite or just the compiler tests from the repository root.

```sh
npm test
node --test tests/pattern.test.mjs
```

The GitHub Actions workflow runs the suite for pull requests to `main` and before each deployment.

## Publish on GitHub Pages

1. Push the repository to GitHub with `main` as its default branch.
2. Open the repository's **Settings → Pages** and set **Source** to **GitHub Actions**.
3. From the **Actions** tab, select **Test and deploy to GitHub Pages** and run it on `main`. Future pushes to `main` deploy automatically after tests pass.
4. Open the site URL from the workflow's deployment job or the Pages settings.

The Pages artifact contains `index.html`, `src/`, and `assets/`. Keep asset URLs relative so the site works under a repository path. See [GitHub's Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for setup details.

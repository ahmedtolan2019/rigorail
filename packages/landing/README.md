# The public site

`https://ahmedtolan2019.github.io/rigorail/` is this folder at the root and the
live demo under `demo/`. `.github/workflows/site.yml` tests and builds it on every
pull request and publishes it from `main`.

It presents the template and is not part of it: no framework, no import from
`src/`, nothing added to the app. `.gitattributes` leaves the folder and its
workflow out of every Git archive, so `npm create rigorail` and copies made with
`git archive` never contain them. In a copy made with **Use this template** the
workflow does not run; delete this folder there.

## Look at it

```sh
VITE_BASE_PATH=/rigorail/demo/ VITE_REFERENCE_SCREENS=true npm run build:demo
node packages/landing/build.mjs   # writes a dist folder next to this file
node packages/landing/serve.mjs   # http://localhost:4810/rigorail/
node --test packages/landing/build.test.mjs
```

`serve.mjs` answers like GitHub Pages: `/requests` from `requests.html`, and
`404.html` with status 404 for everything it has no file for.

## Files

| File             | Purpose                                                                                        |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `index.html`     | The page, its text and the small script that follows the scroll                                |
| `screens.html`   | The page of the 42 screens. Names, texts and groups come from the compositions module          |
| `llms.txt`       | What an agent reads about the project; the list of screens is added at build time              |
| `content.mjs`    | The lists on the page as data: the checks and their messages, the flows, the files of a module |
| `styles.css`     | Placed inside the page at build time                                                           |
| `scene.js`       | In the `public` folder. The opening: 1,000 pictures in WebGL, no library                       |
| `copy.js`        | In the `public` folder. The Copy buttons of both pages                                         |
| `redirect.js`    | Runs in `404.html`: opens demo links, moves links from before the demo had its own path        |
| `not-found.html` | What a wrong address shows                                                                     |
| `public/`        | Copied as it is: pictures, font, `sitemap.xml`, `og.png`                                       |
| `build.test.mjs` | Compares every number, check name, message and link on the page with the repository            |

## Motion

- All text is in the HTML, and the page is complete before any script runs. The
  opening draws over the heading and never changes its text.
- A scroll scene is an element with `data-scene`. The script writes one number,
  `--p`, from 0 to 1, and the style sheet draws the scene from it. The style sheet
  itself says 1, the finished scene, which is what visitors without script or with
  reduced motion get.
- The opening stops drawing when nothing moves or when it leaves the screen.

## The repository's README

It tells the same story with the pictures in this folder, by their address on `main`.
A project made from the template therefore shows them without carrying them. The ones
named `readme-*` are for it alone. `readme-opening.webp` is the opening as a loop, with
the heading drawn into it, and `readme-still.webp` is its first frame for readers who
asked for less motion. The tests compare the README's numbers, checks and pictures with
the repository too.

## Search engines

- Two addresses are offered for indexing, and `sitemap.xml` names both: the landing
  page for the project, and `/screens` for people who look for a kanban board, an
  approval route or a data table in React.
- Every demo page carries `noindex, follow`. It holds sample data, needs JavaScript
  and would compete with these two.
- There is no `robots.txt` here. Crawlers read it only at the root of the host
  (`ahmedtolan2019.github.io/robots.txt`), which this repository does not serve.
- `packages/landing/public/google5881a903ae215d27.html` proves to Google Search
  Console who owns the site. Keep it: Google checks it again from time to time.
- Bing, Yandex, Naver and Seznam take new addresses through IndexNow, without an
  account. The `.txt` file with the long name in `public/` is the key; it is public by
  design. After a page is published or its text changes, send it:

  ```sh
  site=https://ahmedtolan2019.github.io/rigorail
  key=$(basename packages/landing/public/*.txt .txt)
  curl -i "https://api.indexnow.org/indexnow?url=$site/screens&key=$key&keyLocation=$site/$key.txt"
  ```

## AI agents

- `llms.txt` says what the template is, when it fits and when it does not, and links the
  guides as Markdown. Both pages point to it with `rel="describedby"`. Coding agents
  read such files; chat assistants read the HTML, and Google ignores the file.
- The text of both pages is in the HTML, because these readers do not run scripts.

## Visits

- `https://rigorail.goatcounter.com/` shows the visits of the landing page, of
  `/screens` and of the demo, and where they came from. GoatCounter uses no cookies.
- The build adds its script to these pages only. The app in `src/` and projects made
  from the template have no counter.
- The whole demo is one line, `demo`, whichever of its screens a visit starts on.
- Visits from `localhost` do not count. To leave out your own visits to the public
  site, open it once with `#toggle-goatcounter` at the end of the address.

## When the app changes

- A composition added or removed changes the lists of names by itself, and the
  tests ask for the new count in the text and for its two pictures in
  `packages/landing/public/img/screens/`: 960 x 600, light and dark. `packages/landing/public/img/screens.webp` holds all 42
  pictures of the opening, seven in a row at 292 x 182.
- A new step in `npm run check`, or a changed message, fails the tests until the
  page says the same. The red messages are real output: break a copy, run the
  check, paste what it prints.
- `og.png`, `packages/landing/public/img/wave-wide.webp` and `wave-tall.webp` are pictures of the
  finished opening. Take them again when it changes.

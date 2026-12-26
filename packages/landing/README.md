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
| `content.mjs`    | The lists on the page as data: the checks and their messages, the flows, the files of a module |
| `styles.css`     | Placed inside the page at build time                                                           |
| `scene.js`       | In the `public` folder. The opening: 1,000 pictures in WebGL, no library                       |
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

- The landing page is the one address offered for indexing: canonical link,
  structured data and `sitemap.xml` all name it.
- Every demo page carries `noindex, follow`. Its screens hold sample data and would
  compete with the landing page for the project's name.
- There is no `robots.txt` here. Crawlers read it only at the root of the host
  (`ahmedtolan2019.github.io/robots.txt`), which this repository does not serve.
- To verify the site in Google Search Console, put the file Google gives you in
  `public/` and merge it.

## When the app changes

- A composition added or removed changes the list of names by itself, and the
  tests ask for the new count in the text. `packages/landing/public/img/screens.webp` holds all 42
  pictures of the opening, seven in a row at 292 x 182.
- A new step in `npm run check`, or a changed message, fails the tests until the
  page says the same. The red messages are real output: break a copy, run the
  check, paste what it prints.
- `og.png`, `packages/landing/public/img/wave-wide.webp` and `wave-tall.webp` are pictures of the
  finished opening. Take them again when it changes.

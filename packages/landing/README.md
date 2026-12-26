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

| File             | Purpose                                                                                                    |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| `index.html`     | The page and all its text. `build.mjs` fills in the drawing and the wall of screens                        |
| `styles.css`     | Placed inside the page at build time. Colors are the app's tokens from `src/index.css`                     |
| `drawing/`       | The strands and rails, wide for desktops and tall for phones, and `card.svg`, the picture for shared links |
| `redirect.js`    | Runs in `404.html`: opens demo links, moves links from before the demo had its own path                    |
| `not-found.html` | What a wrong address shows                                                                                 |
| `public/`        | Copied as it is: pictures, font, `sitemap.xml`, `og.png`                                                   |
| `build.test.mjs` | Compares every number, check name, message and link on the page with the repository                        |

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

- A composition added or removed changes the wall. Take its two pictures
  (`public/img/wall/<view>-light.webp` and `-dark.webp`, 480 x 300) from the demo;
  the tests fail until they exist.
- A new step in `npm run check`, or a changed message, fails the tests until the
  page says the same. The red messages are real output: break a copy, run the
  check, paste what it prints.
- `og.png` is `drawing/card.svg` opened in Chrome at 1200 x 630 and saved.

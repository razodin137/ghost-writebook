# ghost-writebook

A Ghost 6 theme that turns your publication into a Writebook-style course library: **tags are books, posts are pages**, and the reading experience — cover plates on a shelf, a table of contents with dotted leaders, a running head per lesson, and a cookie that remembers where you left off — is lifted from the [Writebook](https://github.com/basecamp/writebook) static-site fork in the Writebook clone (`writebook-static-site/`, not vendored here).

Dope's navigation is ported on top of the Writebook shell: logo + burger header, right-hand off-canvas menu (primary nav, recent posts, recommendations, secondary links, search, social), and the copyright/secondary-nav footer.

| Library shelf                             | Course table of contents              |
| ----------------------------------------- | ------------------------------------- |
| ![Library shelf](screenshots/library.png) | ![Course TOC](screenshots/course.png) |

| Lesson page                            | Homepage                          |
| -------------------------------------- | --------------------------------- |
| ![Lesson page](screenshots/lesson.png) | ![Homepage](screenshots/home.png) |

## What it does

- **Courses are tags.** Every public tag gets a book page at `/tag/<slug>/` with its feature image, its tag color as a flat cloth cover with the title centered in the middle, or the drawn empty cover with the title set into it, plus its description and a TOC of its posts in publish order.
- **Homepage is the book shelf.** `/` and `/courses/` render the Writebook turntable over public tags: each book's cover is its tag feature image (or its tag color cloth cover, or the drawn empty cover), selected large and the rest fanning out in perspective; arrow keys and swipe move between books. A featured cover's spine cloth is sampled from its dominant hue (`assets/js/spine_color.js`); a tag's accent color overrides detection, and near-grayscale covers fall back to white. Turn off **Detect spine color** in theme settings to use the tag color or white without sampling.
- **Lessons are posts.** A post whose primary tag is the course tag renders as a leaf: back arrow in the site header, running-head breadcrumbs, excerpt and featured image below the title, and the body in the reading measure (`65ch`).
- **Pages without a featured image** render their title, excerpt and post content directly inside the book TOC card, clipped to the page shape.
- **Progress is remembered.** `reading_progress_<course-slug>` is a cookie holding `lessonSlug/paragraphIndex/percent`. The TOC marks the last-read leaf with the ochre bookmark ribbon positioned at the approximate reading percentage on its page card, shelf covers carry the same bookmark ribbon, and the book page offers **Continue reading** with the lesson count and approximate minutes left (`12 of 24 lessons · ~35 min left`). Returning to a lesson scrolls back to the last visible paragraph. No account, no server.
- **Dope navigation.** Every page carries the Dope-style top bar (site logo or title + burger) that opens the off-canvas menu with Ghost navigation, recent posts, recommendations, secondary links, search and social accounts. The footer carries copyright, secondary navigation and the Ghost credit.
- **The Writebook look.** Newsprint tokens (`colors.css`), Newsreader + Spectral + IBM Plex Mono self-hosted, hairline rules, square corners, and the print-register motion. `assets/css/*` is the source, `assets/built/screen.css` is a plain `@import` bundle; `navigation.css` styles the ported Dope chrome with the same tokens.
- **Selectable background color.** Ghost Admin → Settings → Design & branding → Theme settings → Background color sets the light-mode page background (default `#F7F3EB`, the Newsprint paper); dark mode keeps the night edition.
- **Print view toggle.** **Enable print view** in Ghost Admin → Settings → Design & branding → Theme settings (on by default) shows the print buttons on books, lessons and pages. Turn it off to remove the print entry points and the book print document entirely, so readers must use their own browser printing instead of the one-click whole-book PDF.
- **Comments on posts.** Ghost's member comments render below every post by default when Comments are enabled in Ghost Admin → Settings → Membership. Turn off **Show comments** in Theme settings to hide the section.
- **Technical-content polish.** Images in lessons and pages (and feature images) open in a keyboard-accessible lightbox that shows the largest `srcset` candidate and the figure caption; `<figcaption>` under content figures is styled; each code block gets a copy button; every lesson has a **Copy link** button and icon-only print-view button across from the author byline, plus a **Share** button across from **Written by** that opens Ghost's native share modal (`#/share`, lazy-loading Portal on click) with copy link, email and social targets.
- **Print / save as PDF.** With **Enable print view** on (default), every book has a whole-book print view at `?print` (cover, contents, and one leaf per lesson, from `print.css`) with a browser Print button; turning the setting off removes the print buttons and the print document, and `?print` renders the normal book page. A lesson's print button prints only that lesson, and a page's print button prints only that page — both in place through the browser print dialog, with `print.css` hiding site chrome, controls, comments and author credits. Only lessons the current reader can access are included in a book print; locked lessons stay out of both the contents and the print document.

## Book locks are presentation gates, not protection

The **Locked books** theme setting (`locked_books`, written as `architecture=members; design=paid; travel=tiers:Tier One|Tier Two`) only controls presentation: the lock badge and overlay on shelf cards and TOC leaves, the locked book/post CTA, and the subscribe/footer CTA. **It is not content protection.** Locked post HTML is still rendered in the page and is visible with JavaScript off, or by viewing the page source.

Anything that must actually stay private has to use Ghost's native post visibility, set per post in Ghost Admin:

1. Ghost Admin → **Posts**.
2. Filter or select all posts in the tag you want to protect.
3. Right-click the selection → **Change access** → choose **Members only**, **Paid members only**, or **Specific tier(s)**.

Set every post that must be protected individually (batch-select the tag's posts and change their access together, then check each post). If only free members may read a book, set each of its posts to Members only; if only paid members of a certain tier may read it, set each post to that tier. Ghost withholds the content server-side that way; the theme setting cannot.

## Install

1. Zip this folder's contents (`theme/` at the archive root) or upload `ghost-writebook-theme.zip` from the repo root.
2. Ghost Admin → Settings → Design & branding → Change theme → **Upload theme** → activate.
3. Optional — pretty URLs (Admin → Settings → Labs → Routes → upload `routes.yaml`):

   ```yaml
   collections:
     /courses/:
       permalink: /courses/{slug}/
       template: courses
       data: page.courses
       filter: tag:hash-course
     /lessons/:
       permalink: /courses/{primary_tag}/{slug}/
       filter: tag:hash-lesson
   ```

   Then create a Page with slug `courses` (it picks up `page-courses.hbs`) and tag course posts `#course`, lessons `#lesson`. Without routes, courses live at `/tag/<slug>/` and lessons at `/<slug>/`.
4. To drive the Dope navigation: set Ghost site logo (or title), primary navigation (sidebar menu), secondary navigation (sidebar "More links" + footer), and optionally social accounts, recommendations and search.

## Content conventions

| You want                  | Tag it                                                             |
| ------------------------- | ------------------------------------------------------------------ |
| a course                  | a **public tag** (slug = URL)                                      |
| a course post (optional)  | `#course`                                                          |
| a lesson                  | a post whose primary tag is the course tag                         |
| a chapter marker in a TOC | a post whose primary tag is the course tag, also tagged `#section` |
| the `/courses/` listing   | a Page with slug `courses`                                         |

A `#section` post marks a chapter in its course TOC: its title (and optional excerpt or body) renders as the chapter heading instead of a lesson leaf, positioned by publish date like the lessons. It also renders as a section heading in the print contents.

## Theme layout

```
default.hbs            Writebook layout plus Dope top bar, footer and off-canvas menu
index.hbs              book shelf over public tags (same shelf as /courses/)
page-courses.hbs       shelf over public tags (the courses page)
tag.hbs                course page: cover, title, blurb, TOC grid/list
post.hbs               lesson page: breadcrumbs, feature image, reading body
page.hbs, error.hbs    plain page and error
partials/              site-header, side-menu, book-shelf, cover,
                       breadcrumbs, lightbox, icons
assets/css/            Writebook stylesheets + navigation.css (Dope chrome),
                       technical.css and theme.css glue
assets/built/          screen.css bundle, fonts.css, index.js, fonts, covers
assets/js/             ES modules: reading_progress, reading_tracker, library,
                       spine_color, off_canvas, toc_view, book_locks,
                       technical_content, print_view, cookie/timing helpers
routes.yaml            optional collections and taxonomies
```

### Editing the JS

`assets/js/*.js` are ES modules; Ghost serves only `assets/built/`, so `assets/built/index.js` is a generated classic bundle. If you change a module, rebundle:

```sh
node -e '
const fs = require("fs")
let out = ""
for (const f of ["cookie_helpers","timing_helpers","reading_progress","reading_tracker","library","spine_color","toc_view","page_nav","book_reading_time","off_canvas","lazy_apps","technical_content","print_view","index"]) {
  const s = fs.readFileSync("assets/js/" + f + ".js", "utf8")
    .replace(/^import .*$/gm, "")
    .replace(/^export (async function|function|class|const|let) /gm, "$1 ")
  out += "\n/* " + f + ".js */\n" + s.trim() + "\n"
}
fs.writeFileSync("assets/built/index.js", "/* Bundled theme script (generated from assets/js/*.js). */\n" + out)
'
```

## Built on Writebook and Dope

The visual system — tokens, typography, layout, shelf, TOC, print sheet — comes from the static-site-generator fork of [basecamp/writebook](https://github.com/basecamp/writebook) (MIT). The progress model is its `reading_progress_*` cookie and last-read paragraph index, ported from Stimulus controllers to plain modules keyed by course/lesson slugs. Writebook's UI was an admin/edit surface; the theme keeps only the read views.

The navigation chrome — site header, off-canvas menu markup, and footer structure — is ported from [TryGhost/Dope](https://github.com/TryGhost/Dope) (MIT; see `LICENSE-Dope`), restyled with the Writebook tokens.

## Checks

- `house check` — house style gate (JS, CSS, Markdown, YAML, shell lanes).
- `gscan theme` — Ghost theme compatibility (Ghost 6.x, zero warnings).
- `./scripts/sync-ghost-theme.sh` — from the repo root, refresh the local Ghost at `ghost.localhost`: bump every `assets/built/screen.css` `@import` `?v=` cache-bust, validate, rebuild the theme zip, rsync `theme/` into the local Ghost content directory, restart the container, and print the served `screen.css` hash.

Both checks are run from the repo root; see `AGENTS.md`.

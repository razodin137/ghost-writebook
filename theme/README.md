# ghost-writebook

A Ghost 6 theme that turns your publication into a Writebook-style course library: **tags are books, posts are pages**, and the reading experience — cover plates on a shelf, a table of contents with dotted leaders, a running head per lesson, and a cookie that remembers where you left off — is lifted from the [Writebook](https://github.com/basecamp/writebook) static-site fork in the Writebook clone (`writebook-static-site/`, not vendored here).

| Library shelf                             | Course table of contents              |
| ----------------------------------------- | ------------------------------------- |
| ![Library shelf](screenshots/library.png) | ![Course TOC](screenshots/course.png) |

| Lesson page                            | Homepage                          |
| -------------------------------------- | --------------------------------- |
| ![Lesson page](screenshots/lesson.png) | ![Homepage](screenshots/home.png) |

## What it does

- **Courses are tags.** Every public tag gets a book page at `/tag/<slug>/` with its feature image (or the drawn empty cover with the title set into it), its description, and a TOC of its posts in publish order.
- **Lessons are posts.** A post whose primary tag is the course tag renders as a leaf: running-head breadcrumbs, a course sidebar, and the body in the reading measure (`65ch`).
- **Progress is remembered.** `reading_progress_<course-slug>` is a cookie holding `lessonSlug/paragraphIndex`. The TOC marks the last-read leaf with the ochre bookmark ribbon and returning to a lesson scrolls back to the last visible paragraph. No account, no server.
- **The Writebook look.** Newsprint tokens (`colors.css`), Newsreader + Spectral + IBM Plex Mono self-hosted, hairline rules, square corners, and the print-register motion. Styles are the Writebook stylesheets copied in and made house-clean — `assets/css/*` is the source, `assets/built/screen.css` is a plain `@import` bundle.
- **Library shelf.** The `/` and `/courses/` templates render Writebook's turntable: selected course large, the rest fanning out in perspective, arrow keys and swipe to move.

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

## Content conventions

| You want                 | Tag it                                     |
| ------------------------ | ------------------------------------------ |
| a course                 | a **public tag** (slug = URL)              |
| a course post (optional) | `#course`                                  |
| a lesson                 | a post whose primary tag is the course tag |
| the `/courses/` listing  | a Page with slug `courses`                 |

## Theme layout

```
default.hbs            layout: header / toolbar / main / sidebar / footer blocks
index.hbs              shelf over the latest posts
page-courses.hbs       shelf over public tags (the courses page)
tag.hbs                course page: cover, title, blurb, TOC grid/list
post.hbs               lesson page: breadcrumbs, sidebar, reading body
page.hbs, error.hbs    plain page and error
partials/              cover, course-header, sidebar-toggle, breadcrumbs
assets/css/            Writebook stylesheets (source of truth), theme.css glue
assets/built/          screen.css, fonts.css, index.js (bundled script), fonts, covers
assets/js/             ES modules: reading_progress, reading_tracker, library,
                       sidebar, toc_view, cookie/timing helpers
routes.yaml            optional collections and taxonomies
```

### Editing the JS

`assets/js/*.js` are ES modules; Ghost serves only `assets/built/`, so `assets/built/index.js` is a generated classic bundle. If you change a module, rebundle:

```sh
node -e '
const fs = require("fs")
let out = ""
for (const f of ["cookie_helpers","timing_helpers","reading_progress","reading_tracker","library","sidebar","toc_view","index"]) {
  const s = fs.readFileSync("assets/js/" + f + ".js", "utf8")
    .replace(/^import .*$/gm, "")
    .replace(/^export (async function|function|class|const|let) /gm, "$1 ")
  out += "\n/* " + f + ".js */\n" + s.trim() + "\n"
}
fs.writeFileSync("assets/built/index.js", "/* Bundled theme script (generated from assets/js/*.js). */\n" + out)
'
```

## Built on Writebook

The visual system — tokens, typography, layout, shelf, TOC, sidebar, print sheet — comes from the static-site-generator fork of [basecamp/writebook](https://github.com/basecamp/writebook) in the Writebook clone (`writebook-static-site/`, not vendored here) (MIT). The progress model is its `reading_progress_*` cookie and last-read paragraph index, ported from Stimulus controllers to plain modules keyed by course/lesson slugs. Writebook's UI was an admin/edit surface; the theme keeps only the read views.

## Checks

- `house check` — house style gate (JS, CSS, Markdown, YAML, shell lanes).
- `gscan theme` — Ghost theme compatibility (Ghost 6.x, zero warnings).

Both are run from the repo root; see `AGENTS.md`.

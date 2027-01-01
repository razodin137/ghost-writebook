# ghost-writebook

A Ghost 6 theme that turns a publication into a Writebook-style course library, with Dope's navigation ported on top: **tags are books, posts are pages**. The homepage is the Writebook book shelf over public tags (each tag's feature image is its cover), book pages are tag TOCs, lessons are posts with progress tracking, and every page carries Dope's logo/burger header, off-canvas menu and footer.

| Library shelf                                   | Course table of contents                    |
| ----------------------------------------------- | ------------------------------------------- |
| ![Library shelf](theme/screenshots/library.png) | ![Course TOC](theme/screenshots/course.png) |

| Lesson page                                  | Homepage                                |
| -------------------------------------------- | --------------------------------------- |
| ![Lesson page](theme/screenshots/lesson.png) | ![Homepage](theme/screenshots/home.png) |

## What's in this repo

- [`theme/`](theme) — the Ghost 6 theme, with its own [README](theme/README.md) covering install, content conventions, layout and the JS rebundle step.
- [`ghost-writebook-theme.zip`](ghost-writebook-theme.zip) — the same theme zipped for Ghost Admin → Settings → Design & branding → Change theme → Upload theme.
- `writebook-static-site/` — the Writebook static-site-generator fork the styling and progress model come from. Not part of the theme; kept out of git.

## How it works in one breath

- **Course = public tag.** Its book page lives at `/tag/<slug>/` with a cover, description, and TOC of its posts; the homepage shelf surfaces those tags as books with their feature images.
- **Lesson = post whose primary tag is the course tag.** Renders as a leaf: breadcrumbs, course sidebar, body in the reading measure.
- **Progress = cookie `reading_progress_<course> = "lessonSlug/paragraphIndex"`.** Last-read leaf gets the ochre ribbon; returning scrolls back to the last paragraph. No account, no server.
- **Look = Writebook's Newsprint system.** Newsreader + Spectral + IBM Plex Mono, self-hosted; hairline rules; square corners; print-register motion.
- **Navigation = Dope's chrome.** Logo + burger header opens the off-canvas sidebar (primary navigation, recent posts, recommendations, secondary links, search, social); footer has copyright, secondary navigation and Ghost credit.

## Install

1. Ghost Admin → Settings → Design & branding → Change theme → **Upload theme** → `ghost-writebook-theme.zip` → activate.
2. Optional pretty URLs — Admin → Settings → Labs → Routes → upload `theme/routes.yaml`. Then create a Page with slug `courses` for `/courses/` and tag course posts `#course`, lessons `#lesson`. Without routes, courses live at `/tag/<slug>/` and lessons at `/<slug>/`.
3. Drive the Dope navigation from Ghost settings: site logo/title, primary navigation, secondary navigation, social accounts, recommendations, search.

Full details, content conventions, layout map and the JS rebundle step are in [theme/README.md](theme/README.md).

## Checks

- `house check` — house style gate at the repo root (see `AGENTS.md`).
- `gscan theme` — Ghost theme compatibility check (Ghost 6.x).
- `./scripts/sync-ghost-theme.sh` — refresh the local Ghost (`ghost.localhost`): bumps every CSS `@import` `?v=` cache-bust, runs `house check` and `gscan@latest`, rebuilds `ghost-writebook-theme.zip`, rsyncs `theme/` into `campfire-ghost`'s theme directory, restarts the container, and prints the served `screen.css` hash.

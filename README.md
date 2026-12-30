# ghost-writebook

A Ghost 6 theme that turns a publication into a Writebook-style course library: **tags are books, posts are leaves**, and the reading experience — cover plates on a shelf, a table of contents with dotted leaders, a running head per lesson, and a cookie that remembers where you left off — comes from the [Writebook](https://github.com/basecamp/writebook) static-site fork.

| Library shelf                                   | Course table of contents                    |
| ----------------------------------------------- | ------------------------------------------- |
| ![Library shelf](theme/screenshots/library.png) | ![Course TOC](theme/screenshots/course.png) |

| Lesson page                                  | Homepage                                |
| -------------------------------------------- | --------------------------------------- |
| ![Lesson page](theme/screenshots/lesson.png) | ![Homepage](theme/screenshots/home.png) |

## What's in this repo

- [`theme/`](theme) — the Ghost 6 theme, with its own [README](theme/README.md) covering install, content conventions, and layout.
- [`ghost-writebook-theme.zip`](ghost-writebook-theme.zip) — the same theme zipped for Ghost Admin → Settings → Design & branding → Change theme → Upload theme.
- `writebook-static-site/` — the Writebook static-site-generator fork the styling and progress model come from. Not part of the theme; kept out of git (clone it yourself or see the theme's credit section).

## How it works in one breath

- **Course = public tag.** Its book page lives at `/tag/<slug>/` with a cover, description, and TOC of its posts.
- **Lesson = post whose primary tag is the course tag.** Renders as a leaf: breadcrumbs, course sidebar, body in the reading measure.
- **Progress = cookie `reading_progress_<course> = "lessonSlug/paragraphIndex"`.** Last-read leaf gets the ochre ribbon; returning scrolls back to the last paragraph. No account, no server.
- **Look = Writebook's Newsprint system.** Newsreader + Spectral + IBM Plex Mono, self-hosted; hairline rules; square corners; print-register motion.

## Install

1. Ghost Admin → Settings → Design & branding → Change theme → **Upload theme** → `ghost-writebook-theme.zip` → activate.
2. Optional pretty URLs — Admin → Settings → Labs → Routes → upload `theme/routes.yaml`. Then create a Page with slug `courses` for `/courses/` and tag course posts `#course`, lessons `#lesson`. Without routes, courses live at `/tag/<slug>/` and lessons at `/<slug>/`.

Full details, content conventions, layout map, and the JS rebundle step are in [theme/README.md](theme/README.md).

## Checks

- `house check` — house style gate at the repo root (see `AGENTS.md`).
- `gscan theme` — Ghost theme compatibility check (Ghost 6.x).

## Built on Writebook

The visual system — tokens, typography, layout, shelf, TOC, sidebar, print sheet — comes from the static-site-generator fork of [basecamp/writebook](https://github.com/basecamp/writebook) (MIT). The progress model is its `reading_progress_*` cookie and last-read paragraph index, ported from Stimulus controllers to plain modules keyed by course/lesson slugs. Writebook's UI was an admin/edit surface; the theme keeps only the read views.

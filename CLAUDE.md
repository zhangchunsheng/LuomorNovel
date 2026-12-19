# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

LuomorNovel is a Chinese-language WordPress full-site-editing (FSE) block theme for publishing novels. It requires WordPress 6.4+ and PHP 8.0+. PHP, block-template HTML, CSS, and vanilla JavaScript run directly in WordPress; there is no compilation, dependency-installation, or asset-bundling step.

## Development commands

Install by placing this directory at `wp-content/themes/LuomorNovel/`, activating it under **Appearance > Themes**, and configuring AI providers under **Appearance > LuomorNovel 设置**. Theme activation seeds the default `novel_status` terms and flushes rewrite rules.

There is no configured lint tool or automated test suite, so there is no single-test command. Use the available syntax checks and verify behavior in a WordPress installation.

```bash
# Check all theme PHP files
find . -name '*.php' -not -path './vendor/*' -print0 | xargs -0 -n1 php -l

# Check one PHP file
php -l includes/rest-api.php

# Check all browser scripts
for file in assets/js/*.js; do node --check "$file"; done

# Check one browser script
node --check assets/js/main.js

# Generate the translation catalog (requires WP-CLI)
wp i18n make-pot . languages/luomor-novel.pot

# Flush rewrites after changing chapter permalink rules (requires WP-CLI)
wp rewrite flush
```

## Architecture

### Bootstrap and conventions

`functions.php` is the composition root. It loads every module in `includes/` through the ordered `$luomor_includes` list, registers theme support, enqueues frontend/admin assets, injects REST configuration and translations into JavaScript, and seeds status terms on activation. Add new PHP modules to that list rather than requiring them from unrelated files.

PHP functions generally use the `luomor_` prefix, the translation text domain is `luomor-novel`, and custom REST routes use the `luomor/v1` namespace.

### Novel and chapter data model

- `includes/core.php` registers the `novel` and `chapter` custom post types and the `novel_genre`, `novel_tag`, and `novel_status` taxonomies. It also constructs chapter URLs as `/novel/{novel-slug}/chapter/{chapter-slug}/` from the chapter's parent relationship.
- A chapter is linked to its novel by the `_luomor_novel_id` post-meta value, not by WordPress post hierarchy. `_luomor_chapter_order` controls ordering; queries, previous/next navigation, permalinks, the REST API, and drag-and-drop sorting all depend on these two fields.
- `includes/meta.php` exposes the internal meta through REST and recalculates chapter and aggregate novel word counts when chapters are saved. Counts strip HTML and whitespace and use multibyte character lengths.
- `includes/bookmarks.php` stores a user's bookmarked novel IDs in the `_luomor_bookmarks` user-meta array. `includes/reading-progress.php` stores the last-read chapter ID in `_luomor_last_read_{novel_id}` user meta. Their REST callbacks live in `includes/rest-api.php`.

### Queries, caching, and REST

`includes/template-functions.php` is the shared query layer for ordered chapters, adjacent chapters, taxonomy data, word counts, and bookmark counts. Chapter lists and counts use transient caches. Any new path that creates, deletes, reorders, or changes a chapter's parent must invalidate the affected novel's ascending/descending chapter-list and chapter-count caches; bookmark mutations must invalidate bookmark-count caches.

`includes/rest-api.php` both registers all custom routes and implements their callbacks. It covers novel/chapter CRUD and reordering, bookmarks, reading progress, search, and AI. Routes delegate to the shared domain helpers rather than introducing separate storage mechanisms. `README.md` contains the endpoint reference.

### Block rendering

`theme.json` defines global design tokens and block styling. Files in `templates/` and `parts/` are WordPress block markup, not PHP templates. Three server-rendered custom blocks bridge those templates to the PHP data layer:

- `luomor/novel-toc` renders the ordered chapter list.
- `luomor/chapter-nav` renders previous, parent-novel, and next navigation.
- `luomor/progress-bar` provides the reader's scroll-progress element.

They are registered in `includes/blocks.php` and use helpers from `includes/template-functions.php`. Keep template block names, CSS classes, and `data-*` hooks aligned with the JavaScript that queries them. Files in `patterns/` are PHP block patterns with WordPress pattern headers.

### Frontend and admin JavaScript

`assets/js/main.js` creates the global `luomorNovel.api` fetch wrapper, notifications, dark mode, and font-size controls. `functions.php` supplies `apiRoot`, the REST nonce, login state, and translations through `wp_localize_script`; authenticated requests rely on that nonce.

Frontend scripts are plain browser JavaScript: bookmark and reading-progress scripts load only on their respective singular post types, while search loads globally. Reader preferences use `localStorage`; server-side bookmarks and reading progress use the REST API and user meta.

Admin scripts are localized separately as `luomorAiWriter` and `luomorChapterSort`. They create editor UI directly with DOM APIs. The AI writer calls the custom generation endpoint and inserts output through Gutenberg's `wp.data`/`wp.blocks` APIs when available; chapter sorting loads the custom chapter endpoint and submits `{id, position}` entries to the reorder endpoint.

### AI provider flow

`includes/settings.php` registers provider keys, models, base URLs, shared generation options, and reader settings in WordPress options. `includes/ai-service.php` defines `Luomor_AI_Provider_Interface`, implementations for OpenAI, Claude, and Gemini, and the `Luomor_AI_Service` facade. Providers make HTTP requests with WordPress's HTTP API; no provider SDK is installed.

`Luomor_AI_Service::generate()` applies the per-user transient rate limit, chooses an explicitly requested provider or the configured default (falling back to the first configured provider), and normalizes results to `{success, content, error}`. The REST generation callback delegates to this facade. When adding a provider, update the implementation registry, settings UI, and admin provider choices together. PHP prompt-builder helpers live in `ai-service.php`, while the current admin UI also constructs its own prompt templates in `assets/js/ai-writer.js`.

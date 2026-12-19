# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

LuomorNovel 是一个用于发布小说的中文 WordPress 全站编辑（FSE）区块主题，要求 WordPress 6.4+ 和 PHP 8.0+。PHP、区块模板 HTML、CSS 和原生 JavaScript 均直接在 WordPress 中运行，无需编译、安装依赖或打包资源。

## 开发命令

将本目录放置到 `wp-content/themes/LuomorNovel/`，在 **外观 > 主题** 中激活主题，然后在 **外观 > LuomorNovel 设置** 中配置 AI 提供商。激活主题时会创建默认的 `novel_status` 分类项并刷新重写规则。

项目未配置代码检查工具或自动化测试套件，因此没有运行单个测试的命令。请使用下列语法检查，并在 WordPress 环境中验证实际行为。

```bash
# 检查主题中的所有 PHP 文件
find . -name '*.php' -not -path './vendor/*' -print0 | xargs -0 -n1 php -l

# 检查单个 PHP 文件
php -l includes/rest-api.php

# 检查所有浏览器脚本
for file in assets/js/*.js; do node --check "$file"; done

# 检查单个浏览器脚本
node --check assets/js/main.js

# 生成翻译目录文件（需要 WP-CLI）
wp i18n make-pot . languages/luomor-novel.pot

# 修改章节固定链接规则后刷新重写规则（需要 WP-CLI）
wp rewrite flush
```

## 代码架构

### 引导与约定

`functions.php` 是主题的组合根。它通过有序的 `$luomor_includes` 列表加载 `includes/` 中的所有模块，注册主题支持，加载前端和后台资源，向 JavaScript 注入 REST 配置与翻译文本，并在激活主题时创建状态分类项。新增 PHP 模块时，应将其加入该列表，不要在其他无关文件中单独引入。

PHP 函数通常使用 `luomor_` 前缀，翻译文本域为 `luomor-novel`，自定义 REST 路由使用 `luomor/v1` 命名空间。

### 小说与章节数据模型

- `includes/core.php` 注册 `novel` 和 `chapter` 自定义文章类型，以及 `novel_genre`、`novel_tag` 和 `novel_status` 分类法。它还根据章节与小说的关联关系，将章节 URL 构造为 `/novel/{novel-slug}/chapter/{chapter-slug}/`。
- 章节通过 `_luomor_novel_id` 文章元数据关联小说，而不是通过 WordPress 的文章层级关系。`_luomor_chapter_order` 控制章节顺序；查询、上一章/下一章导航、固定链接、REST API 和拖拽排序都依赖这两个字段。
- `includes/meta.php` 通过 REST 暴露内部元数据，并在保存章节时重新计算章节字数和小说总字数。统计时会去除 HTML 和空白字符，并使用多字节字符长度。
- `includes/bookmarks.php` 将用户收藏的小说 ID 数组存储在 `_luomor_bookmarks` 用户元数据中。`includes/reading-progress.php` 将最后阅读的章节 ID 存储在 `_luomor_last_read_{novel_id}` 用户元数据中。它们对应的 REST 回调位于 `includes/rest-api.php`。

### 查询、缓存与 REST

`includes/template-functions.php` 是共享查询层，负责有序章节、相邻章节、分类数据、字数和收藏数量等查询。章节列表和章节数量使用 transient 缓存。任何新增章节、删除章节、调整章节顺序或更改章节所属小说的代码路径，都必须清除相关小说的正序/倒序章节列表缓存和章节数量缓存；修改收藏时则必须清除收藏数量缓存。

`includes/rest-api.php` 既注册所有自定义路由，也实现对应的回调，涵盖小说和章节的增删改查与排序、收藏、阅读进度、搜索及 AI。路由会调用共享的领域辅助函数，而不是引入独立的存储机制。接口清单参见 `README.md`。

### 区块渲染

`theme.json` 定义全局设计变量和区块样式。`templates/` 与 `parts/` 中的文件是 WordPress 区块标记，而非 PHP 模板。以下三个由服务端渲染的自定义区块负责连接模板与 PHP 数据层：

- `luomor/novel-toc` 渲染有序章节目录。
- `luomor/chapter-nav` 渲染上一章、所属小说和下一章导航。
- `luomor/progress-bar` 提供阅读页面的滚动进度条元素。

这些区块在 `includes/blocks.php` 中注册，并使用 `includes/template-functions.php` 中的辅助函数。模板中的区块名称、CSS 类名和 `data-*` 钩子必须与查询它们的 JavaScript 保持一致。`patterns/` 中的文件是带有 WordPress 模式头部的 PHP 区块模式。

### 前端与后台 JavaScript

`assets/js/main.js` 创建全局 `luomorNovel.api` 请求封装，并实现通知、暗色模式和字号控制。`functions.php` 通过 `wp_localize_script` 提供 `apiRoot`、REST nonce、登录状态和翻译文本；需要身份认证的请求依赖该 nonce。

前端脚本均为可直接在浏览器中运行的 JavaScript：收藏和阅读进度脚本仅在对应的单篇文章类型页面加载，搜索脚本则全局加载。阅读偏好使用 `localStorage` 保存；服务端收藏和阅读进度通过 REST API 与用户元数据保存。

后台脚本分别使用 `luomorAiWriter` 和 `luomorChapterSort` 作为本地化配置对象，并直接通过 DOM API 创建编辑器界面。AI 写作助手调用自定义生成接口，并在可用时通过 Gutenberg 的 `wp.data`/`wp.blocks` API 将结果插入编辑器；章节排序功能从自定义章节接口加载数据，并向排序接口提交 `{id, position}` 条目。

### AI 提供商调用流程

`includes/settings.php` 在 WordPress 选项中注册各提供商的密钥、模型、基础 URL、共享生成参数和阅读设置。`includes/ai-service.php` 定义 `Luomor_AI_Provider_Interface` 接口、OpenAI/Claude/Gemini 的实现，以及 `Luomor_AI_Service` 门面。各提供商使用 WordPress HTTP API 发起请求，不依赖提供商 SDK。

`Luomor_AI_Service::generate()` 会执行基于用户 transient 的速率限制，选择请求中明确指定的提供商或已配置的默认提供商（默认提供商不可用时回退到第一个已配置的提供商），并将结果统一为 `{success, content, error}`。REST 生成接口的回调会委托给该门面。新增提供商时，应同步更新实现注册表、设置界面和后台提供商选项。PHP 提示词构建辅助函数位于 `ai-service.php`，当前后台界面也会在 `assets/js/ai-writer.js` 中自行构建提示词模板。

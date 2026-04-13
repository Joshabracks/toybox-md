function escapeHtml(text) {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}
// converts an MDData tree into an HTML string
export function mdDataToHtml(data) {
    const parts = [];
    for (const [key, value] of Object.entries(data)) {
        const qIdx = key.indexOf("?");
        const baseKey = qIdx >= 0 ? key.slice(0, qIdx) : key;
        const paramStr = qIdx >= 0 ? key.slice(qIdx + 1) : "";
        const params = new URLSearchParams(paramStr);
        // heading group keys like "h1_0", "h2_1"
        const headingMatch = baseKey.match(/^h(\d+)_(\d+)$/);
        if (baseKey === "_root" && typeof value === "object") {
            parts.push(mdDataToHtml(value));
            continue;
        }
        if (headingMatch && typeof value === "object") {
            const level = headingMatch[1];
            const inner = value;
            // Traverse through _root wrappers to find actual content
            let contentObj = inner;
            while (Object.keys(contentObj).length === 1 &&
                typeof contentObj._root === "object") {
                contentObj = contentObj._root;
            }
            const firstKey = Object.keys(contentObj)[0];
            // use the first paragraph as heading text
            if (firstKey) {
                const fBase = firstKey.indexOf("?") >= 0 ? firstKey.slice(0, firstKey.indexOf("?")) : firstKey;
                if (fBase.startsWith("p_") && typeof contentObj[firstKey] === "string") {
                    const lines = contentObj[firstKey].split("\n");
                    parts.push(`<h${level}>${lines[0]}</h${level}>`);
                    if (lines.length > 1) {
                        parts.push(`<p>${lines.slice(1).join("<br>")}</p>`);
                    }
                    const rest = {};
                    for (const [k, v] of Object.entries(contentObj)) {
                        if (k !== firstKey)
                            rest[k] = v;
                    }
                    parts.push(mdDataToHtml(rest));
                    continue;
                }
            }
            parts.push(`<section>`);
            parts.push(mdDataToHtml(inner));
            parts.push(`</section>`);
            continue;
        }
        // leaf content elements
        const tag = baseKey.replace(/_\d+$/, "");
        if (typeof value === "string") {
            switch (tag) {
                case "p":
                    parts.push(`<p>${value.replace(/\n/g, "<br>")}</p>`);
                    break;
                case "code": {
                    const lang = params.get("lang");
                    const cls = lang ? ` class="language-${lang}"` : "";
                    parts.push(`<pre><code${cls}>${escapeHtml(value)}</code></pre>`);
                    break;
                }
                case "blockquote":
                    parts.push(`<blockquote><p>${value.replace(/\n/g, "<br>")}</p></blockquote>`);
                    break;
                case "ul":
                    parts.push(`<ul>${value.split("\n").map((li) => `<li>${li}</li>`).join("")}</ul>`);
                    break;
                case "ol":
                    parts.push(`<ol>${value.split("\n").map((li) => `<li>${li}</li>`).join("")}</ol>`);
                    break;
                case "hr":
                    parts.push(`<hr>`);
                    break;
                case "comment":
                    parts.push(value);
                    break;
                case "img": {
                    const src = decodeURIComponent(params.get("src") || "");
                    const alt = decodeURIComponent(params.get("alt") || "");
                    parts.push(`<img src="${src}" alt="${alt}" />`);
                    break;
                }
                default:
                    parts.push(`<div>${value}</div>`);
            }
        }
        else if (typeof value === "object") {
            if (tag === "md-document") {
                parts.push(`<article class="tb-document">`);
                parts.push(mdDataToHtml(value));
                parts.push(`</article>`);
            }
            else {
                parts.push(mdDataToHtml(value));
            }
        }
    }
    return parts.join("\n");
}
function collectPages(data, prefix = "") {
    const pages = [];
    const entries = Object.entries(data);
    const files = entries.filter(([key]) => key.endsWith(".md"));
    const dirs = entries.filter(([key]) => !key.endsWith(".md"));
    for (const [key, value] of [...files, ...dirs]) {
        if (key.endsWith(".md") && typeof value === "object") {
            const html = mdDataToHtml(value);
            const path = prefix ? `${prefix}/${key}` : key;
            const label = key.replace(/\.md$/, "");
            pages.push({ path, label, html });
        }
        else if (typeof value === "object") {
            const subPrefix = prefix ? `${prefix}/${key}` : key;
            pages.push(...collectPages(value, subPrefix));
        }
    }
    return pages;
}
function buildNavTree(data, prefix = "") {
    const files = [];
    const dirs = [];
    for (const [key, value] of Object.entries(data)) {
        if (key.endsWith(".md")) {
            files.push({
                type: "file",
                name: key,
                label: key.replace(/\.md$/, ""),
                path: prefix ? `${prefix}/${key}` : key,
            });
        }
        else if (typeof value === "object") {
            const subPrefix = prefix ? `${prefix}/${key}` : key;
            dirs.push({
                type: "directory",
                name: key,
                label: key,
                children: buildNavTree(value, subPrefix),
            });
        }
    }
    return [...files, ...dirs];
}
function renderSubmenu(node) {
    let html = `        <div class="tb-submenu">\n`;
    html += `          <button class="tb-submenu-toggle">${escapeHtml(node.label)}</button>\n`;
    html += `          <div class="tb-submenu-menu">\n`;
    for (const child of node.children || []) {
        if (child.type === "file") {
            html += `            <button class="tb-menu-item" data-page="${child.path}">${escapeHtml(child.label)}</button>\n`;
        }
        else {
            html += renderSubmenu(child);
        }
    }
    html += `          </div>\n`;
    html += `        </div>\n`;
    return html;
}
function renderDropdown(node) {
    let html = `    <div class="tb-dropdown">\n`;
    html += `      <button class="tb-dropdown-toggle">${escapeHtml(node.label)}</button>\n`;
    html += `      <div class="tb-dropdown-menu">\n`;
    for (const child of node.children || []) {
        if (child.type === "file") {
            html += `        <button class="tb-menu-item" data-page="${child.path}">${escapeHtml(child.label)}</button>\n`;
        }
        else {
            html += renderSubmenu(child);
        }
    }
    html += `      </div>\n`;
    html += `    </div>\n`;
    return html;
}
function renderToolbar(navTree, title) {
    let html = `<nav class="tb-toolbar">\n`;
    html += `  <span class="tb-title">${escapeHtml(title)}</span>\n`;
    html += `  <div class="tb-nav">\n`;
    for (const node of navTree) {
        if (node.type === "file") {
            html += `    <button class="tb-nav-item" data-page="${node.path}">${escapeHtml(node.label)}</button>\n`;
        }
        else {
            html += renderDropdown(node);
        }
    }
    html += `  </div>\n`;
    html += `</nav>`;
    return html;
}
function renderContentArea(pages) {
    let html = `<main class="tb-content">\n`;
    for (let i = 0; i < pages.length; i++) {
        const page = pages[i];
        const isActive = i === 0;
        const activeClass = isActive ? " tb-page-active" : "";
        const display = isActive ? "" : ` style="display:none"`;
        html += `  <div class="tb-page${activeClass}" data-page="${page.path}"${display}>\n`;
        html += `    ${page.html}\n`;
        html += `  </div>\n`;
    }
    html += `</main>`;
    return html;
}
function generateSiteCSS(colors) {
    const backFill = colors?.backFill ?? "#222222";
    const frontFillA = colors?.frontFillA ?? "#4C6851";
    const frontFillB = colors?.frontFillB ?? "#DDC6A7";
    const frontFillC = colors?.frontFillC ?? "#AB4541";
    return `:root {
  --back-fill: ${backFill};
  --front-fill-a: ${frontFillA};
  --front-fill-b: ${frontFillB};
  --front-fill-c: ${frontFillC};
}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
  font-size: 16px;
  line-height: 1.6;
  color: var(--back-fill);
  background: var(--back-fill);
}

/* === Toolbar === */
.tb-toolbar {
  display: flex;
  align-items: center;
  background: var(--front-fill-a);
  color: var(--front-fill-b);
  padding: 0 1.5rem;
  height: 3rem;
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.3);
}

.tb-title {
  font-weight: 600;
  font-size: 1.125rem;
  margin-right: 2rem;
  white-space: nowrap;
  color: var(--front-fill-b);
}

.tb-nav {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.tb-nav-item,
.tb-dropdown-toggle {
  background: none;
  border: none;
  color: var(--front-fill-b);
  font-size: 0.875rem;
  padding: 0.5rem 0.75rem;
  cursor: pointer;
  border-radius: 4px;
  font-family: inherit;
  text-transform: capitalize;
}

.tb-nav-item:hover,
.tb-dropdown-toggle:hover {
  background: rgba(0, 0, 0, 0.2);
}

.tb-nav-item.tb-active,
.tb-dropdown-toggle.tb-active {
  background: var(--front-fill-b);
  color: var(--front-fill-a);
  font-weight: 600;
}

.tb-dropdown {
  position: relative;
}

.tb-dropdown-menu {
  display: none;
  position: absolute;
  top: 100%;
  left: 0;
  background: var(--front-fill-b);
  border: 1px solid var(--front-fill-a);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  min-width: 10rem;
  padding: 0.25rem 0;
  z-index: 200;
}

.tb-dropdown-menu.tb-open {
  display: block;
}

.tb-menu-item {
  display: block;
  width: 100%;
  background: none;
  border: none;
  text-align: left;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  color: var(--back-fill);
  cursor: pointer;
  font-family: inherit;
  text-transform: capitalize;
}

.tb-menu-item:hover,
.tb-menu-item.tb-active {
  background: var(--front-fill-a);
  color: var(--front-fill-b);
}

.tb-submenu {
  position: relative;
}

.tb-submenu-toggle {
  display: block;
  width: 100%;
  background: none;
  border: none;
  text-align: left;
  padding: 0.5rem 1rem;
  font-size: 0.875rem;
  color: var(--back-fill);
  cursor: pointer;
  font-family: inherit;
  font-weight: 600;
  text-transform: capitalize;
}

.tb-submenu-toggle::after {
  content: "\\25B6";
  float: right;
  font-size: 0.625rem;
  line-height: 1.4;
}

.tb-submenu-toggle:hover {
  background: var(--front-fill-a);
  color: var(--front-fill-b);
}

.tb-submenu-menu {
  display: none;
  position: absolute;
  left: 100%;
  top: 0;
  background: var(--front-fill-b);
  border: 1px solid var(--front-fill-a);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  min-width: 10rem;
  padding: 0.25rem 0;
  z-index: 210;
}

.tb-submenu-menu.tb-open {
  display: block;
}

/* === Content === */
.tb-content {
  max-width: 48rem;
  margin: 2rem auto;
  padding: 0 1.5rem;
}

.tb-document {
  background: var(--front-fill-b);
  border-radius: 12px;
  padding: 2rem;
}

/* === Typography === */
h1, h2, h3, h4, h5, h6 {
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  font-weight: 600;
  line-height: 1.25;
  color: var(--back-fill);
}

h1 { font-size: 2em; border-bottom: 1px solid var(--front-fill-a); padding-bottom: 0.3em; }
h2 { font-size: 1.5em; border-bottom: 1px solid var(--front-fill-a); padding-bottom: 0.3em; }
h3 { font-size: 1.25em; }
h4 { font-size: 1em; }

p { margin-bottom: 1em; color: var(--back-fill); }

a { color: var(--front-fill-c); text-decoration: none; }
a:hover { text-decoration: underline; }

strong { font-weight: 600; }
em { font-style: italic; }

code {
  font-family: "SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace;
  font-size: 0.875em;
  background: var(--front-fill-a);
  color: var(--front-fill-b);
  padding: 0.2em 0.4em;
  border-radius: 4px;
}

pre {
  background: var(--front-fill-a);
  border: none;
  border-radius: 8px;
  padding: 1em;
  overflow-x: auto;
  margin-bottom: 1em;
}

pre code {
  background: none;
  padding: 0;
  font-size: 0.875em;
  color: var(--front-fill-b);
}

blockquote {
  border-left: 4px solid var(--front-fill-c);
  background: var(--front-fill-a);
  color: var(--front-fill-b);
  padding: 0.5em 1em;
  margin-bottom: 1em;
  border-radius: 0 8px 8px 0;
}

ul, ol {
  margin-bottom: 1em;
  padding-left: 2em;
  color: var(--back-fill);
}

li { margin-bottom: 0.25em; }

hr {
  border: none;
  border-top: 1px solid var(--front-fill-a);
  margin: 1.5em 0;
}

img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
  margin-bottom: 1em;
}`;
}
function generateSiteJS() {
    return `(function() {
  document.querySelectorAll('.tb-dropdown-toggle').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var menu = btn.parentElement.querySelector('.tb-dropdown-menu');
      var isOpen = menu.classList.contains('tb-open');
      document.querySelectorAll('.tb-dropdown-menu.tb-open, .tb-submenu-menu.tb-open').forEach(function(m) {
        m.classList.remove('tb-open');
      });
      if (!isOpen) menu.classList.add('tb-open');
    });
  });

  document.querySelectorAll('.tb-submenu-toggle').forEach(function(btn) {
    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      var menu = btn.parentElement.querySelector('.tb-submenu-menu');
      menu.classList.toggle('tb-open');
    });
  });

  function navigateTo(pagePath) {
    document.querySelectorAll('.tb-page').forEach(function(page) {
      page.style.display = 'none';
      page.classList.remove('tb-page-active');
    });
    var target = document.querySelector('.tb-page[data-page="' + pagePath + '"]');
    if (target) {
      target.style.display = '';
      target.classList.add('tb-page-active');
    }
    document.querySelectorAll('.tb-dropdown-menu.tb-open, .tb-submenu-menu.tb-open').forEach(function(m) {
      m.classList.remove('tb-open');
    });
    document.querySelectorAll('.tb-nav-item, .tb-menu-item, .tb-dropdown-toggle').forEach(function(item) {
      item.classList.remove('tb-active');
    });
    var navItem = document.querySelector('.tb-nav-item[data-page="' + pagePath + '"]');
    if (navItem) {
      navItem.classList.add('tb-active');
    } else {
      var menuItem = document.querySelector('.tb-menu-item[data-page="' + pagePath + '"]');
      if (menuItem) {
        var dropdown = menuItem.closest('.tb-dropdown');
        if (dropdown) {
          var toggle = dropdown.querySelector('.tb-dropdown-toggle');
          if (toggle) toggle.classList.add('tb-active');
        }
      }
    }
  }

  document.querySelectorAll('.tb-nav-item, .tb-menu-item').forEach(function(btn) {
    btn.addEventListener('click', function() {
      navigateTo(btn.getAttribute('data-page'));
    });
  });

  document.addEventListener('click', function() {
    document.querySelectorAll('.tb-dropdown-menu.tb-open, .tb-submenu-menu.tb-open').forEach(function(m) {
      m.classList.remove('tb-open');
    });
  });

  var firstPage = document.querySelector('.tb-page-active');
  if (firstPage) navigateTo(firstPage.getAttribute('data-page'));
})();`;
}
export function renderSite(data, metadata) {
    const title = metadata?.title || "Toybox MD";
    const pages = collectPages(data);
    const navTree = buildNavTree(data);
    const toolbarHtml = renderToolbar(navTree, title);
    const contentHtml = renderContentArea(pages);
    const css = generateSiteCSS(metadata?.colorScheme);
    const js = generateSiteJS();
    let head = `  <meta charset="UTF-8">\n`;
    head += `  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n`;
    head += `  <title>${escapeHtml(title)}</title>\n`;
    if (metadata?.cssPath) {
        head += `  <link rel="stylesheet" href="${metadata.cssPath}">\n`;
    }
    head += `  <style>\n${css}\n  </style>`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
${head}
</head>
<body>
${toolbarHtml}
${contentHtml}
<script>
${js}
</script>
</body>
</html>`;
}
//# sourceMappingURL=render.js.map
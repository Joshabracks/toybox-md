// MD Toybox Database utility
export { mdDataToHtml, renderSite } from "./render.js";
import { access, readdir as fsReaddir, readFile, constants, } from "node:fs/promises";
import { join } from "node:path";
export async function readdir(dirPath) {
    const data = await _readdir(dirPath);
    if (!data)
        return data;
    const dirName = dirPath.match(/[/\\]([^/\\]+)$/)?.[1] || "";
    return data[dirName];
}
// recursively gets files from given directory filepath
async function _readdir(dirPath) {
    const hasAccess = await access(dirPath, constants.R_OK | constants.W_OK)
        .then(() => true)
        .catch((err) => (err ? false : true));
    if (!hasAccess)
        return null;
    const dirName = dirPath.match(/[/\\]([^/\\]+)$/)?.[1] || "";
    const dirData = {};
    const entries = await fsReaddir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
        const fullPath = join(dirPath, entry.name);
        if (entry.isDirectory()) {
            const sub = await _readdir(fullPath);
            if (sub)
                dirData[entry.name] = sub[entry.name];
        }
        else if (entry.name.endsWith(".md")) {
            dirData[entry.name] = await readFile(fullPath, "utf-8");
        }
    }
    return { [dirName]: dirData };
}
// converts inline markdown syntax to html tags
export function parseInline(text) {
    return text
        // inline code (first to avoid parsing markdown inside backticks)
        .replace(/`([^`]+)`/g, "<code>$1</code>")
        // images
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
        // links
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
        // bold (allow single * inside for nested italic)
        .replace(/\*\*((?:[^*]|\*(?!\*))+)\*\*/g, "<strong>$1</strong>")
        // italic
        .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}
// parses a block of markdown content into tagged elements
export function parseContent(text) {
    const data = {};
    const counters = {};
    const lines = text.split("\n");
    let i = 0;
    const nextKey = (tag, params) => {
        const idx = counters[tag] ?? 0;
        counters[tag] = idx + 1;
        return params ? `${tag}_${idx}?${params}` : `${tag}_${idx}`;
    };
    while (i < lines.length) {
        const line = lines[i];
        // skip blank lines
        if (line.trim() === "") {
            i++;
            continue;
        }
        // fenced code block
        const codeMatch = line.match(/^```(\w*)$/);
        if (codeMatch) {
            const lang = codeMatch[1];
            const codeLines = [];
            i++;
            while (i < lines.length && !lines[i].startsWith("```")) {
                codeLines.push(lines[i]);
                i++;
            }
            i++; // skip closing ```
            const params = lang ? `lang=${lang}` : undefined;
            data[nextKey("code", params)] = codeLines.join("\n");
            continue;
        }
        // horizontal rule
        if (/^(---+|\*\*\*+|___+)$/.test(line.trim())) {
            data[nextKey("hr")] = "";
            i++;
            continue;
        }
        // standalone image
        const imgMatch = line.trim().match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
        if (imgMatch) {
            const params = `src=${encodeURIComponent(imgMatch[2])}&alt=${encodeURIComponent(imgMatch[1])}`;
            data[nextKey("img", params)] = "";
            i++;
            continue;
        }
        // blockquote
        if (line.startsWith("> ")) {
            const bqLines = [];
            while (i < lines.length && lines[i].startsWith("> ")) {
                bqLines.push(lines[i].slice(2));
                i++;
            }
            data[nextKey("blockquote")] = parseInline(bqLines.join("\n"));
            continue;
        }
        // unordered list
        if (/^[-*] /.test(line)) {
            const items = [];
            while (i < lines.length && /^[-*] /.test(lines[i])) {
                items.push(lines[i].replace(/^[-*] /, ""));
                i++;
            }
            data[nextKey("ul")] = items.map((item) => parseInline(item)).join("\n");
            continue;
        }
        // ordered list
        if (/^\d+\. /.test(line)) {
            const items = [];
            while (i < lines.length && /^\d+\. /.test(lines[i])) {
                items.push(lines[i].replace(/^\d+\. /, ""));
                i++;
            }
            data[nextKey("ol")] = items.map((item) => parseInline(item)).join("\n");
            continue;
        }
        // paragraph (collect consecutive non-blank, non-special lines)
        const pLines = [];
        while (i < lines.length && lines[i].trim() !== "" && !lines[i].startsWith("```") && !/^(---+|\*\*\*+|___+)$/.test(lines[i].trim()) && !/^[-*] /.test(lines[i]) && !/^\d+\. /.test(lines[i]) && !lines[i].startsWith("> ") && !/^!\[/.test(lines[i].trim())) {
            pLines.push(lines[i]);
            i++;
        }
        if (pLines.length > 0) {
            data[nextKey("p")] = parseInline(pLines.join("\n"));
        }
    }
    return data;
}
// walks raw MDData from readdir, parses each .md string, wraps in md-document
export async function parseMDFiles(rawData) {
    const result = {};
    for (const [key, value] of Object.entries(rawData)) {
        if (typeof value === "string") {
            const parsed = await parseGroups(value);
            if (parsed)
                result[key] = { "md-document_0": parsed };
        }
        else {
            result[key] = await parseMDFiles(value);
        }
    }
    return result;
}
export async function parseGroups(md, heading = '') {
    if (typeof md !== "string")
        return null;
    const data = {};
    let mdTrimmed = md.trim();
    heading = heading + "#";
    // base case: past h6, parse remaining content into block elements
    if (heading.length > 6) {
        return parseContent(mdTrimmed);
    }
    const splitData = mdTrimmed.split(new RegExp(`^${heading}[^#]`, "m"));
    if (splitData.length === 1 && mdTrimmed.charAt(0) !== '#') {
        const parsed = await parseGroups(splitData[0], heading);
        if (parsed)
            data['_root'] = parsed;
    }
    else {
        for (let index = 0; index < splitData.length; index++) {
            const s = splitData[index];
            if (!s.trim())
                continue;
            if (index === 0) {
                // Preamble before first heading at this level — this is the
                // parent heading's text/content, not a child heading group.
                // Parse directly as content so p_0 becomes the first key,
                // which mdDataToHtml will convert to an <h> tag.
                const parsed = parseContent(s.trim());
                if (Object.keys(parsed).length > 0) {
                    Object.assign(data, parsed);
                }
            }
            else {
                const parsed = await parseGroups(s, heading);
                if (parsed) {
                    data[`h${heading.length}_${index}`] = parsed;
                }
            }
        }
    }
    return data;
}
//# sourceMappingURL=index.js.map
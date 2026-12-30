// Checks the content of the plugin. Run: node scripts/check.mjs
// Its output is public in CI: it names the place of a problem and never repeats an address or a secret.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_SKILL_BYTES = 20_000;
const MAX_DESCRIPTION = 1024;
const MARK = /\[(measured \d+\.\d+(\.\d+)?|documented|code|assumed)\]/;
/** Folders git ignores or keeps for itself. */
const SKIP = new Set(['.git', '.worktrees', '.superpowers', 'node_modules', 'evals/results']);
const BINARY = /\.(png|jpe?g|gif|webp|ico)$/i;
/** Holds made-up examples of everything the check looks for. */
const OWN_TESTS = 'tests/check.test.mjs';

const HOST = /[a-z0-9][a-z0-9-]*\.church\.tools/gi;
const PUBLIC_HOSTS = new Set(['example', 'forum', 'www', 'api'].map((name) => `${name}.church.tools`));
const MAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi;
const PUBLIC_MAIL = /^(.+@example\.(com|org)|extensions@churchtools\.de|noreply@anthropic\.com)$/i;
/** Texts that only a real secret has. A placeholder such as `<token>`, `...` or `${token}` does not match. */
const SECRETS = [
    /\b[0-9a-f]{48,}\b/i,
    /\b(gh[pousr]|github_pat|sk|xox[abp])[_-]\w{16,}/,
    /\beyJ[\w-]{6,}\.[\w-]+\.[\w-]+/,
    /\b(Login|Bearer|Basic) +(?=[\w+/=-]*\d)[\w+/=-]{10,}/,
    /(token|secret|password|passwd|pwd)["']?\s*[=:]\s*["']?(?=[\w+/-]*\d)[\w+/-]{10,}/i,
    /\bCookie:\s*\w+=\w{8,}/i,
];

const slashes = (path) => path.replaceAll('\\', '/');

/** Every file below `root`, as a path relative to it with `/`. */
function walk(root, dir = root) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        const name = slashes(relative(root, path));
        if (SKIP.has(entry.name) || SKIP.has(name)) return [];
        return entry.isDirectory() ? walk(root, path) : [name];
    });
}

/** The lines with code blocks emptied, so that line numbers stay. */
function prose(lines) {
    let inCode = false;
    return lines.map((line) => {
        const fence = /^\s*```/.test(line);
        if (fence) inCode = !inCode;
        return fence || inCode ? '' : line;
    });
}

function checkFrontmatter(lines, name, folder) {
    const end = lines.indexOf('---', 1);
    if (lines[0] !== '---' || end < 0) return [`${name}: no frontmatter`];
    const head = lines.slice(1, end);
    const field = (key) => head.find((line) => line.startsWith(`${key}: `))?.slice(key.length + 2) ?? '';
    const problems = [];
    if (field('name') !== folder) problems.push(`${name}: name is not the folder's name "${folder}"`);
    const description = field('description');
    if (!description.startsWith('Use when')) problems.push(`${name}: description does not start with "Use when"`);
    if (description.length > MAX_DESCRIPTION) problems.push(`${name}: description is longer than ${MAX_DESCRIPTION}`);
    if (head.some((line) => line.startsWith('hooks:'))) problems.push(`${name}: hooks: this plugin has none, see the design`);
    return problems;
}

/** The files a Markdown file links to: `{ line, file }`, with `file` absolute, or `null` if the address is broken. */
function links(root, name, lines) {
    return prose(lines).flatMap((text, at) =>
        [...text.matchAll(/\]\(<?([^)>]+)>?\)/g)]
            .map(([, target]) => target)
            .filter((target) => !/^([a-z]+:|#)/i.test(target))
            .map((target) => {
                try {
                    return { line: at + 1, file: resolve(root, dirname(name), decodeURIComponent(target.split('#')[0])) };
                } catch {
                    return { line: at + 1, file: null };
                }
            }),
    );
}

function checkFacts(lines, name) {
    const text = prose(lines);
    if (text.some((line) => line.startsWith('No platform facts:'))) return [];
    if (!text.some((line) => line.startsWith('Marks:'))) return [`${name}: neither a "Marks:" nor a "No platform facts:" line`];
    return text.flatMap((line, at) => {
        if (/^[*+] /.test(line)) return [`${name}:${at + 1}: write a fact with "- "`];
        if (!line.startsWith('- ')) return [];
        // A fact goes on as long as the lines are indented.
        const end = text.findIndex((other, i) => i > at && !/^\s+\S/.test(other));
        return MARK.test(text.slice(at, end < 0 ? undefined : end).join(' ')) ? [] : [`${name}:${at + 1}: fact without a mark`];
    });
}

/** Letters of both cases and digits: not a word, a ruler or a checksum. */
const isRandom = (text) => /[a-z]/.test(text) && /[A-Z]/.test(text) && /\d/.test(text);
const hasInstance = (text) => (text.match(HOST) ?? []).some((host) => !PUBLIC_HOSTS.has(host.toLowerCase()));

function checkPrivate(lines, name) {
    return lines.flatMap((line, at) => {
        const problems = [];
        if (hasInstance(line)) problems.push('address of an instance');
        if ((line.match(MAIL) ?? []).some((mail) => !PUBLIC_MAIL.test(mail))) problems.push('e-mail address');
        if (SECRETS.some((secret) => secret.test(line)) || (line.match(/[A-Za-z0-9]{60,}/g) ?? []).some(isRandom)) {
            problems.push('looks like a secret');
        }
        return problems.map((problem) => `${name}:${at + 1}: ${problem}`);
    });
}

function checkManifests(root) {
    const read = (file) => JSON.parse(readFileSync(join(root, '.claude-plugin', file), 'utf8'));
    const plugin = read('plugin.json');
    const [entry] = read('marketplace.json').plugins;
    const problems = [];
    if ('hooks' in plugin || 'hooks' in entry || existsSync(join(root, 'hooks'))) problems.push('hooks: this plugin has none, see the design');
    if (entry.version !== plugin.version) problems.push('the manifests differ in their version');
    return problems;
}

/** Every problem of the plugin in `root`, one line each; empty if all is well. */
export function checkPlugin(root) {
    const problems = checkManifests(root);
    /** Text files by name, as lines. */
    const files = new Map();
    for (const name of walk(root)) {
        if (hasInstance(name)) problems.push('the name of a file holds the address of an instance');
        if (BINARY.test(name)) continue;
        const content = readFileSync(join(root, name));
        if (content.includes(0)) problems.push(`${name}: not UTF-8 text, so it cannot be checked`);
        else files.set(name, content.toString('utf8').split(/\r?\n/));
    }

    const linked = new Map();
    for (const [name, lines] of files) {
        if (name !== OWN_TESTS) problems.push(...checkPrivate(lines, name));
        if (!name.endsWith('.md')) continue;
        linked.set(name, links(root, name, lines));
        for (const { line, file } of linked.get(name)) if (!file || !existsSync(file)) problems.push(`${name}:${line}: dead link`);
    }

    const skills = [...files.keys()].filter((name) => /^skills\/[^/]+\/SKILL\.md$/.test(name));
    if (!skills.length) problems.push('there are no skills');
    for (const skill of skills) {
        const folder = dirname(skill);
        problems.push(...checkFrontmatter(files.get(skill), skill, folder.split('/')[1]));
        if (readFileSync(join(root, skill)).length > MAX_SKILL_BYTES) problems.push(`${skill}: larger than ${MAX_SKILL_BYTES} bytes`);
        const known = new Set(linked.get(skill).map(({ file }) => file));
        for (const [name, lines] of files) {
            if (!name.startsWith(`${folder}/references/`) || !name.endsWith('.md')) continue;
            if (!known.has(resolve(root, name))) problems.push(`${name}: not linked from its SKILL.md`);
            problems.push(...checkFacts(lines, name));
        }
    }
    return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const problems = checkPlugin(resolve(process.argv[2] ?? join(import.meta.dirname, '..')));
    for (const problem of problems) console.error(problem);
    console.log(problems.length ? `${problems.length} problems` : 'All good');
    process.exitCode = problems.length ? 1 : 0;
}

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
/**
 * The only places for files. Claude Code loads hooks, servers, commands and more from other folders of a plugin, and that
 * list grows, so everything unknown is refused.
 */
const PLACES = [
    /^\.claude-plugin\/(plugin|marketplace)\.json$/,
    /^(\.github|assets|docs|evals|scripts|tests)\//,
    /^(\.gitattributes|\.gitignore|CLAUDE\.md|LICENSE|README\.md|SECURITY\.md)$/,
    /^agents\/[^/]+\.md$/,
    /^skills\/[^/]+\/(SKILL\.md|references\/[^/]+)$/,
];
/** What an agent may use: it reads and answers, and changes nothing. Not `Skill`: a skill can run commands while it loads. */
const AGENT_TOOLS = new Set(['Read', 'Grep', 'Glob']);
const WEB_TOOLS = new Set(['WebSearch', 'WebFetch']);
/** The other agents read the code of users, which must not get out. */
const WEB_AGENT = 'ct-researcher';
/**
 * What a reviewer cannot see: hidden orders to an agent, or a line break for YAML that is none for this check. Control and
 * format characters, private use, line separators, everything Unicode says to show as nothing, and the blank braille sign.
 */
const INVISIBLE = /(?!\t)[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]/u;
const MARKET_KEYS = new Set(['name', 'description', 'owner', 'plugins']);
const PLUGIN_KEYS = new Set(['name', 'description', 'version', 'author', 'homepage', 'repository', 'license', 'keywords', 'source']);
const BINARY = /\.(png|jpe?g|gif|webp|ico)$/i;
/** Holds made-up examples of everything the check looks for. Only these are fine there, a real secret is not. */
const OWN_TESTS = 'tests/check.test.mjs';
const SAMPLES = /my-church|jane\.doe@[\w-]+|a@example\.com\.evil|(abcDEF123456)+/gi;

const HOST = /[a-z0-9][a-z0-9-]*\.church\.tools/gi;
const PUBLIC_HOSTS = new Set(['example', 'forum', 'blog', 'www', 'api'].map((name) => `${name}.church.tools`));
const MAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-z]{2,}/gi;
const PUBLIC_MAIL = /^(.+@example\.(com|org)|extensions@churchtools\.de|noreply@anthropic\.com)$/i;
/** Texts that only a real secret has. A placeholder such as `<token>`, `...` or `${token}` does not match. */
const SECRETS = [
    // Not the commit an action is pinned to: `uses: name@<commit>`.
    /(?<!uses: \S+@)\b[0-9a-f]{40,}\b/i,
    /\b(gh[pousr]_|github_pat_|sk[-_]|xox[abp]-)[\w-]{16,}/,
    /\beyJ[\w-]{6,}\.[\w-]+\.[\w-]+/,
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\b(Login|Bearer|Basic) +(?=[\w+/=-]*\d)[\w+/=-]{10,}/,
    /(token|secret|password|passwd|pwd)["']?\s*[=:]\s*["']?(?=[^\s"'`<>(){}$,;&]*\d)[^\s"'`<>(){}$,;&]{8,}/i,
    /login_token=[\w-]{20,}/i,
    /\bCookie:\s*\w+=\w{8,}/i,
];

const slashes = (path) => path.replaceAll('\\', '/');

/** Every file below `root`, as a path relative to it with `/`. */
function walk(root, dir = root) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = join(dir, entry.name);
        const name = slashes(relative(root, path));
        if (SKIP.has(name)) return [];
        return entry.isDirectory() ? walk(root, path) : [name];
    });
}

/** The lines with code blocks emptied, so that line numbers stay, and the line of a block that does not end. */
function withoutCode(lines) {
    let open = null;
    const text = lines.map((line, at) => {
        const [, fence, rest] = /^\s*(`{3,}|~{3,})(.*)$/.exec(line) ?? [];
        if (!open) {
            if (fence) open = { fence, line: at + 1 };
            return fence ? '' : line;
        }
        // Only a fence of the same sign, at least as long and with nothing behind it, ends the block.
        if (fence?.startsWith(open.fence) && !rest.trim()) open = null;
        return '';
    });
    return { text, unclosed: open?.line };
}

/** `expected` is the name of the folder or file, `keys` are the only fields allowed. */
function checkFrontmatter(lines, name, expected, keys) {
    const end = lines.indexOf('---', 1);
    if (lines[0] !== '---' || end < 0) return [`${name}: no frontmatter`];
    const head = lines.slice(1, end);
    // Claude Code ends the frontmatter at the first "---", even inside a value.
    if (head.some((line) => line.includes('---'))) return [`${name}: frontmatter has a "---" within`];
    // YAML would read these as a key or a comment, or give up and drop all fields.
    if (head.some((line) => /:\s*$|: .*:\s|\s#/.test(line))) return [`${name}: frontmatter has a value that YAML reads differently`];
    const field = (key) => head.find((line) => line.startsWith(`${key}: `))?.slice(key.length + 2) ?? '';
    const problems = [];
    if (field('name') !== expected) problems.push(`${name}: name is not "${expected}"`);
    const description = field('description');
    if (!description.startsWith('Use when')) problems.push(`${name}: description does not start with "Use when"`);
    if (description.length > MAX_DESCRIPTION) problems.push(`${name}: description is longer than ${MAX_DESCRIPTION}`);
    const found = head.map((line) => /^([a-z]+): /.exec(line)?.[1]);
    if (!found.every((key, at) => keys.includes(key) && found.indexOf(key) === at)) {
        problems.push(`${name}: frontmatter has more than one ${keys.join(', one ')}`);
    }
    // Without a list an agent gets every tool.
    const mayUse = (tool) => AGENT_TOOLS.has(tool) || (expected === WEB_AGENT && WEB_TOOLS.has(tool));
    if (keys.includes('tools') && !field('tools').split(',').every((tool) => mayUse(tool.trim()))) {
        problems.push(`${name}: tools are missing or more than this agent may have`);
    }
    return problems;
}

/** The files a Markdown file links to: `{ line, file }`, with `file` absolute, or `null` if the address is broken. */
function links(root, name, text) {
    return text.flatMap((line, at) =>
        [...line.matchAll(/\]\(([^)]+)\)|^ {0,3}\[[^\]]+\]:\s*(.+)$/g)]
            .map(([, inline, reference]) => (inline ?? reference).trim().replace(/\s+("[^"]*"|'[^']*')$/, '').replace(/^<(.*)>$/, '$1'))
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

/** Tables are left to people, as `SKILL.md` is. */
function checkFacts(text, name) {
    if (text.some((line) => line.startsWith('No platform facts:'))) return [];
    if (!text.some((line) => line.startsWith('Marks:'))) return [`${name}: neither a "Marks:" nor a "No platform facts:" line`];
    return text.flatMap((line, at) => {
        // An indented bullet belongs to the fact or step above it. Any other bullet would slip through.
        const above = text.slice(0, at).findLast((other) => /^\S/.test(other)) ?? '';
        if (/^( ?[*+]| -|-(?=\t)|\s*>[\s>]*[-*+])\s/.test(line) || (/^\s+[-*+]\s/.test(line) && !/^(-|\d+\.) /.test(above))) {
            return [`${name}:${at + 1}: write a fact with "- " at the start of the line`];
        }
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
        if (INVISIBLE.test(line)) problems.push('invisible character');
        if (hasInstance(line)) problems.push('address of an instance');
        if ((line.match(MAIL) ?? []).some((mail) => !PUBLIC_MAIL.test(mail))) problems.push('e-mail address');
        if (SECRETS.some((secret) => secret.test(line)) || (line.match(/[A-Za-z0-9]{60,}/g) ?? []).some(isRandom)) {
            problems.push('looks like a secret');
        }
        return problems.map((problem) => `${name}:${at + 1}: ${problem}`);
    });
}

function checkManifests(root) {
    const problems = [];
    const read = (file) => {
        try {
            return JSON.parse(readFileSync(join(root, '.claude-plugin', file), 'utf8'));
        } catch {
            // The error would repeat a part of the file.
            problems.push(`.claude-plugin/${file}: missing or no JSON`);
        }
    };
    const plugin = read('plugin.json');
    const market = read('marketplace.json');
    if (problems.length) return problems;
    if (!plugin?.version) return ['.claude-plugin/plugin.json: no version'];
    const plugins = market?.plugins;
    if (plugins?.length !== 1 || !plugins[0]) return ['.claude-plugin/marketplace.json: not exactly one plugin'];
    if (!Object.keys(market).every((key) => MARKET_KEYS.has(key))) problems.push('.claude-plugin/marketplace.json: unknown key');
    if (plugins[0].source !== './') problems.push('.claude-plugin/marketplace.json: source is not this repo ("./")');
    for (const [file, entry] of [['plugin.json', plugin], ['marketplace.json', plugins[0]]]) {
        if (!Object.keys(entry).every((key) => PLUGIN_KEYS.has(key))) problems.push(`.claude-plugin/${file}: unknown key, hooks and servers are not allowed`);
    }
    if (plugins[0].version !== plugin.version) problems.push('the manifests differ in their version');
    return problems;
}

/** Every problem of the plugin in `root`, one line each; empty if all is well. */
export function checkPlugin(root) {
    const problems = checkManifests(root);
    /** Text files by name, as lines. */
    const files = new Map();
    for (const name of walk(root)) {
        const inName = checkPrivate([name], 'name');
        if (inName.length) {
            // Its name must not be printed, so nothing else is said about it.
            problems.push(`the name of a file holds something private (${inName[0].slice('name:1: '.length)})`);
            continue;
        }
        if (!PLACES.some((place) => place.test(name))) {
            problems.push(`${name}: not a known place, see PLACES in scripts/check.mjs`);
            continue;
        }
        if (BINARY.test(name)) continue;
        const content = readFileSync(join(root, name));
        if (content.includes(0)) problems.push(`${name}: not UTF-8 text, so it cannot be checked`);
        else files.set(name, content.toString('utf8').split(/\r?\n/));
    }

    /** Markdown files by name, without their code blocks. */
    const texts = new Map();
    const linked = new Map();
    for (const [name, lines] of files) {
        problems.push(...checkPrivate(name === OWN_TESTS ? lines.map((line) => line.replace(SAMPLES, '<sample>')) : lines, name));
        if (!name.endsWith('.md')) continue;
        const { text, unclosed } = withoutCode(lines);
        if (unclosed) problems.push(`${name}:${unclosed}: code block without an end`);
        if (/^(skills|agents)\//.test(name)) {
            lines.forEach((line, at) => {
                if (/(^|\s)!`|```!/.test(line)) problems.push(`${name}:${at + 1}: a command that Claude Code runs when it loads the file`);
            });
        }
        texts.set(name, text);
        linked.set(name, links(root, name, text));
        for (const { line, file } of linked.get(name)) if (!file || !existsSync(file)) problems.push(`${name}:${line}: dead link`);
    }

    const skills = [...files.keys()].filter((name) => /^skills\/[^/]+\/SKILL\.md$/.test(name));
    if (!skills.length) problems.push('there are no skills');
    for (const skill of skills) {
        const folder = dirname(skill);
        problems.push(...checkFrontmatter(files.get(skill), skill, folder.split('/')[1], ['name', 'description']));
        if (readFileSync(join(root, skill)).length > MAX_SKILL_BYTES) problems.push(`${skill}: larger than ${MAX_SKILL_BYTES} bytes`);
        const known = new Set(linked.get(skill).map(({ file }) => file));
        for (const [name, text] of texts) {
            if (!name.startsWith(`${folder}/references/`)) continue;
            if (!known.has(resolve(root, name))) problems.push(`${name}: not linked from its SKILL.md`);
            problems.push(...checkFacts(text, name));
        }
    }
    for (const [name, lines] of files) {
        const [, agent] = /^agents\/(.+)\.md$/.exec(name) ?? [];
        if (agent) problems.push(...checkFrontmatter(lines, name, agent, ['name', 'description', 'tools']));
    }
    return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const problems = checkPlugin(resolve(process.argv[2] ?? join(import.meta.dirname, '..')));
    for (const problem of problems) console.error(problem);
    console.log(problems.length ? `${problems.length} problems` : 'All good');
    process.exitCode = problems.length ? 1 : 0;
}

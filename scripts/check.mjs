// Checks the content of the plugin. Run: node scripts/check.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_SKILL_BYTES = 20_000;
const MAX_DESCRIPTION = 1024;
const MARK = /\[(measured \d+\.\d+(\.\d+)?|documented|code|assumed)\]/;
const SKIP = new Set(['.git', '.worktrees', '.superpowers', 'node_modules', 'results']);
/** Addresses anyone may see: ChurchTools' own sites and the placeholder. */
const PUBLIC_HOSTS = new Set(['example.church.tools', 'forum.church.tools', 'www.church.tools', 'api.church.tools']);
const PUBLIC_MAIL = /@(example\.(com|org)|churchtools\.de|anthropic\.com)$/i;

const slashes = (path) => path.replaceAll('\\', '/');

function walk(dir) {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        if (SKIP.has(entry.name)) return [];
        const path = join(dir, entry.name);
        return entry.isDirectory() ? walk(path) : [path];
    });
}

const lines = (path) => readFileSync(path, 'utf8').split(/\r?\n/);

/** The lines with code blocks emptied, so that line numbers stay. */
function prose(path) {
    let inCode = false;
    return lines(path).map((line) => {
        const fence = /^\s*```/.test(line);
        if (fence) inCode = !inCode;
        return fence || inCode ? '' : line;
    });
}

function checkFrontmatter(path, name, dir) {
    const [first, ...rest] = lines(path);
    const end = rest.indexOf('---');
    if (first !== '---' || end < 0) return [`${name}: no frontmatter`];
    const field = (key) => rest.slice(0, end).find((line) => line.startsWith(`${key}: `))?.slice(key.length + 2) ?? '';
    const problems = [];
    if (field('name') !== dir) problems.push(`${name}: name is not the folder's name "${dir}"`);
    const description = field('description');
    if (!description.startsWith('Use when')) problems.push(`${name}: description does not start with "Use when"`);
    if (description.length > MAX_DESCRIPTION) problems.push(`${name}: description is longer than ${MAX_DESCRIPTION}`);
    return problems;
}

/** Relative link targets of a Markdown file, as absolute paths. */
function linkTargets(path) {
    return [...prose(path).join('\n').matchAll(/\]\(<?([^)>]+)>?\)/g)]
        .map(([, target]) => target)
        .filter((target) => !/^([a-z]+:|#)/i.test(target))
        .map((target) => ({ target, file: resolve(dirname(path), decodeURIComponent(target.split('#')[0])) }));
}

function checkFacts(path, name) {
    const text = prose(path);
    if (text.some((line) => line.startsWith('No platform facts:'))) return [];
    if (!text.some((line) => line.startsWith('Marks:'))) return [`${name}: neither a "Marks:" nor a "No platform facts:" line`];
    const problems = [];
    text.forEach((line, at) => {
        if (!line.startsWith('- ')) return;
        // A fact goes on until the next bullet, heading or empty line.
        const next = text.findIndex((other, i) => i > at && !/^\s+\S/.test(other));
        if (!MARK.test(text.slice(at, next < 0 ? undefined : next).join(' '))) problems.push(`${name}:${at + 1}: fact without a mark`);
    });
    return problems;
}

/** Letters of both cases and digits: not a word, a ruler or a checksum. */
const isRandom = (text) => /[a-z]/.test(text) && /[A-Z]/.test(text) && /\d/.test(text);

function checkPrivate(path, name) {
    return lines(path).flatMap((line, at) => {
        const where = `${name}:${at + 1}`;
        const problems = [];
        for (const [host] of line.matchAll(/[a-z0-9][a-z0-9-]*\.church\.tools/gi)) {
            if (!PUBLIC_HOSTS.has(host.toLowerCase())) problems.push(`${where}: address of an instance: ${host}`);
        }
        for (const [mail] of line.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)) {
            if (!PUBLIC_MAIL.test(mail)) problems.push(`${where}: e-mail address`);
        }
        if ((line.match(/[A-Za-z0-9]{60,}/g) ?? []).some(isRandom)) problems.push(`${where}: looks like a token`);
        return problems;
    });
}

function checkManifests(root) {
    const read = (file) => JSON.parse(readFileSync(join(root, '.claude-plugin', file), 'utf8'));
    const plugin = read('plugin.json');
    const problems = [];
    if ('hooks' in plugin || existsSync(join(root, 'hooks'))) problems.push('hooks: this plugin has none, see the design');
    if (read('marketplace.json').plugins[0].version !== plugin.version) problems.push('the manifests differ in their version');
    return problems;
}

/** Every problem of the plugin in `root`, one line each; empty if all is well. */
export function checkPlugin(root) {
    const files = walk(root);
    const name = (path) => slashes(relative(root, path));
    const problems = checkManifests(root);
    const skills = files.filter((path) => /^skills\/[^/]+\/SKILL\.md$/.test(name(path)));
    if (!skills.length) problems.push('there are no skills');

    const linked = new Map(files.filter((path) => path.endsWith('.md')).map((path) => [path, linkTargets(path)]));
    for (const [path, targets] of linked) {
        for (const { target, file } of targets) if (!existsSync(file)) problems.push(`${name(path)}: dead link ${target}`);
    }
    for (const skill of skills) {
        problems.push(...checkFrontmatter(skill, name(skill), name(skill).split('/')[1]));
        if (statSync(skill).size > MAX_SKILL_BYTES) problems.push(`${name(skill)}: larger than ${MAX_SKILL_BYTES} bytes`);
        const known = new Set(linked.get(skill).map(({ file }) => file));
        for (const path of files.filter((file) => file.startsWith(join(dirname(skill), 'references')) && file.endsWith('.md'))) {
            if (!known.has(path)) problems.push(`${name(path)}: not linked from its SKILL.md`);
            problems.push(...checkFacts(path, name(path)));
        }
    }
    // The check's own tests hold made-up examples of what it looks for.
    for (const path of files) if (!name(path).startsWith('tests/')) problems.push(...checkPrivate(path, name(path)));
    return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const problems = checkPlugin(resolve(import.meta.dirname, '..'));
    for (const problem of problems) console.error(problem);
    console.log(problems.length ? `${problems.length} problems` : 'All good');
    process.exitCode = problems.length ? 1 : 0;
}

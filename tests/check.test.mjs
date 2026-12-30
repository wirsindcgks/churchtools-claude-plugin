import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { checkPlugin } from '../scripts/check.mjs';

const SKILL = '---\nname: ct-demo\ndescription: Use when testing.\n---\n\n# Demo\n\nSee [facts](references/facts.md).\n';
const FACTS = '# Facts\n\nMarks: see the skill.\n\n- One fact. [measured 3.140]\n';
const manifest = (version) => JSON.stringify({ name: 'churchtools', version });
const market = (version) => JSON.stringify({ plugins: [{ name: 'churchtools', version }] });

/** Checks a small valid plugin, changed by `files` (`null` removes a file). */
function check(files = {}) {
    const root = mkdtempSync(join(tmpdir(), 'ct-check-'));
    const all = {
        '.claude-plugin/plugin.json': manifest('0.1.0'),
        '.claude-plugin/marketplace.json': market('0.1.0'),
        'skills/ct-demo/SKILL.md': SKILL,
        'skills/ct-demo/references/facts.md': FACTS,
        ...files,
    };
    try {
        for (const [name, content] of Object.entries(all)) {
            if (content === null) continue;
            mkdirSync(dirname(join(root, name)), { recursive: true });
            writeFileSync(join(root, name), content);
        }
        return checkPlugin(root);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}

/** Exactly one problem, and it matches. */
const only = (problems, pattern) => {
    assert.equal(problems.length, 1, problems.join('\n'));
    assert.match(problems[0], pattern);
};
const skill = (content) => ({ 'skills/ct-demo/SKILL.md': content });
const facts = (line) => ({ 'skills/ct-demo/references/facts.md': `${FACTS}${line}\n` });

test('a valid plugin has no problems, with LF and CRLF', () => {
    assert.deepEqual(check(), []);
    assert.deepEqual(check({ ...skill(SKILL.replaceAll('\n', '\r\n')), 'skills/ct-demo/references/facts.md': FACTS.replaceAll('\n', '\r\n') }), []);
});

test('no skill at all is a problem', () => {
    only(check({ 'skills/ct-demo/SKILL.md': null, 'skills/ct-demo/references/facts.md': null }), /no skills/);
});

test('frontmatter: name, trigger, length', () => {
    only(check(skill(SKILL.replace('name: ct-demo', 'name: other'))), /SKILL\.md: name/);
    only(check(skill(SKILL.replace('Use when testing.', 'Explains things.'))), /Use when/);
    only(check(skill(SKILL.replace('testing.', 'x'.repeat(1016)))), /1024/);
    assert.deepEqual(check(skill(SKILL.replace('testing.', 'x'.repeat(1015)))), []);
    assert.ok(check(skill('# No frontmatter\n\n[facts](references/facts.md)\n')).some((p) => /frontmatter/.test(p)));
});

test('SKILL.md may have 20000 bytes, not more', () => {
    const fill = (size) => SKILL + 'x'.repeat(size - Buffer.byteLength(SKILL));
    assert.deepEqual(check(skill(fill(20000))), []);
    only(check(skill(fill(20001))), /20000/);
});

test('links: missing files are found, anchors and web links are fine', () => {
    only(check(skill(`${SKILL}[gone](references/gone.md)\n`)), /references\/gone\.md/);
    assert.deepEqual(check(skill(`${SKILL}[a](references/facts.md#one) [b](#demo) [c](https://forum.church.tools/topic/1)\n`)), []);
});

test('a reference file needs a link from its skill', () => {
    only(check({ 'skills/ct-demo/references/lost.md': FACTS }), /lost\.md.*not linked/);
});

test('every top-level fact needs a mark', () => {
    only(check(facts('- No mark here.')), /facts\.md:6.*mark/);
    only(check(facts('- Wrong mark. [measured]')), /facts\.md:6.*mark/);
    for (const mark of ['[measured 3.136]', '[documented]', '[code]', '[assumed]']) assert.deepEqual(check(facts(`- Fact. ${mark}`)), []);
    // The mark may stand on a continuation line; nested bullets belong to their parent; code is not a fact.
    assert.deepEqual(check(facts('- A long fact\n  that goes on. [code]\n  - a detail\n\n```yaml\n- item\n```')), []);
});

test('a reference file says whether it holds platform facts', () => {
    only(check({ 'skills/ct-demo/references/facts.md': '# Facts\n\n- One.\n' }), /Marks:/);
    assert.deepEqual(check({ 'skills/ct-demo/references/facts.md': '# How to\n\nNo platform facts: a how-to.\n\n- One.\n' }), []);
});

test('private data is found in any text file, and never repeated for tokens', () => {
    only(check({ 'docs/a.md': 'See https://my-church.church.tools/api\n' }), /docs\/a\.md:1.*my-church\.church\.tools/);
    only(check({ 'docs/a.md': 'MY-CHURCH.CHURCH.TOOLS\n' }), /instance/);
    assert.deepEqual(check({ 'docs/a.md': 'https://example.church.tools https://forum.church.tools https://www.church.tools <instance>.church.tools\n' }), []);
    only(check({ 'docs/a.md': 'mail: jane.doe@some-church.de\n' }), /e-mail/);
    assert.deepEqual(check({ 'docs/a.md': 'extensions@churchtools.de, a@example.com, @churchtools/churchtools-client\n' }), []);
    const token = 'aB3'.repeat(30);
    const [problem, ...rest] = check({ 'evals/x/prompt.md': `Authorization: Login ${token}\n` });
    assert.equal(rest.length, 0);
    assert.match(problem, /token/);
    assert.ok(!problem.includes(token));
});

test('no hooks, in no form', () => {
    only(check({ 'hooks/hooks.json': '{}' }), /hooks/);
    only(check({ '.claude-plugin/plugin.json': JSON.stringify({ version: '0.1.0', hooks: './x.json' }) }), /hooks/);
});

test('both manifests have the same version', () => {
    only(check({ '.claude-plugin/marketplace.json': market('0.2.0') }), /version/);
});

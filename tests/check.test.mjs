import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, test } from 'node:test';
import { checkPlugin } from '../scripts/check.mjs';

const SCRIPT = resolve(import.meta.dirname, '../scripts/check.mjs');
const SKILL = '---\nname: ct-demo\ndescription: Use when testing.\n---\n\n# Demo\n\nSee [facts](references/facts.md).\n';
const FACTS = '# Facts\n\nMarks: see the skill.\n\n- One fact. [measured 3.140]\n';
const SKILL_FILE = 'skills/ct-demo/SKILL.md';
const FACTS_FILE = 'skills/ct-demo/references/facts.md';
const PLUGIN_FILE = '.claude-plugin/plugin.json';
const MARKET_FILE = '.claude-plugin/marketplace.json';
const market = (entry) => JSON.stringify({ plugins: [{ name: 'churchtools', version: '0.1.0', ...entry }] });

/** Runs `use` on a small valid plugin, changed by `files` (`null` removes a file). */
function withPlugin(files, use) {
    const root = mkdtempSync(join(tmpdir(), 'ct-check-'));
    const all = { [PLUGIN_FILE]: '{"version":"0.1.0"}', [MARKET_FILE]: market(), [SKILL_FILE]: SKILL, [FACTS_FILE]: FACTS, ...files };
    try {
        for (const [name, content] of Object.entries(all)) {
            if (content === null) continue;
            mkdirSync(dirname(join(root, name)), { recursive: true });
            writeFileSync(join(root, name), content);
        }
        return use(root);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}
const check = (files = {}) => withPlugin(files, checkPlugin);
const fine = (files) => assert.deepEqual(check(files), []);
/** Exactly one problem, and it matches. */
function only(files, pattern) {
    const problems = check(files);
    assert.equal(problems.length, 1, problems.join('\n') || 'no problem found');
    assert.match(problems[0], pattern);
}
const skill = (content) => ({ [SKILL_FILE]: content });
const facts = (text) => ({ [FACTS_FILE]: `${FACTS}${text}\n` });
const doc = (text) => ({ 'docs/a.md': `${text}\n` });

describe('the plugin as a whole', () => {
    test('a valid one has no problems', () => fine({}));
    test('line ends of Windows make no difference', () => {
        fine({ [SKILL_FILE]: SKILL.replaceAll('\n', '\r\n'), [FACTS_FILE]: FACTS.replaceAll('\n', '\r\n') });
    });
    test('without a skill it is broken', () => only({ [SKILL_FILE]: null, [FACTS_FILE]: null }, /no skills/));
    test('every skill is checked, not only the first', () => {
        only({ 'skills/ct-zzz/SKILL.md': '---\nname: other\ndescription: Use when testing.\n---\n' }, /ct-zzz\/SKILL\.md: name/);
    });
    test('both manifests need the same version', () => only({ [MARKET_FILE]: market({ version: '0.2.0' }) }, /version/));
});

describe('no hooks', () => {
    test('as a folder', () => only({ 'hooks/hooks.json': '{}' }, /hooks/));
    test('in plugin.json', () => only({ [PLUGIN_FILE]: '{"version":"0.1.0","hooks":"./x.json"}' }, /hooks/));
    test('in the marketplace entry', () => only({ [MARKET_FILE]: market({ hooks: './x.json' }) }, /hooks/));
    test('in the frontmatter of a skill', () => only(skill(SKILL.replace('---\n\n', 'hooks:\n  Stop: []\n---\n\n')), /hooks/));
});

describe('frontmatter', () => {
    test('the name is the one of the folder', () => only(skill(SKILL.replace('name: ct-demo', 'name: other')), /name/));
    test('the description starts with its trigger', () => only(skill(SKILL.replace('Use when', 'Explains')), /Use when/));
    test('the description has 1024 characters at most', () => {
        fine(skill(SKILL.replace('testing.', 'x'.repeat(1015))));
        only(skill(SKILL.replace('testing.', 'x'.repeat(1016))), /1024/);
    });
    test('it has to be there', () => only(skill('See [facts](references/facts.md).\n'), /no frontmatter/));
    test('it has to end', () => only(skill(SKILL.replace('---\n\n', '\n')), /no frontmatter/));
});

test('SKILL.md has 20000 bytes at most', () => {
    const fill = (size) => SKILL + 'x'.repeat(size - Buffer.byteLength(SKILL));
    fine(skill(fill(20000)));
    only(skill(fill(20001)), /20000/);
});

describe('links', () => {
    test('a dead one is found in a skill', () => only(skill(`${SKILL}[x](references/gone.md)\n`), /SKILL\.md:9: dead link/));
    test('a dead one is found in any other Markdown file', () => only({ 'README.md': '[x](gone.md)\n' }, /README\.md:1: dead link/));
    test('anchors and web addresses are fine', () => {
        fine(skill(`${SKILL}[a](references/facts.md#one) [b](#demo) [c](https://forum.church.tools/topic/1)\n`));
    });
    test('names with spaces work', () => fine({ ...skill(`${SKILL}[a](references/my%20facts.md)\n`), 'skills/ct-demo/references/my facts.md': FACTS }));
    test('a broken escape is a dead link, not a crash', () => only(doc('[x](50%zz.md)'), /dead link/));
    test('links in code blocks do not count', () => fine(doc('```\n[x](gone.md)\n```')));
    test('a reference file needs one from its skill', () => only({ 'skills/ct-demo/references/lost.md': FACTS }, /lost\.md: not linked/));
});

describe('marks in reference files', () => {
    test('a fact without one is found', () => only(facts('- No mark here.'), /facts\.md:6: fact without a mark/));
    test('the mark of the next fact does not count', () => {
        only(facts('- No mark here.\n- The next one. [code]'), /facts\.md:6:/);
        only(facts('- No mark here.\n\nA text. [code]'), /facts\.md:6:/);
    });
    test('a measurement names its version', () => only(facts('- Fact. [measured]'), /facts\.md:6:/));
    for (const mark of ['[measured 3.136]', '[measured 3.140.2]', '[documented]', '[code]', '[assumed]']) {
        test(`${mark} is one`, () => fine(facts(`- Fact. ${mark}`)));
    }
    test('it may stand on a later line of the fact', () => fine(facts('- A long fact\n  that goes on. [code]\n  - a detail')));
    test('other bullet signs would slip through, so they are refused', () => only(facts('* Fact.'), /facts\.md:6: .*"- "/));
    test('numbered lists are advice and need none', () => fine(facts('1. Do this.')));
    test('code is not a fact', () => fine(facts('```yaml\n- item\n```')));
    test('the file has to say what it holds', () => only({ [FACTS_FILE]: '# Facts\n\n- One.\n' }, /"Marks:"/));
    test('a file without platform facts says so', () => fine({ [FACTS_FILE]: 'No platform facts: a how-to.\n\n- One.\n' }));
    test('SKILL.md mixes facts and advice and is left to people', () => fine(skill(`${SKILL}\nMarks: here.\n\n- Advice.\n`)));
});

/** The problem names the place and never repeats what was found: the output of CI is public. */
function secret(files, place, hidden) {
    const problems = check(files);
    assert.equal(problems.length, 1, problems.length ? problems.join('\n') : 'no problem found');
    assert.ok(problems[0].startsWith(place), problems[0]);
    assert.ok(!problems[0].toLowerCase().includes(hidden.toLowerCase()), 'the output repeats the secret');
}

describe('addresses of instances', () => {
    for (const file of ['docs/a.md', 'evals/x/case.yaml', 'scripts/x.mjs', 'data.json', 'tests/other.mjs', 'docs/results/a.txt']) {
        test(`are found in ${file}`, () => secret({ [file]: 'https://my-church.church.tools/api\n' }, `${file}:1`, 'my-church'));
    }
    test('are found in capitals', () => secret(doc('MY-CHURCH.CHURCH.TOOLS'), 'docs/a.md:1', 'my-church'));
    test('are found behind a public one', () => secret(doc('https://forum.church.tools https://my-church.church.tools'), 'docs/a.md:1', 'my-church'));
    test('are found in the name of a file', () => secret({ 'docs/my-church.church.tools.md': 'x\n' }, 'the name of a file', 'my-church'));
    test('public ones and placeholders are fine', () => {
        fine(doc('example.church.tools forum.church.tools www.church.tools api.church.tools <instance>.church.tools *.church.tools'));
    });
});

describe('e-mail addresses', () => {
    test('are found', () => secret(doc('jane.doe@some-church.de'), 'docs/a.md:1', 'jane.doe'));
    test('are found if they only begin like a harmless one', () => secret(doc('a@example.com.evil.de'), 'docs/a.md:1', 'evil'));
    test('of persons at ChurchTools are found', () => secret(doc('jane.doe@churchtools.de'), 'docs/a.md:1', 'jane.doe'));
    test('a package with its version is none', () => fine(doc('npm install -g @anthropic-ai/claude-code@2.1.358')));
    test('examples, the public contact and package names are fine', () => {
        fine(doc('extensions@churchtools.de noreply@anthropic.com a@example.com a@example.org @churchtools/churchtools-client'));
    });
});

describe('secrets', () => {
    // No hex digits: a long hex number is a case of its own.
    const mixed = 'xY3'.repeat(20);
    const cases = {
        'a long random text': mixed,
        'a long hex number': 'a1b2c3d4'.repeat(8),
        'a login header': 'Authorization: Login abcDEF123456',
        'a bearer token': 'Authorization: Bearer abcDEF123456',
        'a token in an address': 'https://example.church.tools/ccm/x/?login_token=abcDEF123456&user_id=1',
        'a client secret': 'client_secret=abcDEF123456',
        'a quoted secret': '"client_secret": "abcDEF123456"',
        'a password': 'CT_PASSWORD=abcDEF123456',
        'a session cookie': 'Cookie: ChurchToolsV2_abc=abcDEF123456',
        'a GitHub token': 'ghp_abcDEF123456abcDEF123456',
        'a JSON web token': 'eyJhbGciOi.eyJzdWIiOi.abcDEF123456',
    };
    for (const [name, text] of Object.entries(cases)) {
        test(`${name} is found`, () => secret(doc(text), 'docs/a.md:1', text.match(/abcDEF123456|xY3xY3|c3d4a1b2/)[0]));
    }
    test('one in a dead link is not repeated', () => {
        const problems = check(doc('[x](page.md?login_token=abcDEF123456)'));
        assert.equal(problems.length, 2);
        assert.ok(!problems.join().includes('abcDEF123456'));
    });
    test('59 random characters are not enough', () => fine(doc(mixed.slice(1))));
    test('long words without digits are fine', () => fine(doc('xY'.repeat(40))));
    test('placeholders and code are fine', () => {
        fine(doc('Authorization: Login <token> `Login ${env.CT_LOGIN_TOKEN}` ?login_token=<token>&user_id=<id> login_token=... password: string VITE_PASSWORD`'));
    });
});

test('a file that cannot be read as text is reported, pictures are not', () => {
    only({ 'docs/a.md': Buffer.from('my-church.church.tools', 'utf16le') }, /docs\/a\.md: not UTF-8/);
    fine({ 'assets/icon.png': Buffer.from([0x89, 0x50, 0, 0]) });
});

test('folders that git ignores are not read', () => {
    const bad = 'https://my-church.church.tools\n';
    fine({ 'evals/results/r.json': bad, '.worktrees/1/a.md': bad, 'node_modules/x/a.md': bad, '.git/x': bad, '.superpowers/x': bad });
});

describe('the command', () => {
    const run = (files) => withPlugin(files, (root) => spawnSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' }));
    test('ends with 0 if all is well', () => {
        const { status, stdout, stderr } = run({});
        assert.deepEqual({ status, stdout, stderr }, { status: 0, stdout: 'All good\n', stderr: '' });
    });
    test('ends with 1 and names each problem', () => {
        const { status, stdout, stderr } = run(facts('- No mark.\n- None here.'));
        assert.equal(status, 1);
        assert.equal(stdout, '2 problems\n');
        assert.equal(stderr.trim().split('\n').length, 2);
    });
});

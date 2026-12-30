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
const market = (entry) => JSON.stringify({ plugins: [{ name: 'churchtools', version: '0.1.0', source: './', ...entry }] });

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
    test('without a version it is broken', () => {
        only({ [PLUGIN_FILE]: '{}', [MARKET_FILE]: market({ version: undefined }) }, /plugin\.json: no version/);
    });
    test('a plugin.json with null is no crash', () => only({ [PLUGIN_FILE]: 'null' }, /plugin\.json: /));
    test('both manifests need the same version', () => only({ [MARKET_FILE]: market({ version: '0.2.0' }) }, /version/));
    for (const file of [PLUGIN_FILE, MARKET_FILE]) {
        test(`a broken ${file} is named without its content`, () => {
            const problems = check({ [file]: '{"version": abcDEF123456' });
            assert.ok(problems.some((problem) => problem.startsWith(`${file}: `)), problems.join('\n'));
            assert.ok(!problems.join().includes('abcDEF123456'));
        });
    }
});

describe('nothing that runs on the computers of users', () => {
    for (const file of ['hooks/hooks.json', 'hooks/other.mjs', '.mcp.json', '.lsp.json', 'bin/tool', 'monitors/monitors.json', 'settings.json', 'commands/x.md', 'agents/deep/x.md', 'agents/x.mjs', 'Hooks/hooks.json', '.MCP.json',
        'workflows/x.js', 'output-styles/x.md', 'themes/x.json', '.claude/settings.json', 'something-new/x.txt']) {
        test(`no ${file}`, () => only({ [file]: '{}' }, /not a known place/));
    }
    for (const file of ['skills/SKILL.md', 'skills/ct-other/skill.md', 'skills/ct-demo/scripts/x.mjs', 'skills/ct-demo/references/deep/SKILL.md']) {
        test(`no ${file}`, () => only({ [file]: 'x\n' }, /not a known place/));
    }
    test('the same names further down are fine', () => fine({ 'docs/hooks/x.md': 'Now: !`date`\n', 'docs/commands/x.md': 'x\n' }));
    test('the usual entries of a manifest are fine', () => {
        const more = { name: 'x', description: 'x', author: { name: 'x' }, homepage: 'x', repository: 'x', license: 'MIT', keywords: [] };
        fine({ [PLUGIN_FILE]: JSON.stringify({ version: '0.1.0', ...more }), [MARKET_FILE]: market(more) });
    });
    test('no other root for the plugin', () => {
        only({ [MARKET_FILE]: JSON.stringify({ metadata: { pluginRoot: './x' }, plugins: [{ version: '0.1.0', source: './' }] }) }, /marketplace\.json: unknown key/);
    });
    test('no MCP server in plugin.json', () => only({ [PLUGIN_FILE]: '{"version":"0.1.0","mcpServers":{}}' }, /plugin\.json: .*key/));
    test('no plugin from another place', () => {
        only({ [MARKET_FILE]: market({ source: 'https://example.com/x' }) }, /marketplace\.json: .*source/);
        only({ [MARKET_FILE]: market({ source: undefined }) }, /marketplace\.json: .*source/);
    });
    for (const content of ['{}', '{"plugins":[null]}', '{"plugins":{}}', 'null']) {
        test(`no marketplace with ${content}`, () => only({ [MARKET_FILE]: content }, /marketplace\.json: .*exactly one plugin/));
    }
    test('no second plugin in the marketplace', () => {
        only({ [MARKET_FILE]: JSON.stringify({ plugins: [{ version: '0.1.0' }, { version: '0.1.0' }] }) }, /exactly one plugin/);
    });
    for (const line of ['hooks: {}', '"hooks": {}', '{hooks: {}}', 'allowed-tools: Bash']) {
        test(`no "${line}" in the frontmatter`, () => only(skill(SKILL.replace('---\n\n', `${line}\n---\n\n`)), /SKILL\.md: frontmatter/));
    }
    for (const text of ['Now: !`date`', '!`date`', '```!\ndate\n```', '````!\ndate\n````', '   ```!\n   date\n   ```', '> ```! date', 'Now ```!date```']) {
        test(`no command in a skill: ${JSON.stringify(text)}`, () => only(skill(`${SKILL}${text}\n`), /SKILL\.md:9: .*command/));
    }
    test('no command in a reference file', () => only(facts('Now: !`date`'), /facts\.md:6: .*command/));
    test('a negated name in code is no command', () => fine(facts('Use `!ready` here.')));
    test('in plugin.json', () => only({ [PLUGIN_FILE]: '{"version":"0.1.0","hooks":"./x.json"}' }, /hooks/));
    test('in the marketplace entry', () => only({ [MARKET_FILE]: market({ hooks: './x.json' }) }, /hooks/));
    test('in the frontmatter of a skill', () => only(skill(SKILL.replace('---\n\n', 'hooks:\n  Stop: []\n---\n\n')), /frontmatter/));
});

describe('agents', () => {
    const agent = (head, name = 'ct-helper') => ({ [`agents/${name}.md`]: `---\n${head}\n---\n\nYou help.\n` });
    const HEAD = 'name: ct-helper\ndescription: Use when testing.\ntools: Read, Grep, Glob';
    test('one that only reads is fine', () => fine(agent(HEAD)));
    test('the name is the one of the file', () => only(agent(HEAD, 'other'), /agents\/other\.md: name/));
    test('the description starts with its trigger', () => only(agent(HEAD.replace('Use when', 'Helps')), /Use when/));
    // A skill can run commands while it loads, and another agent can have more tools.
    for (const tool of ['Bash', 'PowerShell', 'Write', 'Edit', 'NotebookEdit', 'Skill', 'Agent', 'Task', 'mcp__x__y', '*', 'Bash(git:*)', 'read']) {
        test(`it may not have ${tool}`, () => only(agent(`${HEAD}, ${tool}`), /ct-helper\.md: tools/));
    }
    for (const tool of ['WebSearch', 'WebFetch']) {
        test(`only the researcher may have ${tool}`, () => {
            fine(agent(`${HEAD}, ${tool}`.replace('ct-helper', 'ct-researcher'), 'ct-researcher'));
            only(agent(`${HEAD}, ${tool}`.replace('ct-helper', 'ct-reviewer'), 'ct-reviewer'), /ct-reviewer\.md: tools/);
        });
    }
    test('the second agent is checked too', () => {
        only({ ...agent(HEAD.replace('ct-helper', 'ct-a'), 'ct-a'), ...agent(`${HEAD}, Bash`.replace('ct-helper', 'ct-b'), 'ct-b') }, /ct-b\.md: tools/);
    });
    test('it needs a frontmatter', () => only({ 'agents/ct-helper.md': 'You help.\n' }, /ct-helper\.md: no frontmatter/));
    test('the description has 1024 characters at most', () => only(agent(HEAD.replace('testing.', 'x'.repeat(1016))), /1024/));
    test('a list does not go on in the next line', () => only(agent(`${HEAD}\n  , Bash`), /ct-helper\.md: frontmatter/));
    test('without a list it would have all tools', () => only(agent(HEAD.replace(/\ntools.*/, '')), /ct-helper\.md: tools/));
    test('an empty list is none', () => {
        only(agent(HEAD.replace(/tools.*/, 'tools: ')), /ct-helper\.md: frontmatter/);
        only(agent(HEAD.replace(/tools.*/, 'tools: ,')), /ct-helper\.md: tools/);
    });
    test('a second list does not slip through', () => only(agent(`${HEAD}\ntools: Bash`), /frontmatter/));
    for (const line of ['permissionMode: bypassPermissions', 'hooks: {}', 'mcpServers: x', 'model: opus']) {
        test(`no "${line}"`, () => only(agent(`${HEAD}\n${line}`), /ct-helper\.md: frontmatter/));
    }
    test('no command in it', () => {
        const files = agent(HEAD);
        files['agents/ct-helper.md'] += 'Now: !`date`\n';
        only(files, /ct-helper\.md:8: .*command/);
    });
    test('a skill may not have tools', () => only(skill(SKILL.replace('---\n\n', 'tools: Read\n---\n\n')), /SKILL\.md: frontmatter/));
});

describe('frontmatter', () => {
    // Claude Code ends it at the first "---", even inside a value, and all that follows would be text.
    for (const text of ['Use when testing ---', 'Use when --- testing.', 'Use when testing----']) {
        test(`no "---" within: ${text}`, () => {
            only(skill(SKILL.replace('Use when testing.', text)), /SKILL\.md: frontmatter .*---/);
            only({ 'agents/ct-helper.md': `---\nname: ct-helper\ndescription: ${text}\ntools: Read\n---\n\nx\n` }, /ct-helper\.md: frontmatter .*---/);
        });
    }
    // Not valid YAML, or cut off: Claude Code then drops fields, and an agent without `tools` gets every tool.
    for (const text of ['Use when testing:', 'Use when: testing', 'Use when testing #now', 'Use when:\ttesting', 'Use when testing:\t', 'Use when testing\t#now']) {
        test(`no value that YAML reads differently: ${text}`, () => {
            only(skill(SKILL.replace('Use when testing.', text)), /SKILL\.md: frontmatter .*YAML/);
            only({ 'agents/ct-helper.md': `---\nname: ct-helper\ndescription: ${text}\ntools: Read\n---\n\nx\n` }, /ct-helper\.md: frontmatter .*YAML/);
        });
    }
    test('a colon or number sign within a word is fine', () => fine(skill(SKILL.replace('testing.', 'testing a:b or a#b.'))));
    test('two dashes are fine', () => fine(skill(SKILL.replace('testing.', 'testing -- a lot.'))));
    test('the name is the one of the folder', () => only(skill(SKILL.replace('name: ct-demo', 'name: other')), /name/));
    test('the description starts with its trigger', () => only(skill(SKILL.replace('Use when', 'Explains')), /Use when/));
    test('the description has 1024 characters at most', () => {
        fine(skill(SKILL.replace('testing.', 'x'.repeat(1015))));
        only(skill(SKILL.replace('testing.', 'x'.repeat(1016))), /1024/);
    });
    test('no field may be there twice', () => only(skill(SKILL.replace('---\n\n', 'name: ct-demo\n---\n\n')), /frontmatter/));
    test('it has to be there', () => only(skill('See [facts](references/facts.md).\n'), /no frontmatter/));
    test('it has to end', () => only(skill(SKILL.replace('---\n\n', '\n')), /no frontmatter/));
});

test('SKILL.md has 20000 bytes at most', () => {
    const fill = (size) => SKILL + 'x'.repeat(size - Buffer.byteLength(SKILL));
    fine(skill(fill(20000)));
    only(skill(fill(20001)), /20000/);
    only(skill(`${fill(19999)}ü`), /20000/);
});

describe('line breaks and characters nobody sees', () => {
    // YAML starts a new line at some of them, so a hidden key could follow.
    for (const code of [0x01, 0x08, 0x0b, 0x0c, 0x0d, 0x0e, 0x1f, 0x7f, 0x85, 0x2028, 0x2029,
        0xad, 0x200b, 0x202e, 0x2066, 0xfeff, 0xe0041, 0xe000, 0xfe00, 0xfe0f, 0xe0100, 0xe01ef, 0x115f, 0x1160, 0x3164, 0x34f, 0x180b, 0x2065, 0xffa0, 0x2800, 0xe0080]) {
        const sign = String.fromCodePoint(code);
        test(`no U+${code.toString(16).padStart(4, '0')}`, () => {
            only(skill(SKILL.replace('testing.', `testing.${sign}more`)), /SKILL\.md:3: invisible character/);
            only({ 'docs/x.md': `a${sign}b\n` }, /docs\/x\.md:1: invisible character/);
            only({ 'scripts/x.mjs': `a${sign}b\n` }, /scripts\/x\.mjs:1: invisible character/);
        });
    }
    test('tabs and Windows line ends are fine', () => fine({ 'docs/x.md': 'a\tb\r\nc\r\n' }));
});

describe('links', () => {
    test('a dead one is found in a skill', () => only(skill(`${SKILL}[x](references/gone.md)\n`), /SKILL\.md:9: dead link/));
    test('a dead one is found in any other Markdown file', () => only({ 'README.md': '[x](gone.md)\n' }, /README\.md:1: dead link/));
    test('anchors and web addresses are fine', () => {
        fine(skill(`${SKILL}[a](references/facts.md#one) [b](#demo) [c](https://forum.church.tools/topic/1) [d](mailto:a@example.com)\n`));
    });
    test('names with spaces work', () => fine({ ...skill(`${SKILL}[a](references/my%20facts.md)\n`), 'skills/ct-demo/references/my facts.md': FACTS }));
    test('a broken escape is a dead link, not a crash', () => only(doc('[x](50%zz.md)'), /dead link/));
    test('links in code blocks do not count', () => {
        fine(doc('```\n[x](gone.md)\n```'));
        fine(doc('1. Do\n\n   ```\n   [x](gone.md)\n   ```'));
    });
    test('after a code block they count again', () => {
        only(doc('```\n[x](gone.md)\n```\n[x](gone.md)'), /a\.md:4: dead link/);
        only(doc('````\n```\n[x](gone.md)\n````\n[x](gone.md)'), /a\.md:5: dead link/);
        only(doc('~~~\n```\n~~~\n[x](gone.md)'), /a\.md:4: dead link/);
    });
    test('a fence with a language ends no block', () => fine(doc('```\n```js\n[x](gone.md)\n```')));
    test('a title and angle brackets work', () => {
        fine({ ...doc('[x](b.md "Title") [y](<b.md>)'), 'docs/b.md': 'x\n' });
        fine({ ...doc("[x](b.md 'Title')"), 'docs/b.md': 'x\n' });
        only(doc('[x](gone.md "Title")'), /dead link/);
        only(doc('[x](<gone.md>)'), /dead link/);
    });
    test('the target of a reference link counts', () => {
        fine({ ...doc('[x][y]\n\n[y]: b.md'), 'docs/b.md': 'x\n' });
        only(doc('[x][y]\n\n[y]: gone.md'), /a\.md:3: dead link/);
        only(doc('[x][y]\n\n  [y]: gone.md'), /a\.md:3: dead link/);
        fine({ ...doc('[x][y]\n\n[y]: b.md "Title"'), 'docs/b.md': 'x\n' });
    });
    test('a reference file needs one from its skill', () => only({ 'skills/ct-demo/references/lost.md': FACTS }, /lost\.md: not linked/));
});

test('a code block has to end, or the rest would go unchecked', () => {
    only(doc('a\n```\nb'), /a\.md:2: .*code block/);
    only(doc('a\n````\nb\n```'), /a\.md:2: .*code block/);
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
    test('other bullet signs would slip through, so they are refused', () => {
        for (const text of ['* Fact.', '+ Fact.', ' - Fact.', '-\tFact.', '> - Fact.', '>- Fact.', '> * Fact.', '> > - Fact.', ' * Fact.', 'A text.\n  * Fact.', 'A text.\n  -\tFact.', 'A text.\n  - Fact.']) only(facts(`\n${text}`), /facts\.md:[78]: .*"- "/);
    });
    test('numbered lists are advice and need none', () => fine(facts('1. Do this.')));
    test('details of a numbered step are advice too', () => fine(facts('1. Do this.\n   - like so')));
    test('tables are left to people', () => fine(facts('| A | B |\n|---|---|\n| fact | x |')));
    test('code is not a fact', () => fine(facts('```yaml\n- item\n```')));
    test('after a code block facts count again', () => only(facts('```yaml\n- item\n```\n- No mark.'), /facts\.md:9: fact without/));
    test('the line that says so starts with it', () => {
        only({ [FACTS_FILE]: '# Facts\n\nSee Marks: here.\n' }, /"Marks:"/);
        only({ [FACTS_FILE]: '# Facts\n\nMarks: x.\nNote: No platform facts: x.\n\n- One.\n' }, /fact without/);
    });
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
    for (const file of ['docs/a.md', 'evals/x/case.yaml', 'scripts/x.mjs', 'docs/data.json', 'tests/other.mjs', 'docs/results/a.txt']) {
        test(`are found in ${file}`, () => secret({ [file]: 'https://my-church.church.tools/api\n' }, `${file}:1`, 'my-church'));
    }
    test('are found in capitals', () => secret(doc('MY-CHURCH.CHURCH.TOOLS'), 'docs/a.md:1', 'my-church'));
    test('are found behind a public one', () => secret(doc('https://forum.church.tools https://my-church.church.tools'), 'docs/a.md:1', 'my-church'));
    test('are found in the name of a file', () => secret({ 'docs/my-church.church.tools.md': 'x\n' }, 'the name of a file', 'my-church'));
    test('public ones and placeholders are fine', () => {
        fine(doc('EXAMPLE.CHURCH.TOOLS example.church.tools forum.church.tools blog.church.tools www.church.tools api.church.tools <instance>.church.tools *.church.tools'));
    });
});

describe('e-mail addresses', () => {
    test('are found', () => secret(doc('jane.doe@some-church.de'), 'docs/a.md:1', 'jane.doe'));
    test('are found in the name of a file', () => secret({ 'docs/jane.doe@some-church.de.md': '[x](gone.md)\n' }, 'the name of a file', 'jane.doe'));
    test('are found in capitals', () => secret(doc('JANE.DOE@SOME-CHURCH.DE'), 'docs/a.md:1', 'jane.doe'));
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
        'a basic login': 'Authorization: Basic abcDEF123456',
        'a password with other signs': 'CT_PASSWORD=!a%abcDEF123456',
        'a passwd': 'passwd: abcDEF123456',
        'a pwd': 'pwd=abcDEF123456',
        'a JSON web token': 'eyJhbGciOi.eyJzdWIiOi.abcDEF123456',
    };
    for (const start of ['ghp_', 'gho_', 'ghu_', 'ghs_', 'ghr_', 'github_pat_', 'sk-', 'sk_', 'sk-ant-api03-', 'xoxa-', 'xoxb-', 'xoxp-']) {
        cases[`a key with ${start}`] = `${start}abcDEF123456abcDEF123456`;
    }
    for (const [name, text] of Object.entries(cases)) {
        test(`${name} is found`, () => secret(doc(text), 'docs/a.md:1', text.match(/abcDEF123456|xY3xY3|c3d4a1b2/)[0]));
    }
    test('one in a dead link is not repeated', () => {
        const problems = check(doc('[x](page.md?login_token=abcDEF123456)'));
        assert.equal(problems.length, 2);
        assert.ok(!problems.join().includes('abcDEF123456'));
    });
    test('a login token without digits is found', () => {
        const text = 'xY'.repeat(10);
        secret(doc(`?login_token=${text}`), 'docs/a.md:1', text);
        fine(doc(`?login_token=${text.slice(1)}`));
    });
    test('a private key is found', () => {
        for (const type of ['', 'RSA ', 'OPENSSH ']) secret(doc(`-----BEGIN ${type}PRIVATE ${'KEY'}-----`), 'docs/a.md:1', '-----BEGIN');
    });
    test('one in the name of a file is found', () => secret({ 'docs/ghp_abcDEF123456abcDEF123456.md': 'x\n' }, 'the name of a file', 'abcDEF'));
    for (const [name, length, text] of [
        ['a hex number', 40, (n) => 'a1b2'.repeat(20).slice(0, n)],
        ['a key', 16, (n) => `ghp_${'xY3'.repeat(20).slice(0, n)}`],
        ['a header', 10, (n) => `Bearer ${'xY3'.repeat(20).slice(0, n)}`],
        ['a password', 8, (n) => `password: ${'xY3'.repeat(20).slice(0, n)}`],
        ['a cookie', 8, (n) => `Cookie: a=${'xY3'.repeat(20).slice(0, n)}`],
    ]) {
        test(`${name} counts from ${length} characters on`, () => {
            only(doc(text(length)), /secret/);
            fine(doc(text(length - 1)));
        });
    }
    test('hex numbers count in capitals and after an @ too', () => {
        only(doc('A1B2'.repeat(10)), /secret/);
        only(doc(`user@${'a1b2'.repeat(10)}`), /secret/);
    });
    test('a header token may hold other signs', () => only(doc(`Bearer ${'ab+/=-1234'}`), /secret/));
    test('capitals make no difference', () => {
        only(doc('LOGIN_TOKEN=abcDEF123456'), /secret/);
        only(doc('LOGIN_TOKEN='.concat('xY'.repeat(10))), /secret/);
        only(doc('cookie: a=abcDEF123456'), /secret/);
    });
    test('a word behind a header name is none', () => fine(doc('Login administrators, Bearer authentication')));
    test('passwords with $ or without digits are not found, a person has to look', () => fine(doc('CT_PASSWORD=ab$cdef1234 password=onlyletters')));
    test('the commit an action is pinned to is none', () => fine(doc(`uses: actions/checkout@${'a1b2'.repeat(10)}`)));
    test('59 random characters are not enough', () => fine(doc(mixed.slice(1))));
    test('long words without digits are fine', () => {
        for (const text of ['xY', 'x1', 'Y1z'.toUpperCase()]) fine(doc(text.repeat(40)));
    });
    test('placeholders and code are fine', () => {
        fine(doc('Authorization: Login <token> `Login ${env.CT_LOGIN_TOKEN}` ?login_token=<token>&user_id=<id> login_token=... password: string VITE_PASSWORD`'));
    });
});

test('a file that cannot be read as text is reported, pictures are not', () => {
    only({ 'docs/a.md': Buffer.from('my-church.church.tools', 'utf16le') }, /docs\/a\.md: not UTF-8/);
    for (const type of ['png', 'jpg', 'jpeg', 'gif', 'webp', 'ico', 'PNG']) fine({ [`assets/icon.${type}`]: Buffer.from([0x89, 0x50, 0, 0]) });
});

test('folders that git ignores are not read', () => {
    const bad = 'https://my-church.church.tools\n';
    fine({ 'evals/results/r.json': bad, '.worktrees/1/a.md': bad, 'node_modules/x/a.md': bad, '.git/x': bad, '.superpowers/x': bad });
    only({ 'docs/node_modules/x/a.md': bad }, /address/);
});

test('of the examples in this file only the known ones are fine, and only here', () => {
    const known = 'https://my-church.church.tools jane.doe@some-church.de Bearer abcDEF123456';
    fine({ 'tests/check.test.mjs': known });
    only({ 'tests/check.test.mjs': `${known}\nhttps://other-church.${'church'}.tools` }, /check\.test\.mjs:2: address/);
    assert.equal(check({ 'docs/tests/check.test.mjs': known }).length, 3);
});

test('files that are not Markdown need no link and no marks', () => fine({ 'skills/ct-demo/references/data.json': '{}' }));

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

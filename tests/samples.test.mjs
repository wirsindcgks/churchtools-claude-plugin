// Tries the sample code of the skills: people copy it to protect their data.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join } from 'node:path';
import { describe, test } from 'node:test';

/** The first TypeScript block of a skill's file, as a module. */
function sample(file) {
    const [, code] = /```ts\r?\n([\s\S]*?)```/.exec(readFileSync(join(import.meta.dirname, '../skills', file), 'utf8'));
    return import(`data:text/javascript,${encodeURIComponent(stripTypeScriptTypes(code))}`);
}
const { save } = await sample('ct-store/references/reading-and-writing.md');
const { may, mayFor } = await sample('ct-permissions/SKILL.md');

describe('save', () => {
    const entry = (more) => JSON.stringify({ key: 'a', schema: 1, revision: 1, data: 'old', ...more });
    /** A category with these values that remembers what was written. */
    function category(...values) {
        const rows = values.map((value, at) => ({ id: at + 1, value }));
        const written = [];
        return {
            written,
            list: async () => rows,
            create: async (value) => { written.push(['create', JSON.parse(value)]); },
            update: async (id, value) => { written.push([id, JSON.parse(value)]); },
        };
    }
    async function refused(values, data, basedOn, message) {
        const target = category(...values);
        await assert.rejects(save(target, 'a', data, basedOn), message);
        assert.deepEqual(target.written, []);
    }

    test('creates the first entry', async () => {
        const target = category(entry({ key: 'ab' }));
        assert.equal(await save(target, 'a', 'new', 0), 1);
        assert.deepEqual(target.written, [['create', { key: 'a', schema: 1, revision: 1, data: 'new' }]]);
    });
    test('changes the entry with this key', async () => {
        const target = category(entry({ key: 'ab' }), entry());
        assert.equal(await save(target, 'a', 'new', 1), 2);
        assert.deepEqual(target.written, [[2, { key: 'a', schema: 1, revision: 2, data: 'new' }]]);
    });
    test('refuses when somebody saved since', () => refused([entry({ revision: 2 })], 'new', 1, /meantime/));
    test('refuses when somebody created it since', () => refused([entry()], 'new', 0, /meantime/));
    test('refuses when somebody deleted it since', () => refused([], 'new', 1, /meantime/));
    test('refuses a doubled key', () => refused([entry(), entry()], 'new', 1, /2 times/));
    test('refuses a newer format', () => refused([entry({ schema: 2 })], 'new', 1, /newer/));
    for (const value of ['{', 'null', '[]', '{"key":"a"}', '{"schema":1,"revision":1}', entry({ revision: '1' }), entry({ schema: null })]) {
        test(`refuses beside a value it cannot read: ${value}`, () => refused([value], 'new', 0, /cannot be read/));
    }
    test('an unreadable value does not block an entry that is there', async () => {
        assert.equal(await save(category('{', entry()), 'a', 'new', 1), 2);
    });
    test('a write that ChurchTools refuses is an error', async () => {
        const fail = async () => { throw new Error('403'); };
        await assert.rejects(save({ ...category(), create: fail }, 'a', 'new', 0), /403/);
        await assert.rejects(save({ ...category(entry()), update: fail }, 'a', 'new', 1), /403/);
    });
    test('takes 10000 characters and no more', async () => {
        const frame = entry({ data: '' }).length;
        await save(category(), 'a', '🎵'.repeat(10_000 - frame), 0);
        await refused([], 'x'.repeat(10_001 - frame), 0, /Too long/);
    });
});

describe('may and mayFor', () => {
    const rights = { churchcal: { view: true, edit: false, 'view category': [1, '2'], 'edit category': [] } };
    test('a plain right', () => {
        assert.equal(may(rights, 'churchcal', 'view'), true);
        assert.equal(may(rights, 'churchcal', 'edit'), false);
    });
    test('a right for some IDs', () => {
        assert.equal(may(rights, 'churchcal', 'view category'), true);
        assert.equal(may(rights, 'churchcal', 'edit category'), false);
        assert.deepEqual([1, 2, 3].map((id) => mayFor(rights, 'churchcal', 'view category', id)), [true, true, false]);
    });
    test('an ID that is missing or no number is refused', () => {
        for (const id of [undefined, null, '', NaN]) assert.equal(mayFor(rights, 'churchcal', 'view category', id), false);
    });
    test('a plain right says nothing about an ID', () => assert.equal(mayFor(rights, 'churchcal', 'view', 1), false));
    test('an unknown module or right is no right', () => {
        assert.equal(may(rights, 'other', 'view'), false);
        assert.equal(may(rights, 'churchcal', 'other'), false);
        assert.equal(mayFor(rights, 'other', 'view category', 1), false);
        assert.equal(mayFor(rights, 'churchcal', 'other', 1), false);
    });
});

import { BancoCentralChileError, FailedJSONResponseError, InvalidAPIKeyError, InvalidDateError } from './index.ts';
import { InvalidJSONError, NonJSONResponseError, RequestAbortedError, RequestFailedError } from './index.ts';
import { describe, it } from 'node:test';
import { truncate } from './truncate.ts';
import { inspect } from 'node:util';

describe('Errors', () => {
    const errors: [ string, Error ][] = [
        [ 'BancoCentralChileError',     new BancoCentralChileError('foo') ],
        [ 'RequestFailedError',         new RequestFailedError() ],
        [ 'RequestAbortedError',        new RequestAbortedError() ],
        [ 'NonJSONResponseError',       new NonJSONResponseError(500, '<html>') ],
        [ 'InvalidJSONError',           new InvalidJSONError(200, {}) ],
        [ 'FailedJSONResponseError',    new FailedJSONResponseError(-1, 'foo', 200) ],
        [ 'InvalidDateError',           new InvalidDateError('foo', 'foo') ],
        [ 'InvalidAPIKeyError',         new InvalidAPIKeyError(undefined) ],
    ];

    for (const [ name, err ] of errors) {
        describe(name, () => {
            it('Extends BancoCentralChileError and Error', (t: it.TestContext) => {
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.ok(err instanceof Error);
            });

            it('Has its class name as "name"', (t: it.TestContext) => {
                t.assert.strictEqual(err.name, name);
                t.assert.ok(String(err).startsWith(`${name}: `), String(err));
                t.assert.ok(String(err.stack).startsWith(`${name}: `), String(err.stack));
            });
        });
    }

    // Own enumerable properties, so "console.log", "JSON.stringify" and
    // structured loggers show them.
    const properties: [ string, Error, Record<string, unknown> ][] = [
        [ 'NonJSONResponseError',       new NonJSONResponseError(500, '<html>'),        { status: 500, body: '<html>' } ],
        [ 'InvalidJSONError',           new InvalidJSONError(200, { foo: 1 }),          { status: 200, received: { foo: 1 } } ],
        [ 'FailedJSONResponseError',    new FailedJSONResponseError(-50, 'foo', 200),   { code: -50, status: 200 } ],
        [ 'InvalidDateError',           new InvalidDateError('31-02-2026', 'foo'),      { value: '31-02-2026' } ],
    ];

    for (const [ name, err, expected ] of properties) {
        it(`${name}: shows its properties when logged`, (t: it.TestContext) => {
            const json = JSON.parse(JSON.stringify(err));
            const inspected = inspect(err);
            for (const [ key, value ] of Object.entries(expected)) {
                t.assert.ok(Object.keys(err).includes(key), key);
                t.assert.deepStrictEqual((err as any)[key], value);
                t.assert.deepStrictEqual(json[key], value);
                t.assert.ok(inspected.includes(`${key}: ${inspect(value)}`), inspected);
            }
        });
    }

    it('Keeps the "cause"', (t: it.TestContext) => {
        const cause = new Error('cause');
        t.assert.strictEqual(new BancoCentralChileError('foo', { cause }).cause,           cause);
        t.assert.strictEqual(new RequestFailedError({ cause }).cause,                      cause);
        t.assert.strictEqual(new RequestAbortedError({ cause }).cause,                     cause);
        t.assert.strictEqual(new NonJSONResponseError(500, '', { cause }).cause,           cause);
        t.assert.strictEqual(new InvalidJSONError(200, {}, undefined, { cause }).cause,    cause);
        t.assert.strictEqual(new FailedJSONResponseError(-1, 'foo', 200, { cause }).cause, cause);
        t.assert.strictEqual(new InvalidDateError('foo', 'foo', { cause }).cause,          cause);
    });

    it('Shows an unknown status in NonJSONResponseError', (t: it.TestContext) => {
        const err = new NonJSONResponseError(null, 'foo');
        t.assert.strictEqual(err.message, 'Expected a JSON response (HTTP unknown), received "foo"');
    });

    it('Shows "undefined" in InvalidJSONError when nothing was received', (t: it.TestContext) => {
        const err = new InvalidJSONError(null, undefined);
        t.assert.strictEqual(err.message, 'Expected {"Codigo": number; "Descripcion": string}, received undefined');
    });

    describe('truncate', () => {
        it('Keeps short texts', (t: it.TestContext) => {
            t.assert.strictEqual(truncate('foo'), 'foo');
            t.assert.strictEqual(truncate('x'.repeat(200)), 'x'.repeat(200));
        });

        it('Cuts long texts and adds an ellipsis', (t: it.TestContext) => {
            t.assert.strictEqual(truncate('x'.repeat(201)), 'x'.repeat(200) + '…');
            t.assert.strictEqual(truncate('abcdef', 3), 'abc…');
        });
    });
});

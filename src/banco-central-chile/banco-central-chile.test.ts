import { InvalidAPIKeyError, InvalidDateError, InvalidJSONError } from '../errors/index.ts';
import { BancoCentralChile } from './banco-central-chile.ts';
import { describe, it } from 'node:test';

/**
 * Builds an "apiFetchConstructor" whose "fetch" resolves with "json" and
 * "status", and counts how many times it was called.
 */
function fakeAPIFetch(json: unknown, status: number | null = 200) {
    const calls = { count: 0 };
    const apiFetchConstructor = class {
        fetch = () => {
            calls.count++;
            return Promise.resolve({ status, json: json as any });
        };
    };

    return { calls, apiFetchConstructor };
}

describe('BancoCentralChile', async () => {
    it('BancoCentralChile.searchSeries', async (t: it.TestContext) => {
        const bcc = new BancoCentralChile('caca', undefined, {
            apiFetchConstructor: class {
                fetch = () => Promise.resolve({ status: 200, json: {
                    Codigo: 0,
                    Descripcion: 'Success',
                    SeriesInfos: [
                        {
                            seriesId:           'foo',
                            frequencyCode:      'DAILY',
                            spanishTitle:       'foo',
                            englishTitle:       'foo',
                            firstObservation:   '15-12-2026',
                            lastObservation:    '15-12-2026',
                            createdAt:          '15-12-2026',
                            updatedAt:          '15-12-2026',
                            // Not in "SeriesInfo": left out of the result.
                            unknownField:       'foo',
                        },
                        {
                            seriesId:           'bar',
                            frequencyCode:      'MONTHLY',
                            spanishTitle:       'bar',
                            englishTitle:       'bar',
                            firstObservation:   'ND',
                            lastObservation:    'ND',
                            createdAt:          '30-01-2026',
                            updatedAt:          '30-01-2026',
                        }
                    ]
                } })
            }
        });

        const resp = await bcc.searchSeries('DAILY');
        t.assert.deepStrictEqual(resp, [
            {
                seriesId:           'foo',
                frequencyCode:      'DAILY',
                spanishTitle:       'foo',
                englishTitle:       'foo',
                firstObservation:   new Date(2026, 11, 15),
                lastObservation:    new Date(2026, 11, 15),
                createdAt:          new Date(2026, 11, 15),
                updatedAt:          new Date(2026, 11, 15),
            },
            {
                seriesId:           'bar',
                frequencyCode:      'MONTHLY',
                spanishTitle:       'bar',
                englishTitle:       'bar',
                firstObservation:   null,
                lastObservation:    null,
                createdAt:          new Date(2026, 0, 30),
                updatedAt:          new Date(2026, 0, 30),
            }
        ]);
    });

    it('BancoCentralChile.getSeries', async (t: it.TestContext) => {
        const bcc = new BancoCentralChile('caca', undefined, {
            apiFetchConstructor: class {
                fetch = () => Promise.resolve({ status: 200, json: {
                    Codigo: 0,
                    Descripcion: 'Success',
                    Series: {
                        descripEsp: `LA GLOIRE DES PERES DE L'HOMME, DES FAUSSAIRES QUI INJECTENT LE SANG DES SAINTS`,
                        descripIng: `The glory of the fathers of man; forgers who inject the blood of saints`,
                        seriesId: 'JODER-CHAVAL',
                        Obs: [
                            {
                                indexDateString: '01-01-2026',
                                statusCode: 'OK',
                                value: '666.66'
                            },
                            {
                                indexDateString: '02-01-2026',
                                statusCode: 'ND',
                                value: 'NaN'
                            }
                        ]
                    }
                } })
            }
        });

        const res = await bcc.getSeries('JODER-CHAVAL', {
            from: new Date(),
            to: new Date()
        });

        t.assert.deepStrictEqual(res, {
            seriesId: 'JODER-CHAVAL',
            spanishTitle: "LA GLOIRE DES PERES DE L'HOMME, DES FAUSSAIRES QUI INJECTENT LE SANG DES SAINTS",
            englishTitle: 'The glory of the fathers of man; forgers who inject the blood of saints',
            observations: [
                {
                    status: 'OK',
                    value: '666.66',
                    date: new Date(2026, 0, 1)
                },
                {
                    status: 'ND',
                    value: 'NaN',
                    date: new Date(2026, 0, 2)
                 }
            ]
        });
    });

    it('Pass the signal to APIFetch', async (t: it.TestContext) => {
        const signals: (AbortSignal | undefined)[] = [];
        const bcc = new BancoCentralChile('caca', undefined, {
            apiFetchConstructor: class {
                fetch = (opts: Record<string, any>, init?: { signal?: AbortSignal; }) => {
                    signals.push(init?.signal);
                    return Promise.resolve({ status: 200, json: {
                        Codigo: 0,
                        Descripcion: 'Success',
                        SeriesInfos: [],
                        Series: { seriesId: 'foo', descripEsp: 'foo', descripIng: 'foo', Obs: [] }
                    } as any });
                };
            }
        });

        const { signal } = new AbortController();
        await bcc.getSeries('foo', { signal });
        await bcc.searchSeries('DAILY', { signal });
        await bcc.getSeries('foo');
        await bcc.searchSeries('DAILY');
        t.assert.deepStrictEqual(signals, [ signal, signal, undefined, undefined ]);
    });

    it('Pass the base URL to the APIFetch constructor', async (t: it.TestContext) => {
        const args: unknown[][] = [];
        new BancoCentralChile('caca', 'https://proxy.example.com/bcch', {
            apiFetchConstructor: class {
                constructor(...ctorArgs: unknown[]) {
                    args.push(ctorArgs);
                }

                fetch = () => Promise.reject(new Error('Not called'));
            }
        });

        t.assert.deepStrictEqual(args, [
            [ 'caca', 'https://proxy.example.com/bcch' ]
        ]);
    });

    describe('InvalidAPIKeyError', () => {
        const keys: [ string, unknown, string ][] = [
            [ 'undefined',          undefined,      'undefined' ],
            [ 'null',               null,           'null' ],
            [ 'a number',           666,            'number' ],
            [ 'an empty string',    '',             'an empty string' ],
            [ 'only whitespace',    ' \n\t',        'an empty string' ],
        ];

        for (const [ title, apiKey, received ] of keys) {
            it(`Thrown with ${title}, without creating APIFetch`, (t: it.TestContext) => {
                const { calls, apiFetchConstructor } = fakeAPIFetch({});
                let created = 0;
                const counted = class extends apiFetchConstructor {
                    constructor() {
                        super();
                        created++;
                    }
                };

                t.assert.throws(
                    () => new BancoCentralChile(apiKey as any, undefined, { apiFetchConstructor: counted }),
                    (err: unknown) => {
                        t.assert.ok(err instanceof InvalidAPIKeyError);
                        t.assert.strictEqual(
                            err.message,
                            `Invalid API key: expected a non-empty string, received ${received}.`
                        );
                        return true;
                    }
                );

                t.assert.strictEqual(created, 0);
                t.assert.strictEqual(calls.count, 0);
            });
        }

        it('Passes a key with spaces around it as it is', (t: it.TestContext) => {
            const keys: unknown[] = [];
            new BancoCentralChile(' caca\n', undefined, {
                apiFetchConstructor: class {
                    constructor(apiKey: unknown) {
                        keys.push(apiKey);
                    }

                    fetch = () => Promise.reject(new Error('Not called'));
                }
            });

            t.assert.deepStrictEqual(keys, [ ' caca\n' ]);
        });
    });

    describe('InvalidJSONError', () => {
        const searchSeriesBodies: [ string, unknown ][] = [
            [ 'without "SeriesInfos"',          { Codigo: 0, Descripcion: 'Success' } ],
            [ 'with "SeriesInfos" null',        { Codigo: 0, Descripcion: 'Success', SeriesInfos: null } ],
            [ 'with "SeriesInfos" not array',   { Codigo: 0, Descripcion: 'Success', SeriesInfos: {} } ],
        ];

        for (const [ title, body ] of searchSeriesBodies) {
            it(`searchSeries: thrown ${title}`, async (t: it.TestContext) => {
                const { apiFetchConstructor } = fakeAPIFetch(body, 203);
                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });

                await t.assert.rejects(bcc.searchSeries('DAILY'), (err: unknown) => {
                    t.assert.ok(err instanceof InvalidJSONError);
                    t.assert.strictEqual(err.status, 203);
                    t.assert.deepStrictEqual(err.received, body);
                    t.assert.match(err.message, /^Expected \{"SeriesInfos": object\[\]\}, received /);
                    return true;
                });
            });
        }

        const getSeriesBodies: [ string, unknown ][] = [
            [ 'without "Series"',           { Codigo: 0, Descripcion: 'Success' } ],
            [ 'with "Series" null',         { Codigo: 0, Descripcion: 'Success', Series: null } ],
            [ 'without "Series.Obs"',       { Codigo: 0, Descripcion: 'Success', Series: {} } ],
            [ 'with "Series.Obs" null',     { Codigo: 0, Descripcion: 'Success', Series: { Obs: null } } ],
        ];

        for (const [ title, body ] of getSeriesBodies) {
            it(`getSeries: thrown ${title}`, async (t: it.TestContext) => {
                const { apiFetchConstructor } = fakeAPIFetch(body, 203);
                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });

                await t.assert.rejects(bcc.getSeries('foo'), (err: unknown) => {
                    t.assert.ok(err instanceof InvalidJSONError);
                    t.assert.strictEqual(err.status, 203);
                    t.assert.deepStrictEqual(err.received, body);
                    t.assert.match(err.message, /^Expected \{"Series": \{"Obs": object\[\]\}\}, received /);
                    return true;
                });
            });
        }
        const seriesInfo = {
            seriesId:           'foo',
            frequencyCode:      'DAILY',
            spanishTitle:       'foo',
            englishTitle:       'foo',
            firstObservation:   'ND',
            lastObservation:    'ND',
            createdAt:          '01-01-2026',
            updatedAt:          '01-01-2026',
        };

        const { lastObservation, ...withoutLastObservation } = seriesInfo;
        const badSeriesInfos: [ string, unknown ][] = [
            [ 'null',                           null ],
            [ 'a string',                       'foo' ],
            [ 'without "lastObservation"',      withoutLastObservation ],
            [ 'with "createdAt" null',          { ...seriesInfo, createdAt: null } ],
            [ 'with "firstObservation" number', { ...seriesInfo, firstObservation: 20260101 } ],
        ];

        for (const [ title, item ] of badSeriesInfos) {
            it(`searchSeries: thrown with a "SeriesInfos" item ${title}`, async (t: it.TestContext) => {
                const { apiFetchConstructor } = fakeAPIFetch({
                    Codigo: 0,
                    Descripcion: 'Success',
                    SeriesInfos: [ seriesInfo, item ]
                });

                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });
                await t.assert.rejects(bcc.searchSeries('DAILY'), (err: unknown) => {
                    t.assert.ok(err instanceof InvalidJSONError);
                    t.assert.strictEqual(err.status, 200);
                    t.assert.deepStrictEqual(err.received, item);
                    t.assert.strictEqual(
                        err.message,
                        'Expected SeriesInfos[1] as {"firstObservation": string; "lastObservation": string; ' +
                        `"updatedAt": string; "createdAt": string}, received ${JSON.stringify(item)}`
                    );
                    return true;
                });
            });
        }

        const observation = { indexDateString: '01-01-2026', statusCode: 'OK', value: '1' };
        const badObservations: [ string, unknown ][] = [
            [ 'null',                           null ],
            [ 'a number',                       666 ],
            [ 'without "indexDateString"',      { statusCode: 'OK', value: '1' } ],
        ];

        for (const [ title, item ] of badObservations) {
            it(`getSeries: thrown with a "Series.Obs" item ${title}`, async (t: it.TestContext) => {
                const { apiFetchConstructor } = fakeAPIFetch({
                    Codigo: 0,
                    Descripcion: 'Success',
                    Series: { seriesId: 'foo', descripEsp: 'foo', descripIng: 'foo', Obs: [ observation, item ] }
                });

                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });
                await t.assert.rejects(bcc.getSeries('foo'), (err: unknown) => {
                    t.assert.ok(err instanceof InvalidJSONError);
                    t.assert.strictEqual(err.status, 200);
                    t.assert.deepStrictEqual(err.received, item);
                    t.assert.strictEqual(
                        err.message,
                        `Expected Series.Obs[1] as {"indexDateString": string}, received ${JSON.stringify(item)}`
                    );
                    return true;
                });
            });
        }
    });

    describe('InvalidDateError', () => {
        const ranges: [ string, { from?: Date; to?: Date; } ][] = [
            [ '"from"', { from: new Date(NaN) } ],
            [ '"to"',   { to: new Date('foo') } ],
        ];

        for (const [ title, range ] of ranges) {
            it(`getSeries: thrown with an invalid ${title}, without calling the API`, async (t: it.TestContext) => {
                const { calls, apiFetchConstructor } = fakeAPIFetch({});
                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });

                await t.assert.rejects(bcc.getSeries('foo', range), InvalidDateError);
                t.assert.strictEqual(calls.count, 0);
            });
        }

        // Values that only reach the library from untyped code.
        const notDates: [ string, Record<string, unknown>, unknown, string ][] = [
            [ 'a string as "from"',   { from: '2024-01-01' },   '2024-01-01',   '"from" must be a Date, received string.' ],
            [ 'a number as "to"',     { to: 1700000000000 },    1700000000000,  '"to" must be a Date, received number.' ],
            [ 'null as "from"',       { from: null },           null,           '"from" must be a Date, received null.' ],
        ];

        for (const [ title, range, value, message ] of notDates) {
            it(`getSeries: thrown with ${title}, without calling the API`, async (t: it.TestContext) => {
                const { calls, apiFetchConstructor } = fakeAPIFetch({});
                const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });

                await t.assert.rejects(bcc.getSeries('foo', range as any), (err: unknown) => {
                    t.assert.ok(err instanceof InvalidDateError);
                    t.assert.strictEqual(err.value, value);
                    t.assert.strictEqual(err.message, `Invalid date: ${message}`);
                    return true;
                });

                t.assert.strictEqual(calls.count, 0);
            });
        }

        it('getSeries: leaves out "from" and "to" when they are undefined', async (t: it.TestContext) => {
            const options: Record<string, any>[] = [];
            const bcc = new BancoCentralChile('caca', undefined, {
                apiFetchConstructor: class {
                    fetch = (opts: Record<string, any>) => {
                        options.push(opts);
                        return Promise.resolve({ status: 200, json: {
                            Codigo: 0,
                            Descripcion: 'Success',
                            Series: { seriesId: 'foo', descripEsp: 'foo', descripIng: 'foo', Obs: [] }
                        } as any });
                    };
                }
            });

            await bcc.getSeries('foo');
            await bcc.getSeries('foo', { from: undefined, to: undefined });
            for (const opts of options) {
                t.assert.strictEqual(opts.firstdate, null);
                t.assert.strictEqual(opts.lastdate, null);
            }
        });

        it('getSeries: thrown when the API sends an unexpected date', async (t: it.TestContext) => {
            const { apiFetchConstructor } = fakeAPIFetch({
                Codigo: 0,
                Descripcion: 'Success',
                Series: {
                    descripEsp: 'foo',
                    descripIng: 'foo',
                    seriesId: 'foo',
                    Obs: [ { indexDateString: '2026-01-01', statusCode: 'OK', value: '1' } ]
                }
            });

            const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });
            await t.assert.rejects(bcc.getSeries('foo'), (err: unknown) => {
                t.assert.ok(err instanceof InvalidDateError);
                t.assert.strictEqual(err.value, '2026-01-01');
                return true;
            });
        });

        it('searchSeries: thrown when the API sends an unexpected date', async (t: it.TestContext) => {
            const { apiFetchConstructor } = fakeAPIFetch({
                Codigo: 0,
                Descripcion: 'Success',
                SeriesInfos: [
                    {
                        seriesId:           'foo',
                        frequencyCode:      'DAILY',
                        spanishTitle:       'foo',
                        englishTitle:       'foo',
                        firstObservation:   'ND',
                        lastObservation:    'ND',
                        createdAt:          '',
                        updatedAt:          '01-01-2026',
                    }
                ]
            });

            const bcc = new BancoCentralChile('caca', undefined, { apiFetchConstructor });
            await t.assert.rejects(bcc.searchSeries('DAILY'), (err: unknown) => {
                t.assert.ok(err instanceof InvalidDateError);
                t.assert.strictEqual(err.value, '');
                return true;
            });
        });
    });
});
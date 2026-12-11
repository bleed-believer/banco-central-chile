import type { SearchSeriesFrequency, SeriesObservation } from './index.ts';

import { BancoCentralChile, FailedJSONResponseError } from './index.ts';
import { describe, it } from 'node:test';
import { env } from './env.ts';

// Tests against the real API. There are three kinds of assertions:
// - Closed past ranges: exact values (exchange rates and the TPM are never revised).
// - Stable metadata: series IDs, first observation, accented text.
// - Data relative to today: only invariants (valid dates, order, ranges).
//
// The API allows at most 5 requests per second per account, so keep the
// tests in this file sequential (the default in "node:test").

const DOLAR = 'F073.TCO.PRE.Z.D';
const TPM = 'F022.TPM.TIN.D001.NO.Z.D';

const apiKey = env.get('apiKey');

function today(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function addDays(date: Date, days: number): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function isValidDate(value: unknown): value is Date {
    return value instanceof Date && !Number.isNaN(value.getTime());
}

function assertObservations(
    t: it.TestContext,
    observations: SeriesObservation[],
    from: Date,
    to: Date
): void {
    for (const [ i, o ] of observations.entries()) {
        t.assert.ok(isValidDate(o.date), `Invalid date at ${i}`);
        t.assert.ok(o.date >= from && o.date <= to, `Date out of range at ${i}: ${o.date.toISOString()}`);
        if (i > 0) {
            t.assert.ok(o.date > observations[i - 1].date, `Dates not ascending at ${i}`);
        }

        switch (o.status) {
            case 'OK': {
                t.assert.ok(Number.isFinite(Number(o.value)), `Non numeric value at ${i}: ${o.value}`);
                break;
            }

            case 'ND': {
                t.assert.strictEqual(o.value, 'NaN');
                break;
            }

            default: {
                t.assert.fail(`Unknown status at ${i}: ${o.status}`);
            }
        }
    }
}

describe('e2e BancoCentralChile', { skip: !apiKey && 'API_KEY is not defined' }, () => {
    const bcc = new BancoCentralChile(apiKey ?? '');

    describe('getSeries', () => {
        it('Returns the exact values of a closed past range', async (t: it.TestContext) => {
            const from = new Date(2024, 9, 1);
            const to = new Date(2024, 9, 7);
            const series = await bcc.getSeries(DOLAR, { from, to });

            t.assert.strictEqual(series.seriesId, DOLAR);
            t.assert.deepStrictEqual(series.observations, [
                { status: 'OK', value: '897.68', date: new Date(2024, 9, 1) },
                { status: 'OK', value: '901.13', date: new Date(2024, 9, 2) },
                { status: 'OK', value: '908.23', date: new Date(2024, 9, 3) },
                { status: 'OK', value: '919.49', date: new Date(2024, 9, 4) },
                { status: 'ND', value: 'NaN',    date: new Date(2024, 9, 5) },
                { status: 'ND', value: 'NaN',    date: new Date(2024, 9, 6) },
                { status: 'OK', value: '923.74', date: new Date(2024, 9, 7) },
            ]);
        });

        it('Decodes accented characters', async (t: it.TestContext) => {
            // The titles change over time: only check the part with accents.
            const series = await bcc.getSeries(TPM, {
                from: new Date(2021, 9, 12),
                to: new Date(2021, 9, 15),
            });

            t.assert.match(series.spanishTitle, /Tasa de política monetaria/);
            t.assert.deepStrictEqual(series.observations.map(x => x.value), [ '1.5', '1.5', '2.75', '2.75' ]);
        });

        it('Returns consistent observations for the last 30 days', async (t: it.TestContext) => {
            const to = today();
            const from = addDays(to, -30);
            const series = await bcc.getSeries(DOLAR, { from, to });

            // 30 days always include business days, even on long holidays.
            t.assert.ok(series.observations.some(x => x.status === 'OK'));
            assertObservations(t, series.observations, from, to);
        });

        it('Returns an empty list for a future range', async (t: it.TestContext) => {
            const from = addDays(today(), 365);
            const series = await bcc.getSeries(DOLAR, { from, to: addDays(from, 7) });

            t.assert.deepStrictEqual(series.observations, []);
        });

        it('Fails when the range is reversed', async (t: it.TestContext) => {
            await t.assert.rejects(
                bcc.getSeries(DOLAR, { from: new Date(2024, 9, 7), to: new Date(2024, 9, 1) }),
                (err: unknown) => err instanceof FailedJSONResponseError && err.code === -1
            );
        });

        it('Fails when the series does not exist', async (t: it.TestContext) => {
            await t.assert.rejects(
                bcc.getSeries('DOES.NOT.EXIST.Z.D'),
                (err: unknown) => err instanceof FailedJSONResponseError && err.code === -50
            );
        });
    });

    describe('searchSeries', () => {
        const frequencies: SearchSeriesFrequency[] = [ 'DAILY', 'MONTHLY', 'QUARTERLY', 'ANNUAL' ];
        for (const frequency of frequencies) {
            it(`Returns consistent series for "${frequency}"`, async (t: it.TestContext) => {
                const series = await bcc.searchSeries(frequency);
                t.assert.ok(series.length > 0);

                for (const x of series) {
                    t.assert.strictEqual(x.frequencyCode, frequency, x.seriesId);
                    t.assert.ok(isValidDate(x.createdAt), x.seriesId);
                    t.assert.ok(isValidDate(x.updatedAt), x.seriesId);
                    t.assert.ok(x.firstObservation === null || isValidDate(x.firstObservation), x.seriesId);
                    t.assert.ok(x.lastObservation === null || isValidDate(x.lastObservation), x.seriesId);
                    if (x.firstObservation && x.lastObservation) {
                        t.assert.ok(x.firstObservation <= x.lastObservation, x.seriesId);
                    }
                }
            });
        }

        it('Includes the dólar observado, up to date', async (t: it.TestContext) => {
            const series = await bcc.searchSeries('DAILY');
            const dolar = series.find(x => x.seriesId === DOLAR);

            t.assert.ok(dolar, `${DOLAR} not found`);
            t.assert.match(dolar.spanishTitle, /Dólar observado/);
            t.assert.deepStrictEqual(dolar.firstObservation, new Date(1982, 7, 9));

            // Tolerance for long holidays (Fiestas Patrias, new year).
            t.assert.ok(dolar.lastObservation, 'Without last observation');
            t.assert.ok(
                dolar.lastObservation >= addDays(today(), -10),
                `Last observation too old: ${dolar.lastObservation.toISOString()}`
            );
        });
    });
});

describe('e2e BancoCentralChile without API key', () => {
    it('Fails with an invalid token', async (t: it.TestContext) => {
        const bcc = new BancoCentralChile('invalid-token');
        await t.assert.rejects(
            bcc.searchSeries('DAILY'),
            (err: unknown) => err instanceof FailedJSONResponseError && err.code === -5
        );
    });
});

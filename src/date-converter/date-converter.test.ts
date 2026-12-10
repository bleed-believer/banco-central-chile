import { BancoCentralChileError, InvalidDateError } from '../errors/index.ts';
import { describe, it } from 'node:test';
import { DateConverter } from './date-converter.ts';

const FORMAT_ERROR = /^InvalidDateError: Invalid date format: ".*"\. Expected "DD-MM-YYYY"/;
const CALENDAR_ERROR = /^InvalidDateError: Invalid date: ".*" does not exist in the calendar\.$/;

describe('DateConverter', () => {
    const converter = new DateConverter();

    describe('toDate', () => {
        describe('Valid dates', () => {
            it('Parses a simple date', (t: it.TestContext) => {
                t.assert.deepStrictEqual(converter.toDate('22-09-2025'), new Date(2025, 8, 22));
            });

            it('Parses the date in local time at midnight', (t: it.TestContext) => {
                const v = converter.toDate('15-06-2024');

                t.assert.strictEqual(v.getFullYear(), 2024);
                t.assert.strictEqual(v.getMonth(), 5);
                t.assert.strictEqual(v.getDate(), 15);
                t.assert.strictEqual(v.getHours(), 0);
                t.assert.strictEqual(v.getMinutes(), 0);
                t.assert.strictEqual(v.getSeconds(), 0);
                t.assert.strictEqual(v.getMilliseconds(), 0);
            });

            it('Parses the first and last day of the year', (t: it.TestContext) => {
                t.assert.deepStrictEqual(converter.toDate('01-01-2025'), new Date(2025,  0,  1));
                t.assert.deepStrictEqual(converter.toDate('31-12-2025'), new Date(2025, 11, 31));
            });

            it('Parses the last day of every month', (t: it.TestContext) => {
                const lastDays = [ 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 ];
                for (const [ i, day ] of lastDays.entries()) {
                    const value = `${day}-${String(i + 1).padStart(2, '0')}-2025`;
                    t.assert.deepStrictEqual(converter.toDate(value), new Date(2025, i, day), value);
                }
            });

            it('Parses February 29th on leap years', (t: it.TestContext) => {
                t.assert.deepStrictEqual(converter.toDate('29-02-2024'), new Date(2024, 1, 29));
                t.assert.deepStrictEqual(converter.toDate('29-02-2000'), new Date(2000, 1, 29));
            });

            it('Parses consistently across consecutive calls', (t: it.TestContext) => {
                t.assert.deepStrictEqual(converter.toDate('01-01-2025'), new Date(2025, 0, 1));
                t.assert.deepStrictEqual(converter.toDate('02-02-2025'), new Date(2025, 1, 2));
                t.assert.deepStrictEqual(converter.toDate('03-03-2025'), new Date(2025, 2, 3));
            });

            it('Parses a valid date after a failed one', (t: it.TestContext) => {
                t.assert.throws(() => converter.toDate('foo'));
                t.assert.deepStrictEqual(converter.toDate('01-01-2025'), new Date(2025, 0, 1));
            });

            it('Returns a new instance on every call', (t: it.TestContext) => {
                const a = converter.toDate('01-01-2025');
                const b = converter.toDate('01-01-2025');

                t.assert.notStrictEqual(a, b);
                t.assert.deepStrictEqual(a, b);
            });
        });

        describe('Invalid format', () => {
            const values = [
                '',
                'foo',
                '2025-09-22',           // ISO format
                '22/09/2025',           // other separator
                '22.09.2025',
                '2-09-2025',            // missing day digit
                '22-9-2025',            // missing month digit
                '22-09-25',             // 2-digit year
                '22-09-02025',          // 5-digit year
                ' 22-09-2025',          // leading space
                '22-09-2025 ',          // trailing space
                '22-09-2025\n',         // trailing newline
                '22-09-2025 10:00',     // with time
                '22-09-2025T00:00:00',
                'aa-bb-cccc',
                '22-09-2025-01',
            ];

            for (const value of values) {
                it(`Throws a format error for ${JSON.stringify(value)}`, (t: it.TestContext) => {
                    t.assert.throws(() => converter.toDate(value), FORMAT_ERROR);
                });
            }

            it('Includes the received value in the message', (t: it.TestContext) => {
                t.assert.throws(
                    () => converter.toDate('2025-09-22'),
                    {
                        name: 'InvalidDateError',
                        value: '2025-09-22',
                        message: 'Invalid date format: "2025-09-22". Expected "DD-MM-YYYY" (e.g. "31-12-2025").'
                    }
                );
            });

            it('Throws an InvalidDateError, which is a BancoCentralChileError', (t: it.TestContext) => {
                t.assert.throws(
                    () => converter.toDate('foo'),
                    (err: unknown) => err instanceof InvalidDateError && err instanceof BancoCentralChileError
                );
            });
        });

        describe('Impossible dates', () => {
            const values = [
                '00-01-2025',   // day 0
                '32-01-2025',   // day 32
                '99-01-2025',
                '01-00-2025',   // month 0
                '01-13-2025',   // month 13
                '01-99-2025',
                '31-04-2025',   // April has 30 days
                '31-06-2025',   // June has 30 days
                '31-09-2025',   // September has 30 days
                '31-11-2025',   // November has 30 days
                '30-02-2024',   // February never has 30 days
                '29-02-2025',   // 2025 is not a leap year
                '29-02-1900',   // divisible by 100 but not by 400
            ];

            for (const value of values) {
                it(`Throws a calendar error for "${value}"`, (t: it.TestContext) => {
                    t.assert.throws(() => converter.toDate(value), CALENDAR_ERROR);
                });
            }

            it('Includes the received value in the message', (t: it.TestContext) => {
                t.assert.throws(
                    () => converter.toDate('30-02-2025'),
                    {
                        name: 'InvalidDateError',
                        value: '30-02-2025',
                        message: 'Invalid date: "30-02-2025" does not exist in the calendar.'
                    }
                );
            });
        });
    });

    describe('toString', () => {
        describe('Valid dates', () => {
            it('Formats a simple date', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025, 8, 22)), '2025-09-22');
            });

            it('Pads single-digit days with a leading zero', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025, 9, 1)), '2025-10-01');
                t.assert.strictEqual(converter.toString(new Date(2025, 9, 9)), '2025-10-09');
            });

            it('Pads single-digit months with a leading zero', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025, 0, 15)), '2025-01-15');
                t.assert.strictEqual(converter.toString(new Date(2025, 8, 15)), '2025-09-15');
            });

            it('Formats the first and last day of the year', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025,  0,  1)), '2025-01-01');
                t.assert.strictEqual(converter.toString(new Date(2025, 11, 31)), '2025-12-31');
            });

            it('Formats the last day of every month', (t: it.TestContext) => {
                const lastDays = [ 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 ];
                for (const [ i, day ] of lastDays.entries()) {
                    const expected = `2025-${String(i + 1).padStart(2, '0')}-${day}`;
                    t.assert.strictEqual(converter.toString(new Date(2025, i, day)), expected);
                }
            });

            it('Formats February 29th on leap years', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2024, 1, 29)), '2024-02-29');
                t.assert.strictEqual(converter.toString(new Date(2000, 1, 29)), '2000-02-29');
            });

            it('Pads years with fewer than 4 digits', (t: it.TestContext) => {
                const v = new Date(2025, 0, 1);
                v.setFullYear(999, 5, 7);

                t.assert.strictEqual(converter.toString(v), '0999-06-07');
            });

            it('Ignores the time of the day', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025, 8, 22,  0,  0,  0,   0)), '2025-09-22');
                t.assert.strictEqual(converter.toString(new Date(2025, 8, 22, 12, 30, 15, 500)), '2025-09-22');
                t.assert.strictEqual(converter.toString(new Date(2025, 8, 22, 23, 59, 59, 999)), '2025-09-22');
            });

            it('Uses the local date, not the UTC date', (t: it.TestContext) => {
                const v = new Date(2025, 8, 22, 23, 59, 59, 999);
                const expected = [
                    String(v.getFullYear()),
                    String(v.getMonth() + 1).padStart(2, '0'),
                    String(v.getDate()).padStart(2, '0'),
                ].join('-');

                t.assert.strictEqual(converter.toString(v), expected);
            });

            it('Does not mutate the input', (t: it.TestContext) => {
                const v = new Date(2025, 8, 22, 10, 20, 30, 400);
                const time = v.getTime();
                converter.toString(v);

                t.assert.strictEqual(v.getTime(), time);
            });

            it('Formats consistently across consecutive calls', (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(new Date(2025, 0, 1)), '2025-01-01');
                t.assert.strictEqual(converter.toString(new Date(2025, 1, 2)), '2025-02-02');
                t.assert.strictEqual(converter.toString(new Date(2025, 2, 3)), '2025-03-03');
            });
        });

        describe('Invalid dates', () => {
            const values = [
                new Date(NaN),
                new Date('foo'),
                new Date(''),
                new Date(2025, NaN, 1),
            ];

            for (const value of values) {
                it(`Throws an error for ${String(value)} (${JSON.stringify(value)})`, (t: it.TestContext) => {
                    t.assert.throws(
                        () => converter.toString(value),
                        (err: unknown) => err instanceof InvalidDateError && err.value === value
                    );
                });
            }

            it('Describes the error in the message', (t: it.TestContext) => {
                t.assert.throws(
                    () => converter.toString(new Date(NaN)),
                    {
                        name: 'InvalidDateError',
                        message: 'Invalid date: the Date has no time value (Invalid Date).'
                    }
                );
            });

            it('Formats a valid date after a failed one', (t: it.TestContext) => {
                t.assert.throws(() => converter.toString(new Date(NaN)));
                t.assert.strictEqual(converter.toString(new Date(2025, 0, 1)), '2025-01-01');
            });
        });
    });

    describe('Conversion between formats', () => {
        const values: [ string, string ][] = [
            [ '01-01-2025', '2025-01-01' ],
            [ '09-10-2025', '2025-10-09' ],
            [ '22-09-2025', '2025-09-22' ],
            [ '31-12-2025', '2025-12-31' ],
            [ '29-02-2024', '2024-02-29' ],
            [ '29-02-2000', '2000-02-29' ],
            [ '07-06-0999', '0999-06-07' ],
        ];

        for (const [ input, expected ] of values) {
            it(`toString(toDate(${JSON.stringify(input)})) returns ${JSON.stringify(expected)}`, (t: it.TestContext) => {
                t.assert.strictEqual(converter.toString(converter.toDate(input)), expected);
            });
        }

        it('toDate rejects the output of toString', (t: it.TestContext) => {
            const v = converter.toString(new Date(2025, 8, 22));
            t.assert.throws(() => converter.toDate(v), FORMAT_ERROR);
        });
    });
});

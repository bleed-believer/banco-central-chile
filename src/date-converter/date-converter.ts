import { InvalidDateError } from '../errors/index.ts';

export class DateConverter {
    // Without the "g" flag: a global regexp keeps "lastIndex" between calls,
    // which makes every other call to "exec" fail.
    #regexp = /^(?<date>[0-9]{2})-(?<month>[0-9]{2})-(?<year>[0-9]{4})$/;

    toDate(value: string): Date {
        const groups = this.#regexp.exec(value)?.groups;
        if (!groups) {
            throw new InvalidDateError(
                value,
                `Invalid date format: ${JSON.stringify(value)}. Expected "DD-MM-YYYY" (e.g. "31-12-2025").`
            );
        }

        const year = parseInt(groups.year);
        const month = parseInt(groups.month) - 1;
        const date = parseInt(groups.date);
        const parsed = new Date(year, month, date);

        // Reject impossible dates (e.g. 30-02-2025), which
        // Date would otherwise roll over to another day.
        if (
            parsed.getFullYear() !== year ||
            parsed.getMonth() !== month ||
            parsed.getDate() !== date
        ) {
            throw new InvalidDateError(
                value,
                `Invalid date: ${JSON.stringify(value)} does not exist in the calendar.`
            );
        }

        return parsed;
    }

    toString(v: Date): string {
        if (isNaN(v.getTime())) {
            throw new InvalidDateError(v, 'Invalid date: the Date has no time value (Invalid Date).');
        }

        const dd = v
            .getDate()
            .toString()
            .padStart(2, '0');

        const mm = (v.getMonth() + 1)
            .toString()
            .padStart(2, '0');

        const yyyy = v
            .getFullYear()
            .toString()
            .padStart(4, '0');

        return [ yyyy, mm, dd ].join('-');
    }
}
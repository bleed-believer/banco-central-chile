import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * A date can't be converted: `from` or `to` isn't a valid `Date`, or
 * the API sent a date in an unexpected format.
 */
export class InvalidDateError extends BancoCentralChileError {
    override name = 'InvalidDateError';

    readonly value: unknown;

    constructor(value: unknown, message: string, options?: ErrorOptions) {
        super(message, options);
        this.value = value;
    }
}

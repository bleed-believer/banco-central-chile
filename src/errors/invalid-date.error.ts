import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * A date can't be converted: a `Date` passed as `from` or `to` is
 * invalid, or the API sent a date in an unexpected format.
 */
export class InvalidDateError extends BancoCentralChileError {
    override name = 'InvalidDateError';

    #value: string | Date;
    get value(): string | Date {
        return this.#value;
    }

    constructor(value: string | Date, message: string, options?: ErrorOptions) {
        super(message, options);
        this.#value = value;
    }
}

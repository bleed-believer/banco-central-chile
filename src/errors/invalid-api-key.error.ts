import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * The API key passed to the constructor is not a non-empty string,
 * e.g. an environment variable that isn't set. Thrown before any
 * request, instead of letting the API answer with code -5.
 */
export class InvalidAPIKeyError extends BancoCentralChileError {
    override name = 'InvalidAPIKeyError';

    constructor(received: unknown, options?: ErrorOptions) {
        // Only the type goes in the message, never the value: it may be
        // a real key with a typo.
        const description = typeof received === 'string'
        ?   'an empty string'
        :   received === null
        ?   'null'
        :   typeof received;

        super(`Invalid API key: expected a non-empty string, received ${description}.`, options);
    }
}

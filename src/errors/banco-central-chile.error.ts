/**
 * Base class of every error thrown by the library, so all of them
 * can be caught with a single `instanceof` check.
 */
export class BancoCentralChileError extends Error {
    // Set explicitly instead of using "new.target.name", which a
    // minifier can rename.
    override name = 'BancoCentralChileError';

    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
    }
}

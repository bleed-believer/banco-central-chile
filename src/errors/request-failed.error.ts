import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * The request didn't get a response: DNS failure, refused connection,
 * reset socket, or the body couldn't be read. The original error is in
 * "cause".
 */
export class RequestFailedError extends BancoCentralChileError {
    override name = 'RequestFailedError';

    constructor(options?: ErrorOptions) {
        // The message never includes the URL: it carries the API key.
        super('The request to the API failed. See "cause" for details.', options);
    }
}

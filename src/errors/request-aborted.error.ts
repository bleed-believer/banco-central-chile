import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * The "signal" passed to the request was aborted, either by the caller or
 * by a timeout such as "AbortSignal.timeout()". The signal's "reason" is in
 * "cause".
 */
export class RequestAbortedError extends BancoCentralChileError {
    override name = 'RequestAbortedError';

    constructor(options?: ErrorOptions) {
        const timedOut = (options?.cause as Error | undefined)?.name === 'TimeoutError';
        super(
            timedOut
            ?   'The request to the API timed out. See "cause" for details.'
            :   'The request to the API was aborted. See "cause" for details.',
            options
        );
    }
}

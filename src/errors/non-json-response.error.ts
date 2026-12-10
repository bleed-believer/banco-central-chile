import { BancoCentralChileError } from './banco-central-chile.error.ts';
import { truncate } from './truncate.ts';

/**
 * The response body isn't JSON: for example an HTML error page from the
 * API's server or from a proxy.
 */
export class NonJSONResponseError extends BancoCentralChileError {
    override name = 'NonJSONResponseError';

    readonly status: number | null;
    readonly body: string;

    constructor(status: number | null, body: string, options?: ErrorOptions) {
        super(
            `Expected a JSON response (HTTP ${status ?? 'unknown'}), received ${JSON.stringify(truncate(body))}`,
            options
        );

        this.status = status;
        this.body = body;
    }
}

import { BancoCentralChileError } from './banco-central-chile.error.ts';
import { truncate } from './truncate.ts';

/**
 * The response body isn't JSON: for example an HTML error page from the
 * API's server or from a proxy.
 */
export class NonJSONResponseError extends BancoCentralChileError {
    override name = 'NonJSONResponseError';

    readonly status: number;
    readonly body: string;

    constructor(status: number, body: string, options?: ErrorOptions) {
        super(
            `Expected a JSON response (HTTP ${status}), received ${JSON.stringify(truncate(body))}`,
            options
        );

        this.status = status;
        this.body = body;
    }
}

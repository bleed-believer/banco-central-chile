import { BancoCentralChileError } from './banco-central-chile.error.ts';
import { truncate } from './truncate.ts';

/**
 * The response body isn't JSON: for example an HTML error page from the
 * API's server or from a proxy.
 */
export class NonJSONResponseError extends BancoCentralChileError {
    override name = 'NonJSONResponseError';

    #status: number | null;
    get status(): number | null {
        return this.#status;
    }

    #body: string;
    get body(): string {
        return this.#body;
    }

    constructor(status: number | null, body: string, options?: ErrorOptions) {
        super(
            `Expected a JSON response (HTTP ${status ?? 'unknown'}), received ${JSON.stringify(truncate(body))}`,
            options
        );

        this.#status = status;
        this.#body = body;
    }
}

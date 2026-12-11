import { BancoCentralChileError } from './banco-central-chile.error.ts';

/**
 * The API answered with an error: "Codigo" isn't 0, or the HTTP
 * status isn't 2xx.
 */
export class FailedJSONResponseError extends BancoCentralChileError {
    override name = 'FailedJSONResponseError';

    readonly code: number;
    readonly status: number;

    constructor(code: number, message: string, status: number, options?: ErrorOptions) {
        super(message, options);
        this.code = code;
        this.status = status;
    }
}

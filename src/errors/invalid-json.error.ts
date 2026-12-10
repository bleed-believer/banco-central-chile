import { BancoCentralChileError } from './banco-central-chile.error.ts';
import { truncate } from './truncate.ts';

const API_SHAPE = '{"Codigo": number; "Descripcion": string}';

/**
 * The response is JSON, but not the shape the API answers with.
 */
export class InvalidJSONError extends BancoCentralChileError {
    override name = 'InvalidJSONError';

    readonly status: number | null;
    readonly received: unknown;

    constructor(
        status: number | null,
        received: unknown,
        expected: string = API_SHAPE,
        options?: ErrorOptions
    ) {
        super(
            `Expected ${expected}, received ${truncate(String(JSON.stringify(received)))}`,
            options
        );

        this.status = status;
        this.received = received;
    }
}

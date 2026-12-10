import { BancoCentralChileError } from './banco-central-chile.error.ts';
import { truncate } from './truncate.ts';

const API_SHAPE = '{"Codigo": number; "Descripcion": string}';

/**
 * The response is JSON, but not the shape the API answers with.
 */
export class InvalidJSONError extends BancoCentralChileError {
    override name = 'InvalidJSONError';

    #status: number | null;
    get status(): number | null {
        return this.#status;
    }

    #received: unknown;
    get received(): unknown {
        return this.#received;
    }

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

        this.#status = status;
        this.#received = received;
    }
}

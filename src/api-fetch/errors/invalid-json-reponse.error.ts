export class InvalidJSONError extends Error {
    #status: number | null;
    get status(): number | null {
        return this.#status;
    }

    constructor(status: number | null, received: unknown) {
        super(`Expected {"codigo": number; "descripcion": string}, received ${JSON.stringify(received)}`);
        this.#status = status;
    }
}
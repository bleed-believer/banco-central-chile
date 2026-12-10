export class FailedJSONResponseError extends Error {
    #code: number;
    get code(): number {
        return this.#code;
    }

    constructor(code: number, message: string, options?: ErrorOptions) {
        super(message, options);
        this.#code = code;
    }
}
/** @internal Only for the library's tests: not part of the public API. */
export interface FetchResponse {
    ok: boolean;
    status: number | null;
    headers?: {
        get(name: string): string | null;
    };

    // The raw body is read instead of using "json()", because the API answers
    // in ISO-8859-1 and "json()" always decodes as UTF-8.
    arrayBuffer(): Promise<ArrayBuffer>;
}

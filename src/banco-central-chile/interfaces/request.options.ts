export interface RequestOptions {
    /**
     * Aborts the request, e.g. `AbortSignal.timeout(10_000)` for a timeout.
     * When it aborts, the method rejects with `RequestAbortedError`.
     */
    signal?: AbortSignal;
}

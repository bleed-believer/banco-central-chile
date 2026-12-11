import type { FetchResponse } from './fetch-response.ts';

/** @internal Only for the library's tests: not part of the public API. */
export interface APIFetchInject {
    fetch?(url: URL, init: { signal?: AbortSignal; }): Promise<FetchResponse>;
}

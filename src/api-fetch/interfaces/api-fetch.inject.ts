import type { FetchResponse } from './fetch-response.ts';

export interface APIFetchInject {
    fetch?(url: URL, init: { signal?: AbortSignal; }): Promise<FetchResponse>;
}

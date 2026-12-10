import type { FetchResponse } from './fetch-response.ts';

export interface APIFetchInject {
    fetch?(url: URL): Promise<FetchResponse>;
}

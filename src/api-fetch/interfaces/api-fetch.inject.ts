import type { FetchResponse } from './fetch-response.ts';

export interface APIFetchInject {
    fetch?(
        url: URL,
        opt?: { method: 'get' }
    ): Promise<any>;

    fetch?<T extends Record<string, any>>(
        url: URL,
        opt?: { method: 'get' }
    ): Promise<FetchResponse<T>>;
}
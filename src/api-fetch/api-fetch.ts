import type { APIFetchInject, JSONResponse } from './interfaces/index.ts';

import { InvalidJSONError, FailedJSONResponseError } from './errors/index.ts';

// The charset the API declares in its "content-type" header.
const DEFAULT_CHARSET = 'iso-8859-1';

export class APIFetch {
    #injected: Required<APIFetchInject>;
    #url: URL;

    constructor(apiKey: string, baseURL?: string | URL, inject?: APIFetchInject) {
        this.#url = new URL(baseURL ?? 'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx');
        this.#url.searchParams.set('token', apiKey);
        this.#injected = {
            // Browsers throw "Illegal invocation" when the native fetch
            // is called with any "this" other than "globalThis".
            fetch:  inject?.fetch?.bind(inject) ?? globalThis.fetch.bind(globalThis)
        };
    }

    #decode(body: ArrayBuffer, contentType: string | null | undefined): string {
        const charset = /charset=([^;]+)/i
            .exec(contentType ?? '')?.[1]
            .trim()
            .replace(/^"|"$/g, '');

        try {
            return new TextDecoder(charset ?? DEFAULT_CHARSET).decode(body);
        } catch {
            // Unknown charset label.
            return new TextDecoder(DEFAULT_CHARSET).decode(body);
        }
    }

    async fetch<T extends Record<string, any>>(options?: Record<string, any>): Promise<JSONResponse<T>> {
        const url = new URL(this.#url);
        for (const [ key, value ] of Object.entries(options ?? {})) {
            switch (true) {
                case typeof value === 'string': {
                    url.searchParams.set(key, value);
                    break;
                }

                case typeof value?.toString === 'function': {
                    url.searchParams.set(key, value.toString());
                    break;
                }
            }
        }

        const resp = await this.#injected.fetch(url);
        const text = this.#decode(await resp.arrayBuffer(), resp.headers?.get('content-type'));
        const json = JSON.parse(text);

        if (
            typeof json?.Codigo !== 'number' ||
            typeof json?.Descripcion !== 'string'
        ) {
            throw new InvalidJSONError(resp.status, json);
        }

        if (json.Codigo !== 0 || !resp.ok) {
            throw new FailedJSONResponseError(json.Codigo, json.Descripcion);
        }

        return json;
    }
}

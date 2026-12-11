import type { APIFetchInject, APIFetchResult, FetchResponse } from './interfaces/index.ts';

import { FailedJSONResponseError, InvalidJSONError } from '../errors/index.ts';
import { NonJSONResponseError, RequestAbortedError, RequestFailedError } from '../errors/index.ts';

// The charset the API declares in its "content-type" header.
const DEFAULT_CHARSET = 'iso-8859-1';

export class APIFetch {
    #injected: Required<APIFetchInject>;
    #url: URL;

    constructor(apiKey: string, baseURL?: string | URL);
    /** @internal Only for the library's tests: replaces "fetch". */
    constructor(apiKey: string, baseURL: string | URL | undefined, inject: APIFetchInject);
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

    async fetch<T extends Record<string, any>>(
        options?: Record<string, any>,
        init?: { signal?: AbortSignal; }
    ): Promise<APIFetchResult<T>> {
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

        let resp: FetchResponse;
        let body: ArrayBuffer;
        const signal = init?.signal;
        try {
            resp = await this.#injected.fetch(url, { signal });
            body = await resp.arrayBuffer();
        } catch (cause) {
            // fetch rejects with "signal.reason" when the signal aborts,
            // whether before the response arrives or while reading the body.
            if (signal?.aborted) {
                throw new RequestAbortedError({ cause: signal.reason });
            }

            throw new RequestFailedError({ cause });
        }

        const text = this.#decode(body, resp.headers?.get('content-type'));
        let json: any;
        try {
            json = JSON.parse(text);
        } catch (cause) {
            throw new NonJSONResponseError(resp.status, text, { cause });
        }

        if (
            typeof json?.Codigo !== 'number' ||
            typeof json?.Descripcion !== 'string'
        ) {
            throw new InvalidJSONError(resp.status, json);
        }

        if (json.Codigo !== 0) {
            throw new FailedJSONResponseError(json.Codigo, json.Descripcion, resp.status);
        }

        if (!resp.ok) {
            // "Descripcion" is "Success" here, which alone would be misleading.
            throw new FailedJSONResponseError(
                json.Codigo,
                `The API answered with HTTP ${resp.status ?? 'unknown'}, but reported success (${JSON.stringify(json.Descripcion)}).`,
                resp.status
            );
        }

        return { status: resp.status, json };
    }
}

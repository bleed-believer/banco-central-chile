import type { APIFetchInject, JSONResponse } from './interfaces/index.ts';
import { InvalidJSONError, FailedJSONResponseError } from './errors/index.ts';

export class APIFetch {
    #injected: Required<APIFetchInject>;
    #url: URL;

    constructor(apiKey: string, inject?: APIFetchInject) {
        this.#url = new URL('https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx');
        this.#url.searchParams.set('token', apiKey);

        this.#injected = {
            fetch:  inject?.fetch?.bind(inject) ?? globalThis.fetch
        };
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

        const resp = await this.#injected.fetch<T>(url);
        const json = await resp.json();

        if (
            typeof json.Codigo !== 'number' ||
            typeof json.Descripcion !== 'string'
        ) {
            throw new InvalidJSONError(resp.status, json);
        }

        if (json.Codigo !== 0 || !resp.ok) {
            throw new FailedJSONResponseError(json.Codigo, json.Descripcion);
        }

        return json;
    }
}
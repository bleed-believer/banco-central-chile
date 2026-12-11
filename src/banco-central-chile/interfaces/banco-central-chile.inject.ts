import type { DateConverterObject } from './date-converter.object.ts';
import type { APIFetchObject } from './api-fetch.object.ts';

/** @internal Only for the library's tests: not part of the public API. */
export interface BancoCentralChileInject {
    apiFetchConstructor?: new(apiKey: string, baseURL?: string | URL) => APIFetchObject;
    dateConverter?: DateConverterObject;
}
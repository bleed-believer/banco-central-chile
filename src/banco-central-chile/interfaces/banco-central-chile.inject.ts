import type { DateConverterObject } from './date-converter.object.ts';
import type { APIFetchObject } from './api-fetch.object.ts';

export interface BancoCentralChileInject {
    apiFetchConstructor?: new(apiKey: string, baseURL?: string | URL) => APIFetchObject;
    dateConverter?: DateConverterObject;
}
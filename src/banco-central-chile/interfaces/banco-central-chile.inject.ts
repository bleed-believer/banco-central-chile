import { DateConverterObject } from './date-converter.object.ts';
import { APIFetchObject } from './api-fetch.object.ts';

export interface BancoCentralChileInject {
    apiFetchConstructor?: new(apiKey: string) => APIFetchObject;
    dateConverter?: DateConverterObject;
}
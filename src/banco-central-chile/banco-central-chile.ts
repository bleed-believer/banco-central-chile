import type { BancoCentralChileInject, APIFetchObject, DateConverterObject } from './interfaces/index.ts';
import type { SearchSeriesFrequency, SeriesInfo, SearchSeriesResponse } from './interfaces/index.ts';
import type { Series, GetSeriesOptions, GetSeriesResponse, RequestOptions } from './interfaces/index.ts';

import { DateConverter } from '../date-converter/date-converter.ts';
import { InvalidAPIKeyError, InvalidDateError, InvalidJSONError } from '../errors/index.ts';
import { APIFetch } from '../api-fetch/index.ts';

/**
 * Throws "InvalidJSONError" unless every item of "items" is an object whose
 * "keys" are strings. Checked before mapping, so a malformed item can't
 * escape as a "TypeError", or as an "InvalidDateError" for a missing date.
 */
function assertItems(status: number | null, items: unknown[], path: string, keys: string[]): void {
    const shape = `{${keys.map(k => `"${k}": string`).join('; ')}}`;
    items.forEach((item, i) => {
        if (
            typeof item !== 'object' ||
            item === null ||
            keys.some(k => typeof (item as Record<string, unknown>)[k] !== 'string')
        ) {
            throw new InvalidJSONError(status, item, `${path}[${i}] as ${shape}`);
        }
    });
}

export class BancoCentralChile {
    #dateConverter: DateConverterObject;
    #apiFetch: APIFetchObject;

    constructor(apiKey: string, baseURL?: string | URL);
    /**
     * @internal Only for the library's tests: replaces the HTTP client and the
     * date converter. Left out of the published types by "stripInternal".
     */
    constructor(apiKey: string, baseURL: string | URL | undefined, inject: BancoCentralChileInject);
    constructor(apiKey: string, baseURL?: string | URL, inject?: BancoCentralChileInject) {
        // Whitespace only counts as empty. A key with spaces around it is
        // sent as it is: trimming it would hide the mistake.
        if (typeof apiKey !== 'string' || apiKey.trim() === '') {
            throw new InvalidAPIKeyError(apiKey);
        }

        this.#apiFetch = inject?.apiFetchConstructor
        ?   new inject.apiFetchConstructor(apiKey, baseURL)
        :   new APIFetch(apiKey, baseURL);

        this.#dateConverter = inject?.dateConverter
        ?   inject?.dateConverter
        :   new DateConverter();
    }

    /**
     * Converts "from" or "to" to the API's format, or "null" to leave it out.
     * Anything other than a "Date" throws: ignoring it would silently fetch
     * the whole series.
     */
    #toDateParam(name: 'from' | 'to', value: unknown): string | null {
        if (value === undefined) {
            return null;
        }

        if (!(value instanceof Date)) {
            throw new InvalidDateError(
                value,
                `Invalid date: "${name}" must be a Date, received ${value === null ? 'null' : typeof value}.`
            );
        }

        return this.#dateConverter.toString(value);
    }

    async searchSeries(frequency: SearchSeriesFrequency, options?: RequestOptions): Promise<SeriesInfo[]> {
        const { status, json } = await this.#apiFetch.fetch<SearchSeriesResponse>({
            function: 'SearchSeries',
            frequency
        }, { signal: options?.signal });

        if (!Array.isArray(json?.SeriesInfos)) {
            throw new InvalidJSONError(status, json, '{"SeriesInfos": object[]}');
        }

        // "firstObservation" and "lastObservation" are "ND" when the series
        // has no observations: a valid value, which becomes "null".
        assertItems(status, json.SeriesInfos, 'SeriesInfos', [
            'firstObservation', 'lastObservation', 'updatedAt', 'createdAt'
        ]);

        // Field by field instead of spreading "x": a field the API adds later
        // would reach the result without being in "SeriesInfo".
        return json.SeriesInfos.map(x => ({
            seriesId: x.seriesId,
            frequencyCode: x.frequencyCode,
            spanishTitle: x.spanishTitle,
            englishTitle: x.englishTitle,
            firstObservation: x.firstObservation !== 'ND'
            ?   this.#dateConverter.toDate(x.firstObservation)
            :   null,
            lastObservation: x.lastObservation !== 'ND'
            ?   this.#dateConverter.toDate(x.lastObservation)
            :   null,
            updatedAt: this.#dateConverter.toDate(x.updatedAt),
            createdAt: this.#dateConverter.toDate(x.createdAt),
        }));
    }

    async getSeries(seriesId: string, options?: GetSeriesOptions): Promise<Series> {
        const { status, json } = await this.#apiFetch.fetch<GetSeriesResponse>({
            timeseries: seriesId,
            function: 'GetSeries',
            firstdate: this.#toDateParam('from', options?.from),
            lastdate: this.#toDateParam('to', options?.to),
        }, { signal: options?.signal });

        if (
            typeof json?.Series !== 'object' ||
            json.Series === null ||
            !Array.isArray(json.Series.Obs)
        ) {
            throw new InvalidJSONError(status, json, '{"Series": {"Obs": object[]}}');
        }

        assertItems(status, json.Series.Obs, 'Series.Obs', [ 'indexDateString' ]);

        return {
            seriesId: json.Series.seriesId,
            spanishTitle: json.Series.descripEsp,
            englishTitle: json.Series.descripIng,
            observations: json.Series.Obs.map(x => ({
                status: x.statusCode,
                value: x.value,
                date: this.#dateConverter.toDate(x.indexDateString),
            }))
        };
    }
}
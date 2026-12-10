import type { BancoCentralChileInject, APIFetchObject, DateConverterObject } from './interfaces/index.ts';
import type { SearchSeriesFrequency, SeriesInfo, SearchSeriesResponse } from './interfaces/index.ts';
import type { Series, GetSeriesOptions, GetSeriesResponse, RequestOptions } from './interfaces/index.ts';

import { DateConverter } from '../date-converter/date-converter.ts';
import { InvalidDateError, InvalidJSONError } from '../errors/index.ts';
import { APIFetch } from '../api-fetch/index.ts';

export class BancoCentralChile {
    #dateConverter: DateConverterObject;
    #apiFetch: APIFetchObject;

    constructor(apiKey: string, baseURL?: string | URL, inject?: BancoCentralChileInject) {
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
        const json = await this.#apiFetch.fetch<SearchSeriesResponse>({
            function: 'SearchSeries',
            frequency
        }, { signal: options?.signal });

        if (!Array.isArray(json?.SeriesInfos)) {
            throw new InvalidJSONError(null, json, '{"SeriesInfos": object[]}');
        }

        return json.SeriesInfos.map(x => ({
            ...x,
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
        const json = await this.#apiFetch.fetch<GetSeriesResponse>({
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
            throw new InvalidJSONError(null, json, '{"Series": {"Obs": object[]}}');
        }

        return {
            seriesId:   json.Series.seriesId,
            descripEsp:   json.Series.descripEsp,
            descripIng:   json.Series.descripIng,
            observations:   json.Series.Obs.map(x => ({
                status: x.statusCode,
                value: x.value,
                date: this.#dateConverter.toDate(x.indexDateString),
            }))
        };
    }
}
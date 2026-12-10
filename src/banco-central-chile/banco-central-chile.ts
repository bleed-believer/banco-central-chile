import type { BancoCentralChileInject, APIFetchObject, DateConverterObject } from './interfaces/index.ts';
import type { SearchSeriesFrequency, SeriesInfo, SearchSeriesResponse } from './interfaces/index.ts';
import type { Series, GetSeriesResponse } from './interfaces/index.ts';

import { DateConverter } from '../date-converter/date-converter.ts';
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

    async searchSeries(frequency: SearchSeriesFrequency): Promise<SeriesInfo[]> {
        const json = await this.#apiFetch.fetch<SearchSeriesResponse>({
            function: 'SearchSeries',
            frequency
        });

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

    async getSeries(
        seriesId: string,
        options?: {
            from?: Date;
            to?: Date;
        }
    ): Promise<Series> {
        const json = await this.#apiFetch.fetch<GetSeriesResponse>({
            timeseries: seriesId,
            function: 'GetSeries',
            firstdate: options?.from instanceof Date
            ?   this.#dateConverter.toString(options.from)
            :   null,
            lastdate: options?.to instanceof Date
            ?   this.#dateConverter.toString(options.to)
            :   null,
        });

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
import type { SearchSeriesFrequency } from './search-series.frequency.ts';

export interface SearchSeriesResponse {
    SeriesInfos: {
        seriesId: string;
        frequencyCode: SearchSeriesFrequency;
        spanishTitle: string;
        englishTitle: string;
        firstObservation: string;
        lastObservation: string;
        updatedAt: string;
        createdAt: string;
    }[];
}
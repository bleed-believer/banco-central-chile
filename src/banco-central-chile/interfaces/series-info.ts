import type { SearchSeriesFrequency } from './search-series.frequency.ts';

export interface SeriesInfo {
    seriesId: string;
    frequencyCode: SearchSeriesFrequency;
    spanishTitle: string;
    englishTitle: string;
    firstObservation: Date | null;
    lastObservation: Date | null;
    createdAt: Date;
    updatedAt: Date;
}
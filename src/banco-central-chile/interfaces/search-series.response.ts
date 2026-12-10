export interface SearchSeriesResponse {
    SeriesInfos: {
        seriesId: string;
        frequencyCode: string;
        spanishTitle: string;
        englishTitle: string;
        firstObservation: string;
        lastObservation: string;
        updatedAt: string;
        createdAt: string;
    }[];
}
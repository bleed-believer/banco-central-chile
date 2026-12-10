export interface SeriesInfo {
    seriesId: string;
    frequencyCode: string;
    spanishTitle: string;
    englishTitle: string;
    firstObservation: Date | null;
    lastObservation: Date | null;
    createdAt: Date;
    updatedAt: Date;
}
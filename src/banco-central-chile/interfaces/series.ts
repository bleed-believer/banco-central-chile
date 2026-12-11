import type { SeriesObservation } from './series-observation.ts';

export interface Series {
    seriesId: string;
    /** Title in Spanish ("descripEsp" in the API). */
    spanishTitle: string;
    /** Title in English ("descripIng" in the API). */
    englishTitle: string;
    observations: SeriesObservation[];
}

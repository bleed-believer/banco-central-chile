import type { SeriesObservation } from './series-observation.ts';

export interface Series {
    seriesId: string;
    descripEsp: string;
    descripIng: string;
    observations: SeriesObservation[];
}
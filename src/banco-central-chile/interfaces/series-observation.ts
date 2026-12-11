/**
 * The known values of "SeriesObservation.status". The API doesn't document
 * the list, so any other string is still accepted.
 */
export type SeriesObservationStatus = 'OK' | 'ND' | (string & {});

export interface SeriesObservation {
    /** "OK", or "ND" when there is no data for that day. */
    status: SeriesObservationStatus;
    /** The value as text, e.g. "897.68". "NaN" when "status" is "ND". */
    value: string;
    date: Date;
}

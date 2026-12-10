import type { RequestOptions } from './request.options.ts';

export interface GetSeriesOptions extends RequestOptions {
    /** First day of the range, included. */
    from?: Date;
    /** Last day of the range, included. */
    to?: Date;
}

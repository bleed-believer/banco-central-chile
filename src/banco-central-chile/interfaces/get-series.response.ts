export interface GetSeriesResponse {
    Series: {
        descripEsp: string;
        descripIng: string;
        seriesId: string;
        Obs: {
            indexDateString: string;
            statusCode: string;
            value: string;
        }[];
    };
}
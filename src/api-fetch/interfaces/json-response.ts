export type JSONResponse<T extends Record<string, any>> = T & {
    Codigo: number;
    Descripcion: string;
};

/**
 * The parsed JSON, with the HTTP status that came with it, so the
 * callers that validate the JSON can report the status in their errors.
 */
export interface APIFetchResult<T extends Record<string, any>> {
    status: number | null;
    json: JSONResponse<T>;
}

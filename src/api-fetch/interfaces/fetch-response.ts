import type { JSONResponse } from './json-response.ts';

export interface FetchResponse<T extends Record<string, any>> {
    ok: boolean;
    status: number | null;
    json(): Promise<JSONResponse<T>>;
}
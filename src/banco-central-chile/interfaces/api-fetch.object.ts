/** @internal Only for the library's tests: not part of the public API. */
export interface APIFetchObject {
    fetch(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<{
        status: number | null;
        json: any;
    }>;
    fetch<T extends Record<string, any>>(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<{
        status: number | null;
        json: T & {
            Codigo: number;
            Descripcion: string;
        };
    }>;
}

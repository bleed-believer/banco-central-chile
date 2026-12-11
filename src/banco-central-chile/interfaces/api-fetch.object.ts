/** @internal Only for the library's tests: not part of the public API. */
export interface APIFetchObject {
    fetch(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<{
        status: number;
        json: any;
    }>;
    fetch<T extends Record<string, any>>(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<{
        status: number;
        json: T & {
            Codigo: number;
            Descripcion: string;
        };
    }>;
}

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

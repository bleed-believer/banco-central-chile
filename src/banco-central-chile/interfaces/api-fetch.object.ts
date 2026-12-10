export interface APIFetchObject {
    fetch(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<any>;
    fetch<T extends Record<string, any>>(options?: Record<string, any>, init?: { signal?: AbortSignal; }): Promise<T & {
        Codigo: number;
        Descripcion: string;
    }>;
}

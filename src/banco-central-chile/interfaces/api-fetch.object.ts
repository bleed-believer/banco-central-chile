export interface APIFetchObject {
    fetch(options?: Record<string, any>): Promise<any>;
    fetch<T extends Record<string, any>>(options?: Record<string, any>): Promise<T & {
        Codigo: number;
        Descripcion: string;
    }>;
}
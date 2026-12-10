export type JSONResponse<T extends Record<string, any>> = T & {
    Codigo: number;
    Descripcion: string;
};
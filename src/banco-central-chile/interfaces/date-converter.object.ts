export interface DateConverterObject {
    toString(v: Date): string;
    toDate(v: string): Date;
}
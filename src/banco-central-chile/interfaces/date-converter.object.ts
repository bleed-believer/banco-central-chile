/** @internal Only for the library's tests: not part of the public API. */
export interface DateConverterObject {
    toString(v: Date): string;
    toDate(v: string): Date;
}
import type { FetchResponse } from './interfaces/index.ts';

import { FailedJSONResponseError, InvalidJSONError } from './errors/index.ts';
import { describe, it } from 'node:test';
import { APIFetch } from './api-fetch.ts';

/**
 * Builds a fake response whose body is encoded with the charset declared
 * in "contentType" (ISO-8859-1 by default, like the real API).
 */
function fakeResponse(
    body: unknown,
    init?: { ok?: boolean; status?: number; contentType?: string | null; }
): FetchResponse {
    const contentType = init?.contentType === undefined
    ?   'application/json; charset=ISO-8859-1'
    :   init.contentType;

    const text = JSON.stringify(body);
    const bytes = /utf-8/i.test(contentType ?? '')
    ?   new TextEncoder().encode(text)
    :   new Uint8Array(Buffer.from(text, 'latin1'));

    return {
        ok: init?.ok ?? true,
        status: init?.status ?? 200,
        headers: {
            get: (name: string) => name.toLowerCase() === 'content-type'
            ?   contentType
            :   null
        },
        arrayBuffer: () => Promise.resolve(bytes.buffer as ArrayBuffer)
    };
}

describe('APIFetch', () => {
    it('Get valid JSON response', async (t: it.TestContext) => {
        const urls: URL[] = [];
        const api = new APIFetch('caca', undefined, {
            fetch: (url: URL) => {
                urls.push(url);
                return Promise.resolve(fakeResponse({
                    Descripcion: 'jajaja',
                    Codigo: 0
                }));
            }
        });

        const res = await api.fetch({ foo: 'bar', bak: 666 });
        t.assert.strictEqual(res.Codigo, 0);
        t.assert.strictEqual(res.Descripcion, 'jajaja');
        t.assert.strictEqual(urls[0].searchParams.get('foo'),      'bar');
        t.assert.strictEqual(urls[0].searchParams.get('bak'),      '666');
        t.assert.strictEqual(urls[0].searchParams.get('token'),    'caca');
    });

    it('Decode ISO-8859-1 response', async (t: it.TestContext) => {
        const api = new APIFetch('caca', undefined, {
            fetch: () => Promise.resolve(fakeResponse({
                Codigo: 0,
                Descripcion: 'Success',
                title: 'Índice licitación año, Dólar'
            }))
        });

        const res = await api.fetch<{ title: string; }>();
        t.assert.strictEqual(res.title, 'Índice licitación año, Dólar');
    });

    it('Decode UTF-8 response', async (t: it.TestContext) => {
        const api = new APIFetch('caca', undefined, {
            fetch: () => Promise.resolve(fakeResponse({
                Codigo: 0,
                Descripcion: 'Success',
                title: 'Índice licitación año, Dólar'
            }, { contentType: 'application/json; charset="utf-8"' }))
        });

        const res = await api.fetch<{ title: string; }>();
        t.assert.strictEqual(res.title, 'Índice licitación año, Dólar');
    });

    it('Decode as ISO-8859-1 without charset', async (t: it.TestContext) => {
        const api = new APIFetch('caca', undefined, {
            fetch: () => Promise.resolve(fakeResponse({
                Codigo: 0,
                Descripcion: 'Success',
                title: 'licitación'
            }, { contentType: null }))
        });

        const res = await api.fetch<{ title: string; }>();
        t.assert.strictEqual(res.title, 'licitación');
    });

    it('Call the global fetch with "globalThis" as "this"', async (t: it.TestContext) => {
        t.mock.method(globalThis, 'fetch', function (this: unknown) {
            // Browsers throw this error when "this" isn't "globalThis".
            if (this !== globalThis) {
                throw new TypeError('Illegal invocation');
            }

            return Promise.resolve(fakeResponse({
                Codigo: 0,
                Descripcion: 'Success'
            }));
        });

        const api = new APIFetch('caca');
        const res = await api.fetch();
        t.assert.strictEqual(res.Descripcion, 'Success');
    });

    it('Get failed error response', async (t: it.TestContext) => {
        const api = new APIFetch('caca', undefined, {
            fetch: () => Promise.resolve(fakeResponse({
                Codigo: -1,
                Descripcion: 'joder chaval'
            }))
        });

        try {
            await api.fetch();
            t.assert.fail('This call would be fail');
        } catch (err) {
            t.assert.ok(err instanceof FailedJSONResponseError);
            t.assert.strictEqual((err as any).code,         -1);
            t.assert.strictEqual((err as Error).message,    'joder chaval');
        }
    });

    it('Get invalid JSON error', async (t: it.TestContext) => {
        const api = new APIFetch('caca', undefined, {
            fetch: () => Promise.resolve(fakeResponse({
                caca: true,
                ñee: 'jaja'
            }))
        });

        try {
            await api.fetch();
            t.assert.fail('This call would be fail');
        } catch (err) {
            t.assert.ok(err instanceof InvalidJSONError);
        }
    });

    it('Multiple calls', async (t: it.TestContext) => {
        const urls: string[] = [];
        const api = new APIFetch('caca', undefined, {
            fetch: (url: URL) => {
                urls.push(url.href);
                return Promise.resolve(fakeResponse({
                    Descripcion: 'loaded',
                    Codigo: 0
                }));
            }
        });

        await api.fetch({ foo: 'bar' });
        await api.fetch({ bak: 'baz' });
        await api.fetch({ ñee:  666  });

        t.assert.deepStrictEqual(urls, [
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&foo=bar',
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&bak=baz',
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&%C3%B1ee=666'
        ]);
    });

    it('Use a custom base URL as string', async (t: it.TestContext) => {
        const urls: string[] = [];
        const api = new APIFetch('caca', 'https://proxy.example.com/bcch', {
            fetch: (url: URL) => {
                urls.push(url.href);
                return Promise.resolve(fakeResponse({
                    Descripcion: 'loaded',
                    Codigo: 0
                }));
            }
        });

        await api.fetch({ foo: 'bar' });
        t.assert.deepStrictEqual(urls, [
            'https://proxy.example.com/bcch?token=caca&foo=bar'
        ]);
    });

    it('Use a custom base URL as URL without changing it', async (t: it.TestContext) => {
        const urls: string[] = [];
        const baseURL = new URL('https://proxy.example.com/bcch');
        const api = new APIFetch('caca', baseURL, {
            fetch: (url: URL) => {
                urls.push(url.href);
                return Promise.resolve(fakeResponse({
                    Descripcion: 'loaded',
                    Codigo: 0
                }));
            }
        });

        await api.fetch({ foo: 'bar' });
        baseURL.pathname = '/changed';
        await api.fetch({ bak: 'baz' });

        t.assert.deepStrictEqual(urls, [
            'https://proxy.example.com/bcch?token=caca&foo=bar',
            'https://proxy.example.com/bcch?token=caca&bak=baz'
        ]);
        t.assert.strictEqual(baseURL.searchParams.has('token'), false);
    });
});

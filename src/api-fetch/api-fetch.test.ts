import { FailedJSONResponseError, InvalidJSONError } from './errors/index.ts';
import { describe, it } from 'node:test';
import { APIFetch } from './api-fetch.ts';

describe('APIFetch', () => {
    it('Get valid JSON response', async (t: it.TestContext) => {
        const api = new APIFetch('caca', {
            fetch: (url: URL) => Promise.resolve({
                ok: true,
                status: 200,
                json: () => Promise.resolve({
                    Descripcion: 'jajaja',
                    Codigo: 0,
                    url
                })
            })
        });

        const res = await api.fetch<{ url: URL; }>({ foo: 'bar', bak: 666 });
        t.assert.strictEqual(res.Codigo, 0);
        t.assert.strictEqual(res.Descripcion, 'jajaja');
        t.assert.strictEqual(res.url.searchParams.get('foo'),      'bar');
        t.assert.strictEqual(res.url.searchParams.get('bak'),      '666');
        t.assert.strictEqual(res.url.searchParams.get('token'),    'caca');
    });

    it('Get failed error response', async (t: it.TestContext) => {
        const api = new APIFetch('caca', {
            fetch: () => Promise.resolve({
                ok: true,
                status: 200,
                json: () => Promise.resolve({
                    Codigo: -1,
                    Descripcion: 'joder chaval'
                })
            })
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
        const api = new APIFetch('caca', {
            fetch: () => Promise.resolve({
                ok: true,
                status: 200,
                json: () => Promise.resolve({
                    caca: true,
                    ñee: 'jaja'
                })
            })
        });

        try {
            await api.fetch();
            t.assert.fail('This call would be fail');
        } catch (err) {
            t.assert.ok(err instanceof InvalidJSONError);
        }
    });

    it('Multiple calls', async (t: it.TestContext) => {
        const api = new APIFetch('caca', {
            fetch: (url: URL) => Promise.resolve({
                ok: true,
                status: 200,
                json: () => Promise.resolve({
                    Descripcion: 'loaded',
                    Codigo: 0,
                    url
                })
            })
        });

        const urls = [
            await api.fetch<{ url: URL; }>({ foo: 'bar' }).then(x => x.url.href),
            await api.fetch<{ url: URL; }>({ bak: 'baz' }).then(x => x.url.href),
            await api.fetch<{ url: URL; }>({ ñee:  666  }).then(x => x.url.href),
        ];

        t.assert.deepStrictEqual(urls, [
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&foo=bar',
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&bak=baz',
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&%C3%B1ee=666'
        ]);
    });
});
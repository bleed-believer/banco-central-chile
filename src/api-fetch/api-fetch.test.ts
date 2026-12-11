import type { FetchResponse } from './interfaces/index.ts';
import type { AddressInfo } from 'node:net';

import { BancoCentralChileError, FailedJSONResponseError, InvalidJSONError } from '../errors/index.ts';
import { NonJSONResponseError, RequestAbortedError, RequestFailedError } from '../errors/index.ts';
import { createServer } from 'node:http';
import { describe, it } from 'node:test';
import { APIFetch } from './api-fetch.ts';

interface FakeResponseInit {
    ok?: boolean;
    status?: number;
    contentType?: string | null;
}

/**
 * Builds a fake response whose body is encoded with the charset declared
 * in "contentType" (ISO-8859-1 by default, like the real API).
 */
function fakeResponse(body: unknown, init?: FakeResponseInit): FetchResponse {
    return rawResponse(JSON.stringify(body), init);
}

/**
 * Like "fakeResponse", but the body is sent as it is, without
 * converting it to JSON.
 */
function rawResponse(text: string, init?: FakeResponseInit): FetchResponse {
    const contentType = init?.contentType === undefined
    ?   'application/json; charset=ISO-8859-1'
    :   init.contentType;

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
        t.assert.strictEqual(res.status, 200);
        t.assert.strictEqual(res.json.Codigo, 0);
        t.assert.strictEqual(res.json.Descripcion, 'jajaja');
        t.assert.strictEqual(urls[0].searchParams.get('foo'),      'bar');
        t.assert.strictEqual(urls[0].searchParams.get('bak'),      '666');
        t.assert.strictEqual(urls[0].searchParams.get('token'),    'caca');
    });

    it('Return the HTTP status with the JSON', async (t: it.TestContext) => {
        const statuses: number[] = [];
        for (const status of [ 200, 203 ]) {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve({
                    ...fakeResponse({ Codigo: 0, Descripcion: 'Success' }),
                    status
                })
            });

            statuses.push((await api.fetch()).status);
        }

        t.assert.deepStrictEqual(statuses, [ 200, 203 ]);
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
        t.assert.strictEqual(res.json.title, 'Índice licitación año, Dólar');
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
        t.assert.strictEqual(res.json.title, 'Índice licitación año, Dólar');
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
        t.assert.strictEqual(res.json.title, 'licitación');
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
        t.assert.strictEqual(res.json.Descripcion, 'Success');
    });

    describe('FailedJSONResponseError', () => {
        it('Thrown when "Codigo" is not 0', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(fakeResponse({
                    Codigo: -1,
                    Descripcion: 'joder chaval'
                }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof FailedJSONResponseError);
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.strictEqual(err.name,      'FailedJSONResponseError');
                t.assert.strictEqual(err.code,      -1);
                t.assert.strictEqual(err.status,    200);
                t.assert.strictEqual(err.message,   'joder chaval');
                return true;
            });
        });

        it('Uses the API\'s description with a failed HTTP status', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(fakeResponse({
                    Codigo: -5,
                    Descripcion: 'Invalid username or password'
                }, { ok: false, status: 401 }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof FailedJSONResponseError);
                t.assert.strictEqual(err.code,      -5);
                t.assert.strictEqual(err.status,    401);
                t.assert.strictEqual(err.message,   'Invalid username or password');
                return true;
            });
        });

        it('Thrown with a failed HTTP status even when "Codigo" is 0', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(fakeResponse({
                    Codigo: 0,
                    Descripcion: 'Success'
                }, { ok: false, status: 500 }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof FailedJSONResponseError);
                t.assert.strictEqual(err.code,      0);
                t.assert.strictEqual(err.status,    500);
                t.assert.strictEqual(
                    err.message,
                    'The API answered with HTTP 500, but reported success ("Success").'
                );
                return true;
            });
        });
    });

    describe('InvalidJSONError', () => {
        it('Thrown when the JSON has an unexpected shape', async (t: it.TestContext) => {
            const received = { caca: true, ñee: 'jaja' };
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(fakeResponse(received, { ok: false, status: 404 }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof InvalidJSONError);
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.strictEqual(err.name,      'InvalidJSONError');
                t.assert.strictEqual(err.status,    404);
                t.assert.deepStrictEqual(err.received, received);
                t.assert.strictEqual(
                    err.message,
                    'Expected {"Codigo": number; "Descripcion": string}, received {"caca":true,"ñee":"jaja"}'
                );
                return true;
            });
        });

        it('Thrown when the JSON is not an object', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(rawResponse('null'))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof InvalidJSONError);
                t.assert.strictEqual(err.received, null);
                return true;
            });
        });

        it('Truncates a large JSON in the message', async (t: it.TestContext) => {
            const received = { list: Array.from({ length: 1000 }, (_, i) => i) };
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(fakeResponse(received))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof InvalidJSONError);
                t.assert.ok(err.message.length < 300, `Message too long: ${err.message.length}`);
                t.assert.ok(err.message.endsWith('…'));
                t.assert.deepStrictEqual(err.received, received);
                return true;
            });
        });
    });

    describe('NonJSONResponseError', () => {
        it('Thrown when the body is HTML', async (t: it.TestContext) => {
            const html = '<html><body><h1>502 Bad Gateway</h1></body></html>';
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(rawResponse(html, {
                    ok: false,
                    status: 502,
                    contentType: 'text/html; charset=utf-8'
                }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof NonJSONResponseError);
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.ok(err.cause instanceof SyntaxError);
                t.assert.strictEqual(err.name,      'NonJSONResponseError');
                t.assert.strictEqual(err.status,    502);
                t.assert.strictEqual(err.body,      html);
                t.assert.strictEqual(
                    err.message,
                    `Expected a JSON response (HTTP 502), received ${JSON.stringify(html)}`
                );
                return true;
            });
        });

        it('Thrown when the body is empty', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(rawResponse('', { ok: false, status: 503 }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof NonJSONResponseError);
                t.assert.strictEqual(err.status,    503);
                t.assert.strictEqual(err.body,      '');
                return true;
            });
        });

        it('Decodes the body and truncates it only in the message', async (t: it.TestContext) => {
            const text = 'Índice: ' + 'x'.repeat(1000);
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve(rawResponse(text, { status: 500, ok: false }))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof NonJSONResponseError);
                t.assert.strictEqual(err.body, text);
                t.assert.ok(err.message.length < 300, `Message too long: ${err.message.length}`);
                t.assert.ok(err.message.includes('Índice: xxx'));
                return true;
            });
        });
    });

    describe('RequestFailedError', () => {
        it('Thrown when fetch rejects', async (t: it.TestContext) => {
            const cause = new TypeError('fetch failed');
            const api = new APIFetch('secret-key', undefined, {
                fetch: () => Promise.reject(cause)
            });

            await t.assert.rejects(api.fetch({ foo: 'bar' }), (err: unknown) => {
                t.assert.ok(err instanceof RequestFailedError);
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.strictEqual(err.name,  'RequestFailedError');
                t.assert.strictEqual(err.cause, cause);
                return true;
            });
        });

        it('Thrown when fetch throws synchronously', async (t: it.TestContext) => {
            const cause = new Error('boom');
            const api = new APIFetch('caca', undefined, {
                fetch: () => { throw cause; }
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof RequestFailedError);
                t.assert.strictEqual(err.cause, cause);
                return true;
            });
        });

        it('Thrown when the body can\'t be read', async (t: it.TestContext) => {
            const cause = new Error('terminated');
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve({
                    ok: true,
                    status: 200,
                    arrayBuffer: () => Promise.reject(cause)
                })
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof RequestFailedError);
                t.assert.strictEqual(err.cause, cause);
                return true;
            });
        });

        it('Does not include the API key in the message', async (t: it.TestContext) => {
            const api = new APIFetch('secret-key', undefined, {
                fetch: () => Promise.reject(new TypeError('fetch failed'))
            });

            await t.assert.rejects(api.fetch(), (err: unknown) => {
                t.assert.ok(err instanceof RequestFailedError);
                t.assert.ok(!err.message.includes('secret-key'));
                t.assert.ok(!String(err.stack).includes('secret-key'));
                return true;
            });
        });

        it('Thrown when fetch fails while a signal is present but not aborted', async (t: it.TestContext) => {
            const cause = new TypeError('fetch failed');
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.reject(cause)
            });

            await t.assert.rejects(api.fetch({}, { signal: new AbortController().signal }), (err: unknown) => {
                t.assert.ok(err instanceof RequestFailedError);
                t.assert.strictEqual(err.cause, cause);
                return true;
            });
        });
    });

    describe('RequestAbortedError', () => {
        /**
         * A fetch that never answers, and rejects with "signal.reason"
         * when the signal aborts, as the native fetch does.
         */
        function hangingFetch(url: URL, init: { signal?: AbortSignal; }): Promise<FetchResponse> {
            return new Promise((_, reject) => {
                // Holds the event loop open, as the socket of the native fetch
                // does. The timer of "AbortSignal.timeout()" is unref'd, so
                // without this Node.js 22 ends the run before it fires.
                const keepAlive = setInterval(() => {}, 1_000);
                init.signal?.addEventListener('abort', () => {
                    clearInterval(keepAlive);
                    reject(init.signal?.reason);
                });
            });
        }

        it('Passes the signal to fetch', async (t: it.TestContext) => {
            const signals: (AbortSignal | undefined)[] = [];
            const api = new APIFetch('caca', undefined, {
                fetch: (_: URL, init: { signal?: AbortSignal; }) => {
                    signals.push(init.signal);
                    return Promise.resolve(fakeResponse({ Codigo: 0, Descripcion: 'Success' }));
                }
            });

            const { signal } = new AbortController();
            await api.fetch({}, { signal });
            await api.fetch();
            t.assert.strictEqual(signals[0], signal);
            t.assert.strictEqual(signals[1], undefined);
        });

        it('Thrown when the signal aborts before the response', async (t: it.TestContext) => {
            const controller = new AbortController();
            const api = new APIFetch('caca', undefined, { fetch: hangingFetch });

            const promise = api.fetch({}, { signal: controller.signal });
            controller.abort();
            await t.assert.rejects(promise, (err: unknown) => {
                t.assert.ok(err instanceof RequestAbortedError);
                t.assert.ok(err instanceof BancoCentralChileError);
                t.assert.ok(!(err instanceof RequestFailedError));
                t.assert.strictEqual(err.cause, controller.signal.reason);
                t.assert.strictEqual(err.message, 'The request to the API was aborted. See "cause" for details.');
                return true;
            });
        });

        it('Thrown when the signal is already aborted', async (t: it.TestContext) => {
            const reason = new Error('cancelled by the caller');
            const api = new APIFetch('caca', undefined, {
                fetch: (_: URL, init: { signal?: AbortSignal; }) => Promise.reject(init.signal?.reason)
            });

            await t.assert.rejects(api.fetch({}, { signal: AbortSignal.abort(reason) }), (err: unknown) => {
                t.assert.ok(err instanceof RequestAbortedError);
                t.assert.strictEqual(err.cause, reason);
                return true;
            });
        });

        it('Says the request timed out with AbortSignal.timeout()', async (t: it.TestContext) => {
            const api = new APIFetch('caca', undefined, { fetch: hangingFetch });

            await t.assert.rejects(api.fetch({}, { signal: AbortSignal.timeout(10) }), (err: unknown) => {
                t.assert.ok(err instanceof RequestAbortedError);
                t.assert.strictEqual((err.cause as Error).name, 'TimeoutError');
                t.assert.strictEqual(err.message, 'The request to the API timed out. See "cause" for details.');
                return true;
            });
        });

        it('Thrown when the signal aborts while reading the body', async (t: it.TestContext) => {
            const controller = new AbortController();
            const api = new APIFetch('caca', undefined, {
                fetch: () => Promise.resolve({
                    ok: true,
                    status: 200,
                    arrayBuffer: () => {
                        controller.abort();
                        return Promise.reject(controller.signal.reason);
                    }
                })
            });

            await t.assert.rejects(api.fetch({}, { signal: controller.signal }), RequestAbortedError);
        });

        // Checks against the real fetch that it rejects when the signal
        // aborts, both while waiting for the headers and for the body.
        for (const stage of [ 'headers', 'body' ] as const) {
            it(`Aborts the native fetch while waiting for the ${stage}`, async (t: it.TestContext) => {
                const server = createServer((_, res) => {
                    if (stage === 'body') {
                        res.writeHead(200, { 'content-type': 'application/json' });
                        res.write('{"Codigo": 0,');
                    }
                    // Never ends the response.
                });

                await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
                t.after(() => new Promise(resolve => server.close(resolve)));
                t.after(() => server.closeAllConnections());

                const { port } = server.address() as AddressInfo;
                const api = new APIFetch('caca', `http://127.0.0.1:${port}/`);
                await t.assert.rejects(api.fetch({}, { signal: AbortSignal.timeout(100) }), (err: unknown) => {
                    t.assert.ok(err instanceof RequestAbortedError);
                    t.assert.strictEqual((err.cause as Error).name, 'TimeoutError');
                    return true;
                });
            });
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

    it('Leave out null and undefined options', async (t: it.TestContext) => {
        const urls: string[] = [];
        const api = new APIFetch('caca', undefined, {
            fetch: (url: URL) => {
                urls.push(url.href);
                return Promise.resolve(fakeResponse({ Descripcion: 'loaded', Codigo: 0 }));
            }
        });

        await api.fetch({ foo: 'bar', bak: 666, a: null, b: undefined, c: '' });
        t.assert.deepStrictEqual(urls, [
            'https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx?token=caca&foo=bar&bak=666&c='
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

import { BancoCentralChile } from './banco-central-chile.ts';
import { describe, it } from 'node:test';

describe('BancoCentralChile', async () => {
    it('BancoCentralChile.searchSeries', async (t: it.TestContext) => {
        const bcc = new BancoCentralChile('caca', undefined, {
            apiFetchConstructor: class {
                fetch = () => Promise.resolve({
                    Codigo: 0,
                    Descripcion: 'Success',
                    SeriesInfos: [
                        {
                            seriesId:           'foo',
                            frequencyCode:      'foo',
                            spanishTitle:       'foo',
                            englishTitle:       'foo',
                            firstObservation:   '15-12-2026',
                            lastObservation:    '15-12-2026',
                            createdAt:          '15-12-2026',
                            updatedAt:          '15-12-2026',
                        },
                        {
                            seriesId:           'bar',
                            frequencyCode:      'bar',
                            spanishTitle:       'bar',
                            englishTitle:       'bar',
                            firstObservation:   'ND',
                            lastObservation:    'ND',
                            createdAt:          '30-01-2026',
                            updatedAt:          '30-01-2026',
                        }
                    ]
                })
            }
        });

        const resp = await bcc.searchSeries('DAILY');
        t.assert.deepStrictEqual(resp, [
            {
                seriesId:           'foo',
                frequencyCode:      'foo',
                spanishTitle:       'foo',
                englishTitle:       'foo',
                firstObservation:   new Date(2026, 11, 15),
                lastObservation:    new Date(2026, 11, 15),
                createdAt:          new Date(2026, 11, 15),
                updatedAt:          new Date(2026, 11, 15),
            },
            {
                seriesId:           'bar',
                frequencyCode:      'bar',
                spanishTitle:       'bar',
                englishTitle:       'bar',
                firstObservation:   null,
                lastObservation:    null,
                createdAt:          new Date(2026, 0, 30),
                updatedAt:          new Date(2026, 0, 30),
            }
        ]);
    });

    it('BancoCentralChile.getSeries', async (t: it.TestContext) => {
        const bcc = new BancoCentralChile('caca', undefined, {
            apiFetchConstructor: class {
                fetch = () => Promise.resolve({
                    Codigo: 0,
                    Descripcion: 'Success',
                    Series: {
                        descripEsp: `LA GLOIRE DES PERES DE L'HOMME, DES FAUSSAIRES QUI INJECTENT LE SANG DES SAINTS`,
                        descripIng: `The glory of the fathers of man; forgers who inject the blood of saints`,
                        seriesId: 'JODER-CHAVAL',
                        Obs: [
                            {
                                indexDateString: '01-01-2026',
                                statusCode: 'OK',
                                value: '666.66'
                            },
                            {
                                indexDateString: '02-01-2026',
                                statusCode: 'ND',
                                value: 'NaN'
                            }
                        ]
                    }
                })
            }
        });

        const res = await bcc.getSeries('JODER-CHAVAL', {
            from: new Date(),
            to: new Date()
        });

        t.assert.deepStrictEqual(res, {
            seriesId: 'JODER-CHAVAL',
            descripEsp: "LA GLOIRE DES PERES DE L'HOMME, DES FAUSSAIRES QUI INJECTENT LE SANG DES SAINTS",
            descripIng: 'The glory of the fathers of man; forgers who inject the blood of saints',
            observations: [
                {
                    status: 'OK',
                    value: '666.66',
                    date: new Date(2026, 0, 1)
                },
                {
                    status: 'ND',
                    value: 'NaN',
                    date: new Date(2026, 0, 2)
                 }
            ]
        });
    });

    it('Pass the base URL to the APIFetch constructor', async (t: it.TestContext) => {
        const args: unknown[][] = [];
        new BancoCentralChile('caca', 'https://proxy.example.com/bcch', {
            apiFetchConstructor: class {
                constructor(...ctorArgs: unknown[]) {
                    args.push(ctorArgs);
                }

                fetch = () => Promise.reject(new Error('Not called'));
            }
        });

        t.assert.deepStrictEqual(args, [
            [ 'caca', 'https://proxy.example.com/bcch' ]
        ]);
    });
});
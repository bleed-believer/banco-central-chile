# @bleed-believer/banco-central-chile

A small, typed client for the [Banco Central de Chile's statistics API](https://si3.bcentral.cl/Siete/es/Siete/API)
(Base de Datos Estadísticos, BDE). Fetch any series, such as the _dólar observado_, the
_UF_ or the _TPM_, and get real `Date` objects back instead of `DD-MM-YYYY` strings.

```ts
import { BancoCentralChile } from '@bleed-believer/banco-central-chile';

const bcc = new BancoCentralChile('your-api-key');
const dolar = await bcc.getSeries('F073.TCO.PRE.Z.D', {
    from: new Date(2024, 9, 1),
    to:   new Date(2024, 9, 7)
});

console.log(dolar.observations[0]);
// { status: 'OK', value: '897.68', date: 2024-10-01 (local midnight) }
```

It has no runtime dependencies. What it handles for you:

- **Accented characters.** The API answers in ISO-8859-1. `Response.json()` always
  decodes as UTF-8, which turns `Dólar` into `D�lar`. The library decodes the body
  with the charset from the `content-type` header.
- **Dates.** It sends and parses the API's date formats. You only work with `Date`.
- **Errors.** It throws when the API reports a failure, instead of handing you a
  JSON payload with an error code inside.

## Requirements

- **An API key.** Register on the [API page](https://si3.bcentral.cl/Siete/es/Siete/API)
  of the Banco Central de Chile. The key is the `token` the API asks for.
- **A server-side runtime with a global `fetch`**, such as Node.js 20+. The
  library is meant for the backend: see [Browsers](#browsers).
- **ESM.** The package is only published as an ES module.

## Installation

```sh
npm install @bleed-believer/banco-central-chile
```

## Usage

### `getSeries(seriesId, options?)`

Gets the observations of one series.

```ts
const tpm = await bcc.getSeries('F022.TPM.TIN.D001.NO.Z.D', {
    from: new Date(2021, 9, 12),
    to:   new Date(2021, 9, 15)
});
```

| Option | Type   | Description                                         |
|--------|--------|-----------------------------------------------------|
| `from` | `Date` | First day of the range, included. _(optional)_      |
| `to`   | `Date` | Last day of the range, included. _(optional)_       |

Without `from` and `to`, the API returns the whole series: more than 16,000
observations for the daily _dólar observado_. Pass a range when you can.

It resolves with a `Series`:

```ts
interface Series {
    seriesId:     string;
    descripEsp:   string;   // Title in Spanish.
    descripIng:   string;   // Title in English.
    observations: SeriesObservation[];
}

interface SeriesObservation {
    status: string;         // 'OK', or 'ND' when there is no data for that day.
    value:  string;         // The value as text, e.g. '897.68'. 'NaN' when status is 'ND'.
    date:   Date;
}
```

`value` is kept as the string the API sent, so you decide how to parse it.
Daily series include weekends and holidays as `ND` observations; filter them out
if you only want the days with data:

```ts
const values = dolar.observations
    .filter(x => x.status === 'OK')
    .map(x => ({ date: x.date, value: Number(x.value) }));
```

A range in the future gives an empty `observations` array, not an error.

### `searchSeries(frequency)`

Lists every series available at a frequency. Use it to find the `seriesId` you
need.

```ts
const daily = await bcc.searchSeries('DAILY');
const dolar = daily.find(x => x.spanishTitle.includes('Dólar observado'));
```

`frequency` is one of `'DAILY'`, `'MONTHLY'`, `'QUARTERLY'` or `'ANNUAL'`.
It resolves with an array of `SeriesInfo`:

```ts
interface SeriesInfo {
    seriesId:         string;
    frequencyCode:    string;
    spanishTitle:     string;
    englishTitle:     string;
    firstObservation: Date | null;   // null when the API has no date for it.
    lastObservation:  Date | null;
    createdAt:        Date;
    updatedAt:        Date;
}
```

### Dates and time zones

Every `Date` the library returns is midnight **in the local time zone** of the
runtime: `01-10-2024` becomes `new Date(2024, 9, 1)`. In the same way, `from` and
`to` are read with the local `getFullYear()`, `getMonth()` and `getDate()`.

Build the dates you pass with `new Date(year, monthIndex, day)`, not from an ISO
string such as `new Date('2024-10-01')`: that one is UTC midnight, which is the
day before in Chile.

## Errors

Both error classes are exported from the main entry point.

```ts
import { BancoCentralChile, FailedJSONResponseError, InvalidJSONError } from '@bleed-believer/banco-central-chile';

try {
    await bcc.getSeries('F073.TCO.PRE.Z.D');
} catch (err) {
    if (err instanceof FailedJSONResponseError) {
        console.error(err.code, err.message);
    }
}
```

- **`FailedJSONResponseError`**: the API answered with an error. `code` is the
  API's error code and `message` its description. The ones seen in practice:

  | `code` | Cause                                                          |
  |--------|----------------------------------------------------------------|
  | `-1`   | Invalid parameters, e.g. a `from` later than `to`.             |
  | `-5`   | Invalid credentials: the API key is wrong.                     |
  | `-50`  | The series does not exist.                                     |

- **`InvalidJSONError`**: the response is JSON, but not the shape the API
  normally answers with. `status` holds the HTTP status.

## Rate limit

The API allows at most **5 requests per second** per account. The library does
not throttle requests for you: if you fire many in parallel, queue them yourself.

## Browsers

The library is meant to run on the backend. Calling the API from a web page is not
supported, for two reasons:

- **The API key would be public.** It travels in the query string of every request,
  so anyone can read it in the browser's developer tools and use your account's
  rate limit from anywhere.
- **The API does not send CORS headers**, so the browser blocks its responses anyway.

If your frontend needs the data, call the library from your own server and expose
only the endpoints your site uses.

### Custom base URL

The second argument of the constructor, `baseURL`, changes where the requests go,
for example to a proxy between your server and the API. It takes a `string` or a
`URL`, and defaults to `https://si3.bcentral.cl/SieteRestWS/SieteRestWS.ashx`.

```ts
const bcc = new BancoCentralChile('your-api-key', 'https://proxy.internal/bcch');
```

The library sends a `GET` to `baseURL` with every parameter in the query string,
including `token`. The proxy has to forward the query string unchanged, and return
the API's body and `content-type` header as they are, since the charset comes from
that header.

## Development

```sh
npm install
npm test        # Unit tests, with a mocked API.
npm run build   # Builds into ./dist.
```

### End-to-end tests

The e2e tests in [`src/index.e2e.ts`](./src/index.e2e.ts) call the real API. They
check exact values for closed past ranges, stable metadata, invariants for recent
data, and the API's error codes.

1.  Put your API key in a `.env` file at the root of the project (it is already
    in `.gitignore`):

    ```sh
    API_KEY=your-api-key
    ```

    You can also export it as an environment variable instead: `process.env`
    takes the same `API_KEY` name.

2.  Run them:

    ```sh
    npm run e2e
    ```

Without `API_KEY`, the tests that need it are skipped. Only the one that checks
the error for an invalid key still runs.

Keep the e2e tests sequential (the default in `node:test`), so they stay under the
rate limit of 5 requests per second.

## License

[MIT](./LICENCE)

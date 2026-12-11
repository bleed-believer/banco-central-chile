# @bleed-believer/banco-central-chile

A small, typed client for the [Banco Central de Chile's statistics API](https://si3.bcentral.cl/Siete/ES/Siete/API?respuesta=)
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
  JSON payload with an error code inside. Every error has its own class, see
  [Errors](#errors).

## Requirements

- **An API key.** Register on the [API page](https://si3.bcentral.cl/estadisticas/Principal1/Web_Services/acceso_api.html)
  of the Banco Central de Chile. The key is the `token` the API asks for.
- **A server-side runtime with a global `fetch`**, such as Node.js 22+. The
  library is meant for the backend: see [Browsers](#browsers).
- **ESM.** The package is only published as an ES module.

## Installation

```sh
npm install @bleed-believer/banco-central-chile
```

## Usage

### `new BancoCentralChile(apiKey, baseURL?)`

```ts
const bcc = new BancoCentralChile('your-api-key');
```

`apiKey` is your API key. If it is not a string, or is empty (e.g. an environment
variable that is not set), the constructor throws
[`InvalidAPIKeyError`](#errors) before any request is made. `baseURL` is
optional: see [Custom base URL](#custom-base-url).

The types of the options and results below are exported, so you can import them
with `import type`: `Series`, `SeriesObservation`, `SeriesObservationStatus`,
`SeriesInfo`, `SearchSeriesFrequency`, `GetSeriesOptions` and `RequestOptions`.

### `getSeries(seriesId, options?)`

Gets the observations of one series.

```ts
const tpm = await bcc.getSeries('F022.TPM.TIN.D001.NO.Z.D', {
    from: new Date(2021, 9, 12),
    to:   new Date(2021, 9, 15)
});
```

| Option   | Type          | Description                                                     |
|----------|---------------|-----------------------------------------------------------------|
| `from`   | `Date`        | First day of the range, included. _(optional)_                  |
| `to`     | `Date`        | Last day of the range, included. _(optional)_                   |
| `signal` | `AbortSignal` | Aborts the request, see [Timeouts](#timeouts). _(optional)_     |

Without `from` and `to`, the API returns the whole series: more than 16,000
observations for the daily _dólar observado_. Pass a range when you can.

It resolves with a `Series`:

```ts
interface Series {
    seriesId:     string;
    spanishTitle: string;
    englishTitle: string;
    observations: SeriesObservation[];
}

interface SeriesObservation {
    // 'OK', or 'ND' when there is no data for that day. The API doesn't
    // document the full list, so any other string is still accepted.
    status: 'OK' | 'ND' | (string & {});
    value:  string;   // The value as text, e.g. '897.68'. 'NaN' when status is 'ND'.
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

### `searchSeries(frequency, options?)`

Lists every series available at a frequency. Use it to find the `seriesId` you
need.

```ts
const daily = await bcc.searchSeries('DAILY');
const dolar = daily.find(x => x.spanishTitle.includes('Dólar observado'));
```

`frequency` is one of `'DAILY'`, `'MONTHLY'`, `'QUARTERLY'` or `'ANNUAL'`.
`options` only takes `signal`, as in [`getSeries`](#getseriesseriesid-options).
It resolves with an array of `SeriesInfo`:

```ts
interface SeriesInfo {
    seriesId:         string;
    frequencyCode:    'DAILY' | 'MONTHLY' | 'QUARTERLY' | 'ANNUAL';
    spanishTitle:     string;
    englishTitle:     string;
    firstObservation: Date | null;   // null when the API sends 'ND': the series has no observations.
    lastObservation:  Date | null;
    createdAt:        Date;
    updatedAt:        Date;
}
```

### Timeouts

The library sets no timeout of its own. If the API stops answering, the request
waits until the runtime gives up: about 5 minutes in Node.js. Pass a `signal` to
put a limit, or to cancel a request yourself:

```ts
// Gives up after 10 seconds.
const tpm = await bcc.getSeries('F022.TPM.TIN.D001.NO.Z.D', {
    signal: AbortSignal.timeout(10_000)
});

// Cancels on demand.
const controller = new AbortController();
const daily = bcc.searchSeries('DAILY', { signal: controller.signal });
controller.abort();
```

When the signal aborts, the method rejects with
[`RequestAbortedError`](#errors), whether the response had not arrived yet or the
body was still being read.

### Dates and time zones

Every `Date` the library returns is midnight **in the local time zone** of the
runtime: `01-10-2024` becomes `new Date(2024, 9, 1)`. In the same way, `from` and
`to` are read with the local `getFullYear()`, `getMonth()` and `getDate()`.

The exception is a day on which midnight doesn't exist. In `America/Santiago`,
daylight saving time currently starts at 00:00 on the first Sunday of September, so
`07-09-2025` becomes 01:00 of that day. The day is still right: `getDate()` gives
`7`, and passing that `Date` back as `from` or `to` sends `2025-09-07`.

Build the dates you pass with `new Date(year, monthIndex, day)`, not from an ISO
string such as `new Date('2024-10-01')`: that one is UTC midnight, which is the
day before in Chile.

## Errors

Every error the library throws extends `BancoCentralChileError`, and every class
is exported from the main entry point. Catch the base class to handle all of them
at once, or a subclass to handle one case:

```ts
import { BancoCentralChile, BancoCentralChileError, FailedJSONResponseError } from '@bleed-believer/banco-central-chile';

try {
    await bcc.getSeries('F073.TCO.PRE.Z.D');
} catch (err) {
    if (err instanceof FailedJSONResponseError && err.code === -50) {
        // The series does not exist.
    } else if (err instanceof BancoCentralChileError) {
        console.error(err.name, err.message);
    } else {
        throw err;
    }
}
```

| Class                     | When                                                              | Properties                  |
|---------------------------|-------------------------------------------------------------------|-----------------------------|
| `RequestFailedError`      | The request got no response, or its body could not be read.      | `cause`                     |
| `RequestAbortedError`     | The `signal` passed to the method aborted.                        | `cause`                     |
| `NonJSONResponseError`    | The body is not JSON, e.g. an HTML error page.                    | `status`, `body`, `cause`   |
| `InvalidJSONError`        | The body is JSON, but not the shape the API answers with.         | `status`, `received`        |
| `FailedJSONResponseError` | The API answered with an error.                                   | `code`, `status`            |
| `InvalidDateError`        | A date can't be converted, in either direction.                   | `value`                     |
| `InvalidAPIKeyError`      | The API key is missing or empty.                                  |                             |

- **`RequestFailedError`**: `fetch` failed before getting a response (DNS, refused
  connection, reset socket), or the connection dropped while reading the body. The
  original error is in `cause`. The message never includes the request URL, since
  it carries the API key.

- **`RequestAbortedError`**: the `signal` passed to `getSeries` or `searchSeries`
  aborted. `cause` holds the signal's `reason`: a `DOMException` named
  `TimeoutError` for `AbortSignal.timeout()`, which the message also mentions, or
  whatever was passed to `controller.abort()`. It does not extend
  `RequestFailedError`, so code that retries failed requests does not retry the
  ones you cancelled.

- **`NonJSONResponseError`**: the body could not be parsed as JSON. This usually
  means the response came from something other than the API: an HTML error page
  from its server, a gateway, or the proxy set as [`baseURL`](#custom-base-url).
  `status` holds the HTTP status, `body` the whole decoded body (the message only
  shows its first 200 characters), and `cause` the `SyntaxError` from `JSON.parse`.

- **`InvalidJSONError`**: the JSON has no numeric `Codigo` and string `Descripcion`,
  or a successful response lacks the data of the method, such as `SeriesInfos` or
  `Series.Obs`, or one of their items is not an object with its dates as strings.
  `received` holds the parsed JSON, or the malformed item (the message says which
  one, e.g. `SeriesInfos[3]`). `status` holds the HTTP status.

- **`FailedJSONResponseError`**: `Codigo` is not `0`, or the HTTP status is not
  2xx. `code` is the API's error code, `message` its description and `status` the
  HTTP status. The codes seen in practice:

  | `code` | Cause                                                          |
  |--------|----------------------------------------------------------------|
  | `-1`   | Invalid parameters, e.g. a `from` later than `to`.             |
  | `-5`   | Invalid credentials: the API key is wrong.                     |
  | `-50`  | The series does not exist.                                     |

  If the API reports success (`code` `0`) with a failed HTTP status, the error is
  still thrown, with a message that includes the status.

- **`InvalidDateError`**: `from` or `to` is not a `Date` (e.g. the string
  `'2024-01-01'`, or `null`) or is an `Invalid Date` (e.g. `new Date('foo')`), in
  which case nothing is sent to the API; or the API sent a date that is not a valid
  `DD-MM-YYYY`. `value` holds the value that failed. To leave out `from` or `to`,
  omit it or pass `undefined`.

- **`InvalidAPIKeyError`**: thrown by the `BancoCentralChile` constructor when the
  API key is not a string (e.g. `process.env.API_KEY` when the variable is not
  set) or is empty or only whitespace, so the mistake shows up before any request
  instead of as the API's code `-5`. The message only says the type received,
  never the value. A key with spaces around it is sent as it is.

The properties in the table are plain own properties, so `console.log(err)`,
`JSON.stringify(err)` and structured loggers show them along with the message.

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
npm test            # Unit tests, with a mocked API.
npm run typecheck   # Checks the types of the sources and the tests.
npm run build       # Builds into ./dist.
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

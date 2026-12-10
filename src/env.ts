import { resolve } from 'node:path';
import { Env } from '@bleed-believer/env';

export const env = new Env(resolve(import.meta.dirname, '../.env'), {
    variables: {
        apiKey: {
            rawName: 'API_KEY',
            required: true
        }
    }
});
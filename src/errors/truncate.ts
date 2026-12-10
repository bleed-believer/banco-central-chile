const MAX_LENGTH = 200;

/**
 * Shortens a text for an error message, so a large response body
 * doesn't flood the logs.
 */
export function truncate(text: string, max = MAX_LENGTH): string {
    return text.length > max
    ?   `${text.slice(0, max)}…`
    :   text;
}

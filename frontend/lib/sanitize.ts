const SCRIPT_TAG = /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi;
const HTML_TAG = /<[^>]+>/g;
const JS_URI = /javascript\s*:/gi;
const EVENT_HANDLER = /\bon\w+\s*=/gi;

export function sanitizeText(value: string): string {
  return value
    .replace(SCRIPT_TAG, "")
    .replace(JS_URI, "")
    .replace(EVENT_HANDLER, "")
    .replace(HTML_TAG, "");
}

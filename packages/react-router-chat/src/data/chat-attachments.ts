/** @description Resource route the composer uploads images to (`POST`). @public */
export const CHAT_ATTACHMENT_UPLOAD_ROUTE = '/resources/attachments';

/** @description Image types the server accepts; drives the file picker's `accept`. @public */
export const CHAT_ATTACHMENT_ACCEPT = `image/png,image/jpeg,image/gif,image/webp`;

/** @description Most images one message may carry (server limit). @public */
export const CHAT_ATTACHMENT_MAX_COUNT = 8;

/** @description Largest image one upload may be, in megabytes (matches the server's byte cap). @public */
export const CHAT_ATTACHMENT_MAX_MEGABYTES = 10;

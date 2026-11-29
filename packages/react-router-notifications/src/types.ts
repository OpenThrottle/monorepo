import type {
  NotificationEventNamesValue,
  NotificationPayload,
} from '@openthrottle/openthrottle-notifications';

/** @public */
export interface NotificationInstance {
  /** ISO 8601 when the app received the notification. */
  readonly createdAt: string;
  readonly dismissed: boolean;
  readonly event: NotificationEventNamesValue;
  readonly id: string;
  readonly payload: NotificationPayload;
  readonly read: boolean;
}

/**
 * @description Permission state: API supported and permission result, or unsupported (no API / not secure).
 *
 * @public
 */
export type NotificationPermissionState =
  'default' | 'denied' | 'granted' | 'unsupported';

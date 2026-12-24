import { getLocal, setLocalMany } from '../utils/local-storage.js';

const KEY = 'bunkerpass.autolock_minutes';
export const AUTOLOCK_ALARM = 'autoLock';
// The longest one is the default: the setting can only shorten the time the vault stays open.
export const AUTOLOCK_OPTIONS: readonly number[] = [1, 5, 15];
const DEFAULT_MINUTES = 15;

/** Anything but a known option, such as a value edited on disk, counts as the default. */
export async function getAutoLockMinutes(): Promise<number> {
  const stored = await getLocal(KEY).catch(() => undefined);
  return AUTOLOCK_OPTIONS.includes(stored) ? stored : DEFAULT_MINUTES;
}

export async function setAutoLockMinutes(minutes: number): Promise<void> {
  if (!AUTOLOCK_OPTIONS.includes(minutes)) throw new Error('INVALID_AUTOLOCK');
  await setLocalMany({ [KEY]: minutes });
}

/** Restarts the countdown; creating an alarm replaces the one with the same name. */
export async function restartAutoLock(): Promise<void> {
  chrome.alarms.create(AUTOLOCK_ALARM, { delayInMinutes: await getAutoLockMinutes() });
}

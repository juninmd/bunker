// Memory-only storage: chrome.storage.session never touches disk and is wiped when the browser closes.
const fallback = new Map();
function sessionArea() {
    return typeof chrome !== 'undefined' && chrome.storage?.session ? chrome.storage.session : null;
}
export async function getSessionValue(key) {
    const area = sessionArea();
    if (!area)
        return fallback.get(key);
    return (await area.get(key))[key];
}
export async function setSessionValues(values) {
    const area = sessionArea();
    if (!area) {
        Object.entries(values).forEach(([k, v]) => fallback.set(k, v));
        return;
    }
    await area.set(values);
}
export async function removeSessionValues(keys) {
    const area = sessionArea();
    if (!area) {
        keys.forEach(k => fallback.delete(k));
        return;
    }
    await area.remove(keys);
}

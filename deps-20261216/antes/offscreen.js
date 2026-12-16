import { clearClipboard } from './utils/clipboard-clear.js';
// Service workers cannot touch the clipboard; this hidden document empties it on request.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.target !== 'offscreen' || sender.id !== chrome.runtime.id)
        return false;
    if (message.type === 'CLEAR_CLIPBOARD')
        clearClipboard();
    sendResponse({ status: 'ACK' });
    return false;
});

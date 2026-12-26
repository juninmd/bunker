// Classic content script loaded before content.js; keeps exactly one icon per password field while the page changes.

type FieldIconRenderer = (passInput: HTMLInputElement) => HTMLElement;

const BP_SCAN_DELAY_MS = 150;
const fieldIcons = new Map<HTMLInputElement, HTMLElement>();
let renderFieldIcon: FieldIconRenderer | null = null;
let fieldScan: ReturnType<typeof setTimeout> | undefined;

function passwordFields(): HTMLInputElement[] {
  return Array.from(document.querySelectorAll<HTMLInputElement>('input[type="password"]'));
}

function placeFieldIcons() {
  fieldIcons.forEach((icon, passInput) => placeFieldIcon(icon, passInput));
}

function forgetField(passInput: HTMLInputElement) {
  fieldIcons.get(passInput)?.remove();
  fieldIcons.delete(passInput);
  fieldSizes.unobserve(passInput);
}

// Single-page apps create, reveal and drop login forms after load; the icons follow the fields that exist now.
function scanFields() {
  fieldScan = undefined;
  [...fieldIcons.keys()].filter(passInput => !passInput.isConnected).forEach(forgetField);
  if (renderFieldIcon) {
    for (const passInput of passwordFields()) {
      if (fieldIcons.has(passInput)) continue;
      fieldIcons.set(passInput, renderFieldIcon(passInput));
      fieldSizes.observe(passInput);
    }
  }
  placeFieldIcons();
}

// Runs once per window, not debounced, so a page that never stops changing cannot postpone it forever.
function scheduleFieldScan() {
  fieldScan ??= setTimeout(scanFields, BP_SCAN_DELAY_MS);
}

// A field inside a closed dialog has no size; showing the dialog changes no node, only the size.
const fieldSizes = new ResizeObserver(placeFieldIcons);

// Replaces every icon, so the closed padlock turns into the fill icon once the vault opens; null removes them all.
function setFieldIcons(render: FieldIconRenderer | null) {
  [...fieldIcons.keys()].forEach(forgetField);
  renderFieldIcon = render;
  scanFields();
}

// The page can only trigger a local scan here: no message leaves for the worker, so it cannot keep the vault awake.
function watchFields() {
  new MutationObserver(scheduleFieldScan).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] });
  window.addEventListener('resize', placeFieldIcons);
  document.addEventListener('scroll', placeFieldIcons, true);
}

export function byId(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error(`Missing #${id}`);
    return node;
}
export function el(tag, className = '', text = '') {
    const node = document.createElement(tag);
    if (className)
        node.className = className;
    if (text)
        node.textContent = text;
    return node;
}
export function button(label, className = 'btn', onClick) {
    const node = el('button', className, label);
    node.type = 'button';
    if (onClick)
        node.addEventListener('click', onClick);
    return node;
}
export function field(labelText, control) {
    const label = el('label', 'field-label', labelText);
    label.append(control);
    return label;
}
export function input(id, attrs = {}) {
    const node = el('input');
    node.id = id;
    node.autocomplete = 'off';
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    return node;
}
export function formatDate(iso) {
    if (!iso)
        return '';
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

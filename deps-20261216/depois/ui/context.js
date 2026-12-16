export const INTERNAL_TYPES = new Set(['business-policy', 'digital-will']);
export function visibleItems(items) {
    return items.filter(item => !item.deletedAt && !INTERNAL_TYPES.has(item.type));
}
export function itemTitle(item) {
    if (item.title)
        return item.title;
    const site = String(item.site || '');
    return site.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '') || 'Sem título';
}
export function parseJsonNotes(item) {
    try {
        const parsed = JSON.parse(item.notes || '{}');
        return parsed && typeof parsed === 'object' ? parsed : {};
    }
    catch {
        return {};
    }
}

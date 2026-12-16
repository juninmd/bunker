import { byId } from './dom.js';
import { icon } from './icons.js';
const TAB_ICONS = { vault: 'vault', generator: 'sliders', security: 'shield', saas: 'shield', settings: 'gear' };
const TABBED = ['vault', 'generator', 'security', 'saas', 'settings'];
let history = [];
export function initNav(onTab, onBack) {
    document.querySelectorAll('[data-tab]').forEach(tab => {
        tab.prepend(icon(TAB_ICONS[tab.dataset.tab]));
        tab.addEventListener('click', () => onTab(tab.dataset.tab));
    });
    document.querySelectorAll('[data-back]').forEach(btn => {
        btn.append(icon('back'));
        btn.addEventListener('click', onBack);
    });
}
export function showView(view) {
    const app = byId('app');
    const previous = app.dataset.view;
    if (previous !== view)
        history = TABBED.includes(view) ? [view] : [...history, previous];
    app.dataset.view = view;
    document.querySelectorAll('.view').forEach(section => {
        section.hidden = section.id !== `view-${view}`;
    });
    byId('tabbar').hidden = view === 'lock';
    const current = TABBED.includes(view) ? view : history.find(v => TABBED.includes(v)) ?? 'vault';
    document.querySelectorAll('[data-tab]').forEach(tab => {
        if (tab.dataset.tab === current)
            tab.setAttribute('aria-current', 'page');
        else
            tab.removeAttribute('aria-current');
    });
    byId(`view-${view}`).scrollTop = 0;
}
export function previousView() {
    const last = history.pop();
    return last && last !== 'lock' ? last : 'vault';
}

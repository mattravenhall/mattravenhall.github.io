import { loadTeamData, getTeamData } from './data.js';
import { populateTeams, updateCalculateButtonStates } from './app.js';
import { initRuleTooltips } from './rules.js';
import { init as initShooting } from './tabs/shooting.js';
import { init as initFighting } from './tabs/fighting.js';

window.appState = { KT_DATA: null };

const THEME_KEY = 'cogitator-theme';
const TEAM_THEME_MAP = {
    'Imperium - Space Marines': 'space-marines',
    'Imperium - Adeptus Mechanicus': 'mechanicus',
    'Imperium - Adepta Sororitas': 'sororitas',
    'Imperium - Astra Militarum': 'astra-militarum',
    'Imperium - Deathwatch': 'space-marines',
    'Imperium - Inquisition': 'imperium',
    'Imperium - Unaligned': 'imperium',
    'Imperium - Navy': 'imperium',
    'Imperium - Tempestus Scions': 'astra-militarum',
    'Imperium - Tempestus': 'astra-militarum',
    'Imperium - Adeptus Ministorum': 'sororitas',
    'Imperium - Space Wolves': 'space-marines',
    'Chaos - Heretics': 'chaos',
    'Chaos - Beastmen': 'chaos',
    'Chaos - Nurgle': 'death-guard',
    'Chaos - World Eaters': 'chaos',
    'Chaos - Heretic Astartes': 'chaos',
    'Chaos - Thousand Sons': 'chaos',
    'Chaos - Death Guard': 'death-guard',
    'Aeldari - Ynnari': 'aeldari',
    'Aeldari - Corsairs': 'aeldari',
    'Aeldari - Exodites': 'aeldari',
    'Harlequins': 'aeldari',
    'Orks': 'orks',
    'Ork': 'orks',
    'Tyranids': 'tyranids',
    'Tyranids - Genestealer Cults': 'tyranids',
    'Necrons': 'necrons',
    "T'au Empire": 'tau',
    'Drukhari': 'drukhari',
    'Leagues of Votann': 'votann'
};

function getChartPalette() {
    const styles = getComputedStyle(document.body);
    const read = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
    return {
        chart1: read('--chart-1', '#ff7a45'),
        chart2: read('--chart-2', '#8be9a2'),
        chart3: read('--chart-3', '#d8b25a'),
        chart4: read('--chart-4', '#6f7f70'),
        chart5: read('--chart-5', '#d35d2f'),
        chart6: read('--chart-6', '#c89b6d'),
        chartGrid: read('--chart-grid', '#2a342a'),
        chartText: read('--chart-text', '#c2b8a2'),
        chartTitle: read('--chart-title', '#eee7d4')
    };
}

window.getChartPalette = getChartPalette;

function applyChartDefaults() {
    if (!window.Chart) return;
    const p = getChartPalette();
    window.Chart.defaults.color = p.chartText;
    window.Chart.defaults.borderColor = p.chartGrid;
    window.Chart.defaults.font.family = '"Cascadia Code", Consolas, "Courier New", monospace';
}

function refreshCharts() {
    ['shootingHitsChart', 'shootingChart', 'shootingCompareChart', 'fightChart', 'duelChart'].forEach(name => {
        const chart = window[name];
        if (chart && typeof chart.destroy === 'function') {
            // charts are recreated by their calculate functions; just destroy stale visuals
        }
    });
    // Re-run visible calculations to repaint charts with new palette.
    const shootVisible = document.getElementById('shooting-results')?.style.display !== 'none';
    const shootCompareVisible = document.getElementById('shooting-compare-results')?.style.display !== 'none';
    const fightVisible = document.getElementById('fighting-results')?.style.display !== 'none';
    if (shootVisible && typeof window.calculateShooting === 'function') window.calculateShooting();
    if (shootCompareVisible && typeof window.calculateShooting === 'function') window.calculateShooting();
    if (fightVisible && typeof window.calculateFight === 'function') window.calculateFight();
}

const THEME_LOGOS = {
    default: 'assets/logos/imperium.svg',
    imperium: 'assets/logos/imperium.svg',
    'space-marines': 'assets/logos/space-marines.svg',
    mechanicus: 'assets/logos/mechanicus.svg',
    sororitas: 'assets/logos/sororitas.svg',
    'astra-militarum': 'assets/logos/astra-militarum.svg',
    chaos: 'assets/logos/chaos.svg',
    'death-guard': 'assets/logos/death-guard.svg',
    aeldari: 'assets/logos/aeldari.svg',
    drukhari: 'assets/logos/drukhari.svg',
    orks: 'assets/logos/orks.svg',
    tyranids: 'assets/logos/tyranids.svg',
    necrons: 'assets/logos/necrons.svg',
    tau: 'assets/logos/tau.svg',
    votann: 'assets/logos/votann.svg'
};

function applyLogo(el, url) {
    if (!el) return;
    const value = `url("${url}")`;
    el.style.maskImage = value;
    el.style.webkitMaskImage = value;
    el.style.maskSize = 'contain';
    el.style.webkitMaskSize = 'contain';
    el.style.maskRepeat = 'no-repeat';
    el.style.webkitMaskRepeat = 'no-repeat';
    el.style.maskPosition = 'center';
    el.style.webkitMaskPosition = 'center';
    el.style.backgroundColor = 'currentColor';
}

function applyTheme(theme, persist = true) {
    const value = theme && theme !== 'default' ? theme : 'default';
    if (value === 'default') {
        delete document.documentElement.dataset.theme;
        delete document.body.dataset.theme;
    } else {
        document.documentElement.dataset.theme = value;
        document.body.dataset.theme = value;
    }
    const select = document.getElementById('theme-select');
    if (select && select.value !== value) select.value = value;
    document.querySelectorAll('.theme-option[data-theme]').forEach(btn => {
        const selected = btn.dataset.theme === value;
        btn.classList.toggle('selected', selected);
        btn.setAttribute('aria-selected', selected ? 'true' : 'false');
    });
    const logoUrl = THEME_LOGOS[value] || THEME_LOGOS.default;
    applyLogo(document.getElementById('theme-emblem'), logoUrl);
    applyLogo(document.getElementById('theme-emblem-watermark'), logoUrl);
    applyChartDefaults();
    if (persist) localStorage.setItem(THEME_KEY, value);
    refreshCharts();
}

function themeForTeam(team) {
    if (!team) return null;
    return TEAM_THEME_MAP[team.faction] || null;
}

function initTheme() {
    const select = document.getElementById('theme-select');
    const toggle = document.getElementById('theme-toggle');
    const popup = document.getElementById('theme-popup');
    const menu = popup?.querySelector('.theme-menu');
    const saved = document.documentElement.dataset.theme || localStorage.getItem(THEME_KEY) || 'default';
    applyTheme(saved, false);
    if (select) {
        select.addEventListener('change', (e) => applyTheme(e.target.value, true));
    }
    if (toggle && popup && menu) {
        const closeMenu = () => {
            popup.hidden = true;
            toggle.setAttribute('aria-expanded', 'false');
        };
        const openMenu = () => {
            popup.hidden = false;
            toggle.setAttribute('aria-expanded', 'true');
            const current = document.documentElement.dataset.theme || 'default';
            (menu.querySelector(`[data-theme="${CSS.escape(current)}"]`) || menu.querySelector('.theme-option'))?.focus();
        };
        toggle.addEventListener('click', (e) => {
            e.stopPropagation();
            if (popup.hidden) openMenu(); else closeMenu();
        });
        popup.addEventListener('click', (e) => {
            if (e.target.closest('[data-theme-close]')) { closeMenu(); toggle.focus(); return; }
            const btn = e.target.closest('.theme-option[data-theme]');
            if (!btn) return;
            applyTheme(btn.dataset.theme, true);
            closeMenu();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !popup.hidden) { closeMenu(); toggle.focus(); }
        });
    }

    // Auto-apply when a team is selected, unless user picked manually after this point? 
    // Keep it simple: only auto-switch if theme is still default/saved default not manually locked.
    // We'll auto-switch on team selection but user can override via selector (which persists).
    const teamSelectIds = ['shoot-team', 'fight-team1', 'fight-team2', 'teamref-team', 'ref-team-a', 'ref-team-b'];
    const maybeAutoTheme = () => {
        const current = localStorage.getItem(THEME_KEY) || 'default';
        if (current !== 'default') return;
        for (const id of teamSelectIds) {
            const el = document.getElementById(id);
            const idx = el?.value;
            const team = idx !== '' && idx != null ? window.appState.KT_DATA?.teams?.[idx] : null;
            const mapped = themeForTeam(team);
            if (mapped) { applyTheme(mapped, false); return; }
        }
    };
    teamSelectIds.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', maybeAutoTheme);
    });
    maybeAutoTheme();
}

async function initApp() {
    await loadTeamData();
    window.appState.KT_DATA = getTeamData();

    populateTeams(window.appState.KT_DATA);
    initTheme();

    initRuleTooltips();
    initShooting();
    initFighting();

    window.updateCalculateButtonStates = updateCalculateButtonStates;
    document.addEventListener('change', updateCalculateButtonStates);
    document.addEventListener('input', updateCalculateButtonStates);
    window.updateCalculateButtonStates();
}

window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => initApp().catch(console.error), 100);
});

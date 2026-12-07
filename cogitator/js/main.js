import { loadTeamData, getTeamData } from './data.js';
import { populateTeams, updateCalculateButtonStates } from './app.js';
import { initRuleTooltips } from './rules.js';
import { init as initShooting } from './tabs/shooting.js';
import { init as initFighting } from './tabs/fighting.js';

window.appState = { KT_DATA: null };

if (window.Chart) {
    window.Chart.defaults.color = '#c2b8a2';
    window.Chart.defaults.borderColor = '#2a342a';
    window.Chart.defaults.font.family = '"Cascadia Code", Consolas, "Courier New", monospace';
}

async function initApp() {
    await loadTeamData();
    window.appState.KT_DATA = getTeamData();

    populateTeams(window.appState.KT_DATA);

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
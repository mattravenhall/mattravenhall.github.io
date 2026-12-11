import { ProbabilityEngine } from '../engine.js';
import {
    collectContextRules,
    formatRuleBadges,
    formatRuleLabel
} from '../rules.js';

export function init() {
    window.calculateShooting = calculateShooting;
    document.getElementById('shoot-calculate-btn').addEventListener('click', calculateShooting);
}

function calculateShooting() {
    const mode = document.getElementById('shoot-mode').value;
    if (mode === 'compare') {
        calculateShootingComparison();
    } else {
        calculateShootingSingle();
    }
}

function getWeaponFromInputs() {
    const inherentRules = document.getElementById('shoot-weapon-rules').dataset.rules || '';
    const contextRules = collectContextRules('shoot-context-rules');
    return {
        atk: parseInt(document.getElementById('shoot-atk').value),
        hit: parseInt(document.getElementById('shoot-hit').value),
        normalDmg: parseInt(document.getElementById('shoot-normal-dmg').value),
        critDmg: parseInt(document.getElementById('shoot-crit-dmg').value),
        rules: [inherentRules, contextRules].filter(Boolean).join(', ')
    };
}

function getTargetState() {
    return {
        defValue: parseInt(document.getElementById('shoot-def').value),
        wounds: parseInt(document.getElementById('shoot-wounds').value),
        cover: document.getElementById('shoot-cover').checked
    };
}

function calculateShootingSingle() {
    document.getElementById('shooting-compare-results').style.display = 'none';
    const weapon = getWeaponFromInputs();
    const { defValue, wounds, cover } = getTargetState();

    if ([weapon.atk, weapon.hit, weapon.normalDmg, weapon.critDmg, defValue, wounds]
        .some(value => Number.isNaN(value))) {
        return;
    }

    const analysis = ProbabilityEngine.getShootingAnalysis(weapon, defValue, cover);
    const hitsDist = analysis.hitDistribution;

    let anyHit = 0;
    let anyCrit = 0;
    let totalNormal = 0;
    let totalCrit = 0;
    const hitsData = [];

    for (const key in hitsDist) {
        const h = hitsDist[key];
        const damage = h.normal * weapon.normalDmg + h.crit * weapon.critDmg;
        hitsData.push({ ...h, damage });

        if (h.normal > 0 || h.crit > 0) anyHit += h.prob;
        if (h.crit > 0) anyCrit += h.prob;
        totalNormal += h.normal * h.prob;
        totalCrit += h.crit * h.prob;
    }

    hitsData.sort((a, b) => {
        if (a.damage !== b.damage) return a.damage - b.damage;
        if (a.normal !== b.normal) return a.normal - b.normal;
        return a.crit - b.crit;
    });

    let cumulative = 0;
    const sortedHits = [];
    for (let i = 0; i < hitsData.length; i++) {
        const h = hitsData[i];
        cumulative += h.prob;
        sortedHits.push({ ...h, cumulative });
    }

    document.getElementById('shoot-any-hit').textContent = (anyHit * 100).toFixed(1) + '%';
    document.getElementById('shoot-any-crit').textContent = (anyCrit * 100).toFixed(1) + '%';
    document.getElementById('shoot-avg-normal').textContent = (totalNormal).toFixed(2);
    document.getElementById('shoot-avg-crit').textContent = (totalCrit).toFixed(2);

    const hitsTbody = document.querySelector('#shooting-hits-table tbody');
    hitsTbody.innerHTML = '';
    sortedHits.forEach(h => {
        const row = hitsTbody.insertRow();
        row.insertCell().textContent = h.normal;
        row.insertCell().textContent = h.crit;
        row.insertCell().textContent = h.damage;
        row.insertCell().textContent = (h.prob * 100).toFixed(2) + '%';
        row.insertCell().textContent = (h.cumulative * 100).toFixed(1) + '%';
    });

    const hitsLabels = sortedHits.map(h => `${h.normal}N/${h.crit}C`);
    const hitsDataBars = sortedHits.map(h => (h.prob * 100).toFixed(1));
    const hitsCumulLine = sortedHits.map(h => (h.cumulative * 100));

    document.getElementById('shooting-results').style.display = 'block';

    if (window.Chart) {
        if (window.shootingHitsChart) window.shootingHitsChart.destroy();
        const hitsCtx = document.getElementById('shooting-hits-chart').getContext('2d');
        const palette = window.getChartPalette ? window.getChartPalette() : {};
        window.shootingHitsChart = new window.Chart(hitsCtx, {
            type: 'bar',
            data: {
                labels: hitsLabels,
                datasets: [{
                    label: 'Probability',
                    data: hitsDataBars,
                    backgroundColor: palette.chart2 || '#8be9a2',
                    yAxisID: 'y'
                }, {
                    type: 'line',
                    label: 'At Least',
                    data: hitsCumulLine,
                    borderColor: palette.chart1 || '#ff7a45',
                    borderWidth: 2,
                    pointRadius: 0,
                    tension: 0.1,
                    yAxisID: 'y'
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: { beginAtZero: true, max: 100, title: { display: true, text: '%', color: palette.chartText } , ticks: { color: palette.chartText }, grid: { color: palette.chartGrid } },
                    x: { ticks: { color: palette.chartText }, grid: { color: palette.chartGrid } }
                },
                plugins: { legend: { labels: { color: palette.chartText } } }
            }
        });
    }

    const distribution = analysis.damageDistribution;

    let killProb = 0;
    for (const dmg in distribution) {
        if (dmg >= wounds) killProb += distribution[dmg];
    }

    document.getElementById('shoot-min-dmg').textContent = analysis.minDamage.toFixed(1);
    document.getElementById('shoot-max-dmg').textContent = analysis.maxDamage.toFixed(1);
    document.getElementById('shoot-expected-dmg').textContent = analysis.expectedDamage.toFixed(2);
    document.getElementById('shoot-kill-prob').textContent = (killProb * 100).toFixed(1) + '%';

    const sortedDmg = Object.keys(distribution).map(Number).sort((a, b) => a - b);
    let cumulDmg = 0;
    const tbody = document.querySelector('#shooting-table tbody');
    tbody.innerHTML = '';
    sortedDmg.forEach(dmg => {
        cumulDmg += distribution[dmg];
        const row = tbody.insertRow();
        row.insertCell().textContent = dmg;
        row.insertCell().textContent = (distribution[dmg] * 100).toFixed(2) + '%';
        row.insertCell().textContent = (cumulDmg * 100).toFixed(1) + '%';
    });

    renderDevastating(analysis);
    renderKeywordImpact(weapon, defValue, cover, analysis);

    if (window.Chart) {
        if (window.shootingChart) window.shootingChart.destroy();
        const hasDevastating = analysis.devastating.value > 0;
        const devastatingOutcomes = analysis.devastatingOutcomeDistribution || {};
        const damageKeys = [...new Set([
            ...Object.keys(distribution),
            ...Object.keys(devastatingOutcomes)
        ].map(Number))].sort((a, b) => a - b);
        const totalData = damageKeys.map(d => (distribution[d] || 0) * 100);
        let datasets;

        if (hasDevastating) {
            const devastatingData = damageKeys.map(d => (devastatingOutcomes[d] || 0) * 100);
            datasets = [{
                label: 'No devastating bonus',
                data: damageKeys.map((d, i) => Math.max(0, totalData[i] - devastatingData[i])),
                backgroundColor: palette.chart4 || '#6f7f70',
                borderColor: palette.chart6 || '#9aa69b',
                borderWidth: 1,
                stack: 'damage'
            }, {
                label: 'Devastating bonus',
                data: devastatingData,
                backgroundColor: palette.chart1 || '#ff7a45',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'damage'
            }];
        } else {
            datasets = [{
                label: 'Probability (%)',
                data: totalData,
                backgroundColor: palette.chart1 || '#ff7a45',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'damage'
            }];
        }

        const ctx = document.getElementById('shooting-chart').getContext('2d');
        window.shootingChart = new window.Chart(ctx, {
            type: 'bar',
            data: {
                labels: damageKeys,
                datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: hasDevastating, labels: { color: palette.chartText || '#c2b8a2' } },
                    title: {
                        display: true,
                        text: hasDevastating ? 'Damage Distribution: Devastating Impact' : 'Damage Distribution',
                        color: palette.chartTitle || '#eee7d4'
                    },
                    tooltip: {
                        callbacks: {
                            label: context => `${context.dataset.label}: ${context.parsed.y.toFixed(1)}%`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: hasDevastating,
                        title: { display: true, text: 'Damage', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    },
                    y: {
                        stacked: hasDevastating,
                        title: { display: true, text: 'Probability (%)', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    }
                }
            }
        });
    }

}

function formatSigned(value) {
    const rounded = Math.abs(value) < 0.005 ? 0 : value;
    const sign = rounded > 0 ? '+' : '';
    return `${sign}${rounded.toFixed(2)}`;
}

function setDelta(cell, value) {
    cell.textContent = formatSigned(value);
    cell.className = value > 0.005 ? 'impact-positive' : value < -0.005 ? 'impact-negative' : 'impact-neutral';
}

function renderDevastating(analysis) {
    const section = document.getElementById('shoot-devastating-section');
    const dev = analysis.devastating;
    const active = dev && dev.value > 0;
    section.hidden = !active;
    if (!active) return;

    document.getElementById('shoot-dev-avg').textContent = dev.expectedDamage.toFixed(2);
    document.getElementById('shoot-dev-chance').textContent = (dev.chance * 100).toFixed(1) + '%';
    document.getElementById('shoot-dev-typical').textContent = dev.modeDamage.toFixed(0);
    document.getElementById('shoot-dev-max').textContent = dev.maxDamage.toFixed(0);

    const entries = Object.entries(dev.distribution)
        .map(([damage, probability]) => [Number(damage), probability])
        .sort((a, b) => a[0] - b[0]);
    let cumulative = 0;
    const tbody = document.querySelector('#shooting-devastating-table tbody');
    tbody.innerHTML = '';
    entries.forEach(([damage, probability]) => {
        cumulative += probability;
        const row = tbody.insertRow();
        row.insertCell().textContent = damage;
        row.insertCell().textContent = (probability * 100).toFixed(2) + '%';
        row.insertCell().textContent = (cumulative * 100).toFixed(1) + '%';
    });
}

function renderKeywordImpact(weapon, defValue, cover, analysis) {
    const section = document.getElementById('shoot-keyword-impact-section');
    const impacts = ProbabilityEngine.getShootingKeywordImpacts(weapon, defValue, cover, analysis);
    section.hidden = impacts.length === 0;
    if (impacts.length === 0) return;

    const tbody = document.querySelector('#shoot-keyword-impact-table tbody');
    tbody.innerHTML = '';
    impacts.forEach(impact => {
        const row = tbody.insertRow();
        const keywordCell = row.insertCell();
        keywordCell.innerHTML = `<div class="rule-badges">${formatRuleBadges(formatRuleLabel(impact.key, impact.value), '—')}</div>`;
        setDelta(row.insertCell(), impact.expectedDamageDelta);
        setDelta(row.insertCell(), impact.expectedNormalDelta);
        setDelta(row.insertCell(), impact.expectedCritDelta);
        setDelta(row.insertCell(), impact.expectedDefNormalDelta);
    });
}

function getSelectedWeapon(index) {
    const { KT_DATA } = window.appState;
    const teamIdx = document.getElementById('shoot-team').value;
    const opIdx = document.getElementById('shoot-operative').value;
    const weaponIdx = document.getElementById(index === 1 ? 'shoot-weapon' : 'shoot-weapon2').value;
    if (teamIdx === '' || opIdx === '' || weaponIdx === '') return null;
    return KT_DATA.teams[teamIdx].operatives[opIdx].weapons[weaponIdx] || null;
}

function calculateShootingComparison() {
    document.getElementById('shooting-results').style.display = 'none';
    const { defValue, wounds, cover } = getTargetState();
    const contextRules = collectContextRules('shoot-context-rules');
    const base1 = getSelectedWeapon(1);
    const base2 = getSelectedWeapon(2);
    if (!base1 || !base2 || [defValue, wounds].some(Number.isNaN)) return;

    const weapon1 = {
        atk: base1.atk, hit: base1.hit, normalDmg: base1.normalDmg, critDmg: base1.critDmg,
        rules: [base1.rules, contextRules].filter(Boolean).join(', ')
    };
    const weapon2 = {
        atk: base2.atk, hit: base2.hit, normalDmg: base2.normalDmg, critDmg: base2.critDmg,
        rules: [base2.rules, contextRules].filter(Boolean).join(', ')
    };

    const analysis1 = ProbabilityEngine.getShootingAnalysis(weapon1, defValue, cover);
    const analysis2 = ProbabilityEngine.getShootingAnalysis(weapon2, defValue, cover);
    const killProb = analysis => Object.entries(analysis.damageDistribution)
        .reduce((sum, [dmg, prob]) => sum + (Number(dmg) >= wounds ? prob : 0), 0);

    document.getElementById('shoot-compare-avg1').textContent = analysis1.expectedDamage.toFixed(2);
    document.getElementById('shoot-compare-kill1').textContent = (killProb(analysis1) * 100).toFixed(1) + '%';
    document.getElementById('shoot-compare-avg2').textContent = analysis2.expectedDamage.toFixed(2);
    document.getElementById('shoot-compare-kill2').textContent = (killProb(analysis2) * 100).toFixed(1) + '%';

    const summary = document.querySelector('#shoot-compare-summary-table tbody');
    summary.innerHTML = '';
    [
        ['A', base1, analysis1, document.getElementById('shoot-weapon').selectedOptions[0]?.textContent || base1.name],
        ['B', base2, analysis2, document.getElementById('shoot-weapon2').selectedOptions[0]?.textContent || base2.name]
    ].forEach(([slot, weapon, analysis, name]) => {
        const row = summary.insertRow();
        row.insertCell().textContent = slot;
        row.insertCell().textContent = name;
        row.insertCell().textContent = weapon.atk;
        row.insertCell().textContent = `${weapon.hit}+`;
        row.insertCell().textContent = `${weapon.normalDmg}/${weapon.critDmg}`;
        row.insertCell().textContent = analysis.expectedDamage.toFixed(2);
        row.insertCell().textContent = (killProb(analysis) * 100).toFixed(1) + '%';
        row.insertCell().textContent = analysis.devastating.expectedDamage.toFixed(2);
        const keywordCell = row.insertCell();
        keywordCell.innerHTML = `<div class="rule-badges">${formatRuleBadges(weapon.rules, '—')}</div>`;
    });

    const dist1 = analysis1.damageDistribution || {};
    const dist2 = analysis2.damageDistribution || {};
    const damageKeys = [...new Set([...Object.keys(dist1), ...Object.keys(dist2)].map(Number))].sort((a, b) => a - b);
    let cumul1 = 0;
    let cumul2 = 0;
    const tbody = document.querySelector('#shoot-compare-distribution-table tbody');
    tbody.innerHTML = '';
    damageKeys.forEach(damage => {
        const p1 = dist1[damage] || 0;
        const p2 = dist2[damage] || 0;
        cumul1 += p1;
        cumul2 += p2;
        const row = tbody.insertRow();
        row.insertCell().textContent = damage;
        row.insertCell().textContent = (p1 * 100).toFixed(2) + '%';
        row.insertCell().textContent = (cumul1 * 100).toFixed(1) + '%';
        row.insertCell().textContent = (p2 * 100).toFixed(2) + '%';
        row.insertCell().textContent = (cumul2 * 100).toFixed(1) + '%';
    });

    document.getElementById('shooting-compare-results').style.display = 'block';

    if (window.Chart) {
        if (window.shootingCompareChart) window.shootingCompareChart.destroy();
        const dev1 = analysis1.devastatingOutcomeDistribution || {};
        const dev2 = analysis2.devastatingOutcomeDistribution || {};
        const total1 = damageKeys.map(d => (dist1[d] || 0) * 100);
        const total2 = damageKeys.map(d => (dist2[d] || 0) * 100);
        const dev1Data = damageKeys.map(d => (dev1[d] || 0) * 100);
        const dev2Data = damageKeys.map(d => (dev2[d] || 0) * 100);
        const hasDev = analysis1.devastating.value > 0 || analysis2.devastating.value > 0;

        const datasets = hasDev ? [
            {
                label: 'A: no devastating bonus',
                data: damageKeys.map((_, i) => Math.max(0, total1[i] - dev1Data[i])),
                backgroundColor: palette.chart6 || '#8b6f55',
                borderColor: palette.chart3 || '#c89b6d',
                borderWidth: 1,
                stack: 'A'
            },
            {
                label: 'A: devastating bonus',
                data: dev1Data,
                backgroundColor: palette.chart5 || '#d35d2f',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'A'
            },
            {
                label: 'B: no devastating bonus',
                data: damageKeys.map((_, i) => Math.max(0, total2[i] - dev2Data[i])),
                backgroundColor: palette.chart4 || '#5f7464',
                borderColor: palette.chartText || '#9aa69b',
                borderWidth: 1,
                stack: 'B'
            },
            {
                label: 'B: devastating bonus',
                data: dev2Data,
                backgroundColor: palette.chart1 || '#ff7a45',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'B'
            }
        ] : [
            {
                label: 'Weapon A',
                data: total1,
                backgroundColor: palette.chart5 || '#d35d2f',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'A'
            },
            {
                label: 'Weapon B',
                data: total2,
                backgroundColor: palette.chart2 || '#8be9a2',
                borderColor: palette.chartText || '#c8ffd4',
                borderWidth: 1,
                stack: 'B'
            }
        ];

        const ctx = document.getElementById('shooting-compare-chart').getContext('2d');
        window.shootingCompareChart = new window.Chart(ctx, {
            type: 'bar',
            data: { labels: damageKeys, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, labels: { color: palette.chartText || '#c2b8a2' } },
                    title: {
                        display: true,
                        text: hasDev ? 'Damage Distribution Comparison (stacked by devastating)' : 'Damage Distribution Comparison',
                        color: palette.chartTitle || '#eee7d4'
                    },
                    tooltip: {
                        callbacks: {
                            label: context => `${context.dataset.label}: ${context.parsed.y.toFixed(1)}%`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        title: { display: true, text: 'Damage', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    },
                    y: {
                        stacked: true,
                        title: { display: true, text: 'Probability (%)', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    }
                }
            }
        });
    }
}

export default { init };
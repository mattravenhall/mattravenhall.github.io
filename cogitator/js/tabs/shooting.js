import { ProbabilityEngine } from '../engine.js';
import {
    collectContextRules,
    formatRuleBadges,
    formatRuleLabel
} from '../rules.js';

let lastSingle = null;
let lastCompare = null;

export function init() {
    window.calculateShooting = calculateShooting;
    document.getElementById('shoot-calculate-btn').addEventListener('click', calculateShooting);
    document.getElementById('shoot-chart-view').addEventListener('change', () => { if (lastSingle) renderSingleDamageChart(lastSingle); });
    document.getElementById('shoot-compare-chart-view').addEventListener('change', () => { if (lastCompare) renderCompareChart(lastCompare); });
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
    const attackerRules = collectContextRules('shoot-context-rules');
    const targetRules = collectContextRules('shoot-target-context-rules');
    return {
        atk: parseInt(document.getElementById('shoot-atk').value),
        hit: parseInt(document.getElementById('shoot-hit').value),
        normalDmg: parseInt(document.getElementById('shoot-normal-dmg').value),
        critDmg: parseInt(document.getElementById('shoot-crit-dmg').value),
        rules: [inherentRules, attackerRules, targetRules].filter(Boolean).join(', ')
    };
}

function getTargetState() {
    return {
        defValue: parseInt(document.getElementById('shoot-def').value),
        wounds: parseInt(document.getElementById('shoot-wounds').value),
        cover: document.getElementById('shoot-cover').checked
    };
}

function pct(value) {
    return (value * 100).toFixed(2) + '%';
}

function pct1(value) {
    return (value * 100).toFixed(1) + '%';
}

function atLeastProb(distribution, threshold) {
    let total = 0;
    for (const [value, prob] of Object.entries(distribution)) {
        if (Number(value) >= threshold) total += prob;
    }
    return total;
}

function medianOfDistribution(distribution) {
    const entries = Object.entries(distribution)
        .map(([value, prob]) => [Number(value), prob])
        .sort((a, b) => a[0] - b[0]);
    let cumulative = 0;
    for (const [value, prob] of entries) {
        cumulative += prob;
        if (cumulative >= 0.5) return value;
    }
    return entries.length ? entries[entries.length - 1][0] : 0;
}

function modeOfDistribution(distribution) {
    let bestValue = 0;
    let bestProb = -1;
    for (const [value, prob] of Object.entries(distribution)) {
        const numeric = Number(value);
        if (prob > bestProb || (prob === bestProb && numeric < bestValue)) {
            bestProb = prob;
            bestValue = numeric;
        }
    }
    return bestValue;
}

function survivalFromSorted(sortedValues, distribution) {
    let remaining = 1;
    return sortedValues.map(value => {
        const p = remaining;
        remaining -= (distribution[value] || 0);
        return p * 100;
    });
}

function buildDamageRows(distribution, wounds) {
    const sorted = Object.keys(distribution).map(Number).sort((a, b) => a - b);
    let cumulative = 0;
    const rows = sorted.map(dmg => {
        const prob = distribution[dmg] || 0;
        cumulative += prob;
        const atLeast = 1 - (cumulative - prob);
        return { dmg, prob, cumulative, atLeast };
    });
    const significant = rows.filter(r => r.prob >= 0.001 || r.dmg === 0 || r.dmg === wounds || r.dmg === wounds - 1);
    return { rows, significant };
}

function renderDamageTable(tbody, rows, wounds) {
    tbody.innerHTML = '';
    let hidden = 0;
    const flushHidden = () => {
        if (!hidden) return;
        const row = tbody.insertRow();
        row.className = 'muted-row';
        const cell = row.insertCell();
        cell.colSpan = 4;
        cell.textContent = `… ${hidden} low-probability rows hidden`;
        hidden = 0;
    };
    rows.forEach(r => {
        const show = r.prob >= 0.001 || r.dmg === 0 || r.dmg === wounds || r.dmg === wounds - 1 || (r.atLeast >= 0.001 && r.atLeast <= 0.999);
        if (!show) { hidden++; return; }
        flushHidden();
        const row = tbody.insertRow();
        if (r.dmg === wounds) row.className = 'threshold-row';
        row.insertCell().textContent = r.dmg;
        row.insertCell().textContent = pct(r.prob);
        row.insertCell().textContent = pct1(r.atLeast);
        row.insertCell().textContent = pct1(r.cumulative);
    });
    flushHidden();
}

function makeThresholdPlugin(threshold, label, color) {
    return {
        id: `threshold-${Math.random().toString(36).slice(2)}`,
        afterDraw(chart) {
            if (threshold == null || Number.isNaN(threshold)) return;
            const xScale = chart.scales.x;
            const yScale = chart.scales.y;
            if (!xScale || !yScale) return;
            const labels = chart.data.labels.map(Number);
            const idx = labels.indexOf(Number(threshold));
            if (idx < 0) return;
            const x = xScale.getPixelForValue(idx);
            const { ctx } = chart;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.beginPath();
            ctx.moveTo(x, yScale.top);
            ctx.lineTo(x, yScale.bottom);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = color;
            ctx.font = '11px "Cascadia Code", Consolas, monospace';
            ctx.textAlign = 'left';
            ctx.fillText(label, Math.min(x + 4, chart.chartArea.right - 40), yScale.top + 12);
            ctx.restore();
        }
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
    let remaining = 1;
    const sortedHits = [];
    for (let i = 0; i < hitsData.length; i++) {
        const h = hitsData[i];
        cumulative += h.prob;
        const atLeast = remaining;
        remaining -= h.prob;
        sortedHits.push({ ...h, cumulative, atLeast });
    }

    document.getElementById('shoot-any-hit').textContent = pct1(anyHit);
    document.getElementById('shoot-any-crit').textContent = pct1(anyCrit);
    document.getElementById('shoot-avg-normal').textContent = (totalNormal).toFixed(2);
    document.getElementById('shoot-avg-crit').textContent = (totalCrit).toFixed(2);

    const hitsTbody = document.querySelector('#shooting-hits-table tbody');
    hitsTbody.innerHTML = '';
    sortedHits.forEach(h => {
        const row = hitsTbody.insertRow();
        row.insertCell().textContent = h.normal;
        row.insertCell().textContent = h.crit;
        row.insertCell().textContent = h.damage;
        row.insertCell().textContent = pct(h.prob);
        row.insertCell().textContent = pct1(h.atLeast);
    });

    const hitsLabels = sortedHits.map(h => `${h.normal}N/${h.crit}C`);
    const hitsDataBars = sortedHits.map(h => (h.prob * 100).toFixed(1));
    const hitsAtLeastLine = sortedHits.map(h => (h.atLeast * 100));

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
                    label: 'P(≥ this row)',
                    data: hitsAtLeastLine,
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
                plugins: {
                    legend: { labels: { color: palette.chartText } },
                    tooltip: { callbacks: { label: ctx => `${ctx.dataset.label}: ${Number(ctx.parsed.y).toFixed(2)}%` } }
                }
            }
        });
    }

    const distribution = analysis.damageDistribution;

    let killProb = 0;
    let expectedRemaining = 0;
    for (const [dmg, prob] of Object.entries(distribution)) {
        const d = Number(dmg);
        if (d >= wounds) killProb += prob;
        expectedRemaining += Math.max(0, wounds - d) * prob;
    }

    document.getElementById('shoot-min-dmg').textContent = analysis.minDamage.toFixed(1);
    document.getElementById('shoot-max-dmg').textContent = analysis.maxDamage.toFixed(1);
    document.getElementById('shoot-expected-dmg').textContent = analysis.expectedDamage.toFixed(2);
    document.getElementById('shoot-kill-prob').textContent = pct1(killProb);
    document.getElementById('shoot-median-mode').textContent = `${medianOfDistribution(distribution)} / ${modeOfDistribution(distribution)}`;
    document.getElementById('shoot-dmg1-prob').textContent = pct1(atLeastProb(distribution, 1));
    document.getElementById('shoot-remaining-wounds').textContent = expectedRemaining.toFixed(2);

    const { rows } = buildDamageRows(distribution, wounds);
    const tbody = document.querySelector('#shooting-table tbody');
    renderDamageTable(tbody, rows, wounds);

    renderDevastating(analysis);
    renderKeywordImpact(weapon, defValue, cover, analysis);

    lastSingle = { analysis, distribution, wounds };
    renderSingleDamageChart(lastSingle);
}

function renderSingleDamageChart(state) {
    if (!window.Chart) return;
    const { analysis, distribution, wounds } = state;
    const view = document.getElementById('shoot-chart-view')?.value || 'both';
    if (window.shootingChart) window.shootingChart.destroy();
    const palette = window.getChartPalette ? window.getChartPalette() : {};
    const hasDevastating = analysis.devastating.value > 0;
    const devastatingOutcomes = analysis.devastatingOutcomeDistribution || {};
    const damageKeys = [...new Set([
        ...Object.keys(distribution),
        ...Object.keys(devastatingOutcomes)
    ].map(Number))].sort((a, b) => a - b);
    const totalData = damageKeys.map(d => (distribution[d] || 0) * 100);
    const atLeastLine = survivalFromSorted(damageKeys, distribution);
    const showBars = view !== 'cumulative';
    const showLine = view !== 'probability';
    const barAxis = showLine ? 'y1' : 'y';
    let datasets = [];

    if (showBars) {
        if (hasDevastating) {
            const devastatingData = damageKeys.map(d => (devastatingOutcomes[d] || 0) * 100);
            datasets.push({
                label: 'No devastating bonus',
                data: damageKeys.map((d, i) => Math.max(0, totalData[i] - devastatingData[i])),
                backgroundColor: palette.chart4 || '#6f7f70',
                borderColor: palette.chart6 || '#9aa69b',
                borderWidth: 1,
                stack: 'damage',
                yAxisID: barAxis
            }, {
                label: 'Devastating bonus',
                data: devastatingData,
                backgroundColor: palette.chart1 || '#ff7a45',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'damage',
                yAxisID: barAxis
            });
        } else {
            datasets.push({
                label: 'Probability (%)',
                data: totalData,
                backgroundColor: palette.chart1 || '#ff7a45',
                borderColor: palette.chart3 || '#ffd166',
                borderWidth: 1,
                stack: 'damage',
                yAxisID: barAxis
            });
        }
    }
    if (showLine) {
        datasets.push({
            type: 'line',
            label: 'P(≥ damage)',
            data: atLeastLine,
            borderColor: palette.chart3 || '#d8b25a',
            backgroundColor: 'transparent',
            borderWidth: 2,
            pointRadius: 0,
            tension: 0.1,
            yAxisID: 'y'
        });
    }

    const scales = {
        x: {
            stacked: showBars && hasDevastating,
            title: { display: true, text: 'Damage', color: palette.chartText || '#c2b8a2' },
            ticks: { color: palette.chartText || '#c2b8a2' },
            grid: { color: palette.chartGrid || '#2a342a' }
        },
        y: {
            beginAtZero: true,
            max: 100,
            position: 'left',
            stacked: showBars && !showLine && hasDevastating,
            title: { display: true, text: showLine ? 'Cumulative P(≥ damage) (%)' : 'Probability (%)', color: palette.chartText || '#c2b8a2' },
            ticks: { color: palette.chartText || '#c2b8a2' },
            grid: { color: palette.chartGrid || '#2a342a' }
        }
    };
    if (showBars && showLine) {
        scales.y1 = {
            beginAtZero: true,
            position: 'right',
            stacked: hasDevastating,
            title: { display: true, text: 'Probability (%)', color: palette.chartText || '#c2b8a2' },
            ticks: { color: palette.chartText || '#c2b8a2' },
            grid: { drawOnChartArea: false }
        };
    }

    const ctx = document.getElementById('shooting-chart').getContext('2d');
    window.shootingChart = new window.Chart(ctx, {
        type: 'bar',
        data: { labels: damageKeys, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, labels: { color: palette.chartText || '#c2b8a2' } },
                title: {
                    display: true,
                    text: hasDevastating ? 'Damage Distribution: Devastating Impact' : 'Damage Distribution',
                    color: palette.chartTitle || '#eee7d4'
                },
                tooltip: { callbacks: { label: context => `${context.dataset.label}: ${context.parsed.y.toFixed(2)}%` } }
            },
            scales
        },
        plugins: [makeThresholdPlugin(wounds, `Wounds ${wounds}`, palette.chart1 || '#ff7a45')]
    });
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
    const attackerRules = collectContextRules('shoot-context-rules');
    const targetRules = collectContextRules('shoot-target-context-rules');
    const contextRules = [attackerRules, targetRules].filter(Boolean).join(', ');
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

    const k1 = killProb(analysis1);
    const k2 = killProb(analysis2);
    document.getElementById('shoot-compare-avg1').textContent = analysis1.expectedDamage.toFixed(2);
    document.getElementById('shoot-compare-kill1').textContent = pct1(k1);
    document.getElementById('shoot-compare-avg2').textContent = analysis2.expectedDamage.toFixed(2);
    document.getElementById('shoot-compare-kill2').textContent = pct1(k2);
    document.getElementById('shoot-compare-avg1').style.color = analysis1.expectedDamage > analysis2.expectedDamage + 0.005 ? 'var(--ok)' : analysis2.expectedDamage > analysis1.expectedDamage + 0.005 ? 'var(--danger)' : '';
    document.getElementById('shoot-compare-avg2').style.color = analysis2.expectedDamage > analysis1.expectedDamage + 0.005 ? 'var(--ok)' : analysis1.expectedDamage > analysis2.expectedDamage + 0.005 ? 'var(--danger)' : '';
    document.getElementById('shoot-compare-kill1').style.color = k1 > k2 + 0.0005 ? 'var(--ok)' : k2 > k1 + 0.0005 ? 'var(--danger)' : '';
    document.getElementById('shoot-compare-kill2').style.color = k2 > k1 + 0.0005 ? 'var(--ok)' : k1 > k2 + 0.0005 ? 'var(--danger)' : '';

    const summary = document.querySelector('#shoot-compare-summary-table tbody');
    summary.innerHTML = '';
    const rows = [
        ['A', base1, analysis1, document.getElementById('shoot-weapon').selectedOptions[0]?.textContent || base1.name],
        ['B', base2, analysis2, document.getElementById('shoot-weapon2').selectedOptions[0]?.textContent || base2.name]
    ];
    rows.forEach(([slot, weapon, analysis, name]) => {
        const row = summary.insertRow();
        const isWinner = (analysis.expectedDamage === Math.max(analysis1.expectedDamage, analysis2.expectedDamage) && Math.abs(analysis1.expectedDamage - analysis2.expectedDamage) > 0.005);
        if (isWinner) row.className = 'winner-row';
        row.insertCell().textContent = slot;
        row.insertCell().textContent = name;
        row.insertCell().textContent = weapon.atk;
        row.insertCell().textContent = `${weapon.hit}+`;
        row.insertCell().textContent = `${weapon.normalDmg}/${weapon.critDmg}`;
        row.insertCell().textContent = analysis.expectedDamage.toFixed(2);
        row.insertCell().textContent = `${medianOfDistribution(analysis.damageDistribution)} / ${modeOfDistribution(analysis.damageDistribution)}`;
        row.insertCell().textContent = pct1(killProb(analysis));
        row.insertCell().textContent = analysis.devastating.expectedDamage.toFixed(2);
        const keywordCell = row.insertCell();
        keywordCell.innerHTML = `<div class="rule-badges">${formatRuleBadges(weapon.rules, '—')}</div>`;
    });
    const deltaRow = summary.insertRow();
    deltaRow.className = 'muted-row';
    deltaRow.insertCell().textContent = 'Δ';
    deltaRow.insertCell().textContent = 'A - B';
    deltaRow.insertCell().textContent = (base1.atk - base2.atk) || '';
    deltaRow.insertCell().textContent = (base1.hit - base2.hit) ? `${base1.hit-base2.hit}` : '';
    deltaRow.insertCell().textContent = '';
    deltaRow.insertCell().textContent = (analysis1.expectedDamage - analysis2.expectedDamage).toFixed(2);
    deltaRow.insertCell().textContent = `${medianOfDistribution(analysis1.damageDistribution)-medianOfDistribution(analysis2.damageDistribution)} / ${modeOfDistribution(analysis1.damageDistribution)-modeOfDistribution(analysis2.damageDistribution)}`;
    deltaRow.insertCell().textContent = ((k1-k2)*100).toFixed(1) + 'pp';
    deltaRow.insertCell().textContent = (analysis1.devastating.expectedDamage - analysis2.devastating.expectedDamage).toFixed(2);
    deltaRow.insertCell().textContent = '';

    const dist1 = analysis1.damageDistribution || {};
    const dist2 = analysis2.damageDistribution || {};
    const damageKeys = [...new Set([...Object.keys(dist1), ...Object.keys(dist2)].map(Number))].sort((a, b) => a - b);
    let cumul1 = 0;
    let cumul2 = 0;
    const tbody = document.querySelector('#shoot-compare-distribution-table tbody');
    tbody.innerHTML = '';
    let hidden = 0;
    const flushHidden = () => {
        if (!hidden) return;
        const row = tbody.insertRow(); row.className='muted-row';
        const cell=row.insertCell(); cell.colSpan=5; cell.textContent=`… ${hidden} low-probability rows hidden`; hidden=0;
    };
    damageKeys.forEach(damage => {
        const p1 = dist1[damage] || 0;
        const p2 = dist2[damage] || 0;
        const atLeast1 = 1 - cumul1;
        const atLeast2 = 1 - cumul2;
        cumul1 += p1;
        cumul2 += p2;
        const show = p1>=0.001 || p2>=0.001 || damage===0 || damage===wounds || damage===wounds-1;
        if (!show) { hidden++; return; }
        flushHidden();
        const row = tbody.insertRow();
        if (damage === wounds) row.className='threshold-row';
        row.insertCell().textContent = damage;
        const c1=row.insertCell(); c1.textContent = pct(p1);
        const c2=row.insertCell(); c2.textContent = pct1(atLeast1);
        const c3=row.insertCell(); c3.textContent = pct(p2);
        const c4=row.insertCell(); c4.textContent = pct1(atLeast2);
        if (atLeast1 > atLeast2 + 0.001) { c2.className='impact-positive'; c4.className='impact-negative'; }
        else if (atLeast2 > atLeast1 + 0.001) { c4.className='impact-positive'; c2.className='impact-negative'; }
    });
    flushHidden();

    lastCompare = { damageKeys, dist1, dist2, analysis1, analysis2 };
    renderCompareChart(lastCompare);
    document.getElementById('shooting-compare-results').style.display = 'block';
}

function renderCompareChart(state) {
    if (!window.Chart) return;
    const { damageKeys, dist1, dist2, analysis1, analysis2 } = state;
    const view = document.getElementById('shoot-compare-chart-view')?.value || 'both';
    const palette = window.getChartPalette ? window.getChartPalette() : {};
    if (window.shootingCompareChart) window.shootingCompareChart.destroy();
    const dev1 = analysis1.devastatingOutcomeDistribution || {};
    const dev2 = analysis2.devastatingOutcomeDistribution || {};
    const total1 = damageKeys.map(d => (dist1[d] || 0) * 100);
    const total2 = damageKeys.map(d => (dist2[d] || 0) * 100);
    const dev1Data = damageKeys.map(d => (dev1[d] || 0) * 100);
    const dev2Data = damageKeys.map(d => (dev2[d] || 0) * 100);
    const hasDev = analysis1.devastating.value > 0 || analysis2.devastating.value > 0;
    const atLeast1 = survivalFromSorted(damageKeys, dist1);
    const atLeast2 = survivalFromSorted(damageKeys, dist2);
    const showBars = view !== 'cumulative';
    const showLine = view !== 'probability';
    const barAxis = showLine ? 'y1' : 'y';
    const datasets = [];

    if (showBars) {
        if (hasDev) {
            datasets.push(
                { label: 'A: no devastating bonus', data: damageKeys.map((_, i) => Math.max(0, total1[i] - dev1Data[i])), backgroundColor: palette.chart6 || '#8b6f55', borderColor: palette.chart3 || '#c89b6d', borderWidth: 1, stack: 'A', yAxisID: barAxis },
                { label: 'A: devastating bonus', data: dev1Data, backgroundColor: palette.chart5 || '#d35d2f', borderColor: palette.chart3 || '#ffd166', borderWidth: 1, stack: 'A', yAxisID: barAxis },
                { label: 'B: no devastating bonus', data: damageKeys.map((_, i) => Math.max(0, total2[i] - dev2Data[i])), backgroundColor: palette.chart4 || '#5f7464', borderColor: palette.chartText || '#9aa69b', borderWidth: 1, stack: 'B', yAxisID: barAxis },
                { label: 'B: devastating bonus', data: dev2Data, backgroundColor: palette.chart1 || '#ff7a45', borderColor: palette.chart3 || '#ffd166', borderWidth: 1, stack: 'B', yAxisID: barAxis }
            );
        } else {
            datasets.push(
                { label: 'Weapon A', data: total1, backgroundColor: palette.chart5 || '#d35d2f', borderColor: palette.chart3 || '#ffd166', borderWidth: 1, stack: 'A', yAxisID: barAxis },
                { label: 'Weapon B', data: total2, backgroundColor: palette.chart2 || '#8be9a2', borderColor: palette.chartText || '#c8ffd4', borderWidth: 1, stack: 'B', yAxisID: barAxis }
            );
        }
    }
    if (showLine) {
        datasets.push(
            { type:'line', label:'A P(≥ damage)', data: atLeast1, borderColor: palette.chart5 || '#d35d2f', borderWidth:2, pointRadius:0, tension:0.1, yAxisID:'y' },
            { type:'line', label:'B P(≥ damage)', data: atLeast2, borderColor: palette.chart2 || '#8be9a2', borderWidth:2, pointRadius:0, tension:0.1, yAxisID:'y' }
        );
    }

    const scales = {
        x: { stacked: showBars, title: { display: true, text: 'Damage', color: palette.chartText || '#c2b8a2' }, ticks: { color: palette.chartText || '#c2b8a2' }, grid: { color: palette.chartGrid || '#2a342a' } },
        y: {
            position: 'left',
            beginAtZero: true,
            max: 100,
            stacked: showBars && !showLine,
            title: { display: true, text: showLine ? 'Cumulative P(≥ damage) (%)' : 'Probability (%)', color: palette.chartText || '#c2b8a2' },
            ticks: { color: palette.chartText || '#c2b8a2' },
            grid: { color: palette.chartGrid || '#2a342a' }
        }
    };
    if (showBars && showLine) {
        scales.y1 = { position: 'right', stacked: true, beginAtZero: true, title: { display: true, text: 'Probability (%)', color: palette.chartText || '#c2b8a2' }, ticks: { color: palette.chartText || '#c2b8a2' }, grid: { drawOnChartArea: false } };
    }

    const ctx = document.getElementById('shooting-compare-chart').getContext('2d');
    window.shootingCompareChart = new window.Chart(ctx, {
        type: 'bar',
        data: { labels: damageKeys, datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, labels: { color: palette.chartText || '#c2b8a2' } },
                title: { display: true, text: hasDev ? 'Damage Distribution Comparison (stacked by devastating)' : 'Damage Distribution Comparison', color: palette.chartTitle || '#eee7d4' },
                tooltip: { callbacks: { label: context => `${context.dataset.label}: ${context.parsed.y.toFixed(1)}%` } }
            },
            scales
        }
    });
}

export default { init };
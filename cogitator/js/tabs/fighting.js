import { ProbabilityEngine, MockFightSimulator } from '../engine.js';
import {
    collectContextRules,
    formatRuleBadges,
    formatRuleLabel,
    getContextState,
    renderRuleBadges,
    setContextState
} from '../rules.js';

const MODE_INFO = {
    single: 'Resolve one fight action and view the damage distribution.',
    duel: 'Simulate repeated fight actions until one operative is incapacitated.'
};

export function init() {
    window.calculateFight = calculateFight;
    window.swapFightSides = swapFightSides;
    document.getElementById('fight-calculate-btn').addEventListener('click', calculateFight);
    document.getElementById('fight-swap-btn').addEventListener('click', swapFightSides);

    const mode = document.getElementById('fight-mode');
    mode.addEventListener('change', updateModeInfo);
    updateModeInfo();
}

function updateModeInfo() {
    const mode = document.getElementById('fight-mode').value;
    document.getElementById('fight-mode-info').textContent = MODE_INFO[mode];
    document.getElementById('fight-single-results').style.display = 'none';
    document.getElementById('fight-duel-results').style.display = 'none';
}

function getSide(side) {
    const inherentRules = document.getElementById(`fight-weapon-rules${side}`).dataset.rules || '';
    const contextRules = collectContextRules(`fight-context-rules${side}`);

    return {
        atk: parseInt(document.getElementById(`fight-atk${side}`).value),
        hit: parseInt(document.getElementById(`fight-hit${side}`).value),
        normalDmg: parseInt(document.getElementById(`fight-normal-dmg${side}`).value),
        critDmg: parseInt(document.getElementById(`fight-crit-dmg${side}`).value),
        rules: [inherentRules, contextRules].filter(Boolean).join(', ')
    };
}

function getStyle(side) {
    return document.getElementById(`fight-style${side}`).value;
}

function calculateFight() {
    const mode = document.getElementById('fight-mode').value;
    if (mode === 'duel') {
        calculateDuel();
    } else {
        calculateSingleFight();
    }
}

function pct(v) { return (v * 100).toFixed(2) + '%'; }
function pct1(v) { return (v * 100).toFixed(1) + '%'; }
function medianFromObj(obj) {
    const entries = Object.entries(obj).map(([k,v]) => [Number(k), v]).sort((a,b)=>a[0]-b[0]);
    let cum = 0; for (const [k,p] of entries) { cum += p; if (cum >= 0.5) return k; }
    return entries.length ? entries[entries.length-1][0] : 0;
}
function modeFromObj(obj) {
    let bestK = 0, bestP = -1;
    for (const [k,p] of Object.entries(obj)) { const n=Number(k); if (p > bestP || (p === bestP && n < bestK)) { bestP=p; bestK=n; } }
    return bestK;
}
function atLeastFromObj(obj, threshold) {
    let t=0; for (const [k,p] of Object.entries(obj)) if (Number(k) >= threshold) t+=p; return t;
}

function actionsToKillEstimate(damageDist, wounds, maxActions=30) {
    // Damage per fight action assumed iid from single-fight distribution; no defender retaliation considered.
    let states = new Map([[0, 1]]);
    let expected = 0;
    let median = null;
    let doneProb = 0;
    for (let n=1; n<=maxActions; n++) {
        const next = new Map();
        let killedThis = 0;
        for (const [dmgDone, pState] of states) {
            for (const [dmgStr, pDmg] of Object.entries(damageDist)) {
                const p = pState * pDmg;
                const total = dmgDone + Number(dmgStr);
                if (total >= wounds) killedThis += p;
                else next.set(total, (next.get(total) || 0) + p);
            }
        }
        expected += n * killedThis;
        doneProb += killedThis;
        if (median == null && doneProb >= 0.5) median = n;
        states = next;
        if (states.size === 0) break;
    }
    // tail probability beyond cap
    const tail = Math.max(0, 1 - doneProb);
    expected += (maxActions + 1) * tail;
    return { expected, median: median ?? (tail>0 ? `>${maxActions}` : maxActions), killWithinCap: doneProb };
}

function calculateSingleFight() {
    const weapon1 = getSide(1);
    const weapon2 = getSide(2);
    const wounds2 = parseInt(document.getElementById('fight-wounds2').value);
    const analysis = ProbabilityEngine.getFightingAnalysis(weapon1, weapon2, getStyle(1), getStyle(2));
    const distribution = analysis.attackerDistribution;

    document.getElementById('fight-single-min').textContent = analysis.minDamage.toFixed(1);
    document.getElementById('fight-single-max').textContent = analysis.maxDamage.toFixed(1);
    document.getElementById('fight-single-expected').textContent = analysis.expectedDamage.toFixed(2);
    document.getElementById('fight-single-taken').textContent = (analysis.expectedTaken ?? analysis.expectedDamageTaken ?? 0).toFixed(2);
    document.getElementById('fight-single-median-mode').textContent = `${medianFromObj(distribution)} / ${modeFromObj(distribution)}`;
    document.getElementById('fight-single-dmg1').textContent = pct1(atLeastFromObj(distribution, 1));

    let killProb = 0, remaining = 0;
    for (const [dmg, prob] of Object.entries(distribution)) {
        const d = Number(dmg);
        if (d >= wounds2) killProb += prob;
        remaining += Math.max(0, wounds2 - d) * prob;
    }
    document.getElementById('fight-single-kill').textContent = pct1(killProb);
    document.getElementById('fight-single-remaining').textContent = remaining.toFixed(2);
    const est = actionsToKillEstimate(distribution, wounds2);
    document.getElementById('fight-single-avg-rounds').textContent = est.killWithinCap > 0 ? est.expected.toFixed(2) : '—';
    document.getElementById('fight-single-median-rounds').textContent = est.killWithinCap > 0 ? String(est.median) : '—';

    document.getElementById('fight-single-results').style.display = 'block';
    document.getElementById('fight-duel-results').style.display = 'none';

    const sortedDmg = Object.keys(distribution).map(Number).sort((a, b) => a - b);
    let cumulative = 0;
    const tbody = document.querySelector('#fight-single-table tbody');
    tbody.innerHTML = '';
    let hidden = 0;
    const flushHidden = () => {
        if (!hidden) return;
        const row = tbody.insertRow(); row.className='muted-row';
        const cell=row.insertCell(); cell.colSpan=4; cell.textContent=`… ${hidden} low-probability rows hidden`; hidden=0;
    };
    sortedDmg.forEach(dmg => {
        const prob = distribution[dmg] || 0;
        const atLeast = 1 - cumulative;
        cumulative += prob;
        const show = prob >= 0.001 || dmg === 0 || dmg === wounds2 || dmg === wounds2 - 1 || (atLeast >= 0.001 && atLeast <= 0.999);
        if (!show) { hidden++; return; }
        flushHidden();
        const row = tbody.insertRow();
        if (dmg === wounds2) row.className = 'threshold-row';
        row.insertCell().textContent = dmg;
        row.insertCell().textContent = pct(prob);
        row.insertCell().textContent = pct1(atLeast);
        row.insertCell().textContent = pct1(cumulative);
    });
    flushHidden();

    renderFightDevastating(analysis);
    renderFightKeywordImpact(weapon1, weapon2, getStyle(1), getStyle(2), analysis);

    if (window.Chart) {
        const palette = window.getChartPalette ? window.getChartPalette() : {};
        if (window.fightSingleChart) window.fightSingleChart.destroy();
        const hasDevastating = analysis.attackerDevastating.value > 0;
        const devastatingOutcomes = analysis.attackerDevastatingOutcomeDistribution || {};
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

        const ctx = document.getElementById('fight-single-chart').getContext('2d');
        let remAtLeast = 1;
        const atLeastLine = damageKeys.map(d => { const v = remAtLeast * 100; remAtLeast -= (distribution[d] || 0); return v; });
        window.fightSingleChart = new window.Chart(ctx, {
            type: 'bar',
            data: {
                labels: damageKeys,
                datasets: [
                    ...datasets,
                    { type:'line', label:'P(≥ damage)', data: atLeastLine, borderColor: palette.chart3 || '#d8b25a', borderWidth:2, pointRadius:0, tension:0.1, yAxisID:'y' }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: true, labels: { color: palette.chartText || '#c2b8a2' } },
                    title: {
                        display: true,
                        text: hasDevastating ? 'Single Fight Damage: Devastating Impact' : 'Single Fight Damage Distribution',
                        color: palette.chartTitle || '#eee7d4'
                    },
                    tooltip: {
                        callbacks: {
                            label: context => `${context.dataset.label}: ${context.parsed.y.toFixed(2)}%`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: hasDevastating,
                        title: { display: true, text: 'Damage to Defender', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    },
                    y: {
                        stacked: hasDevastating,
                        beginAtZero: true,
                        max: 100,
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

function renderFightDevastating(analysis) {
    const section = document.getElementById('fight-devastating-section');
    const attacker = analysis.attackerDevastating;
    const defender = analysis.defenderDevastating;
    const active = attacker.value > 0 || defender.value > 0;
    section.hidden = !active;
    if (!active) return;

    document.getElementById('fight-dev-avg1').textContent = attacker.expectedDamage.toFixed(2);
    document.getElementById('fight-dev-chance1').textContent = (attacker.chance * 100).toFixed(1) + '%';
    document.getElementById('fight-dev-avg2').textContent = defender.expectedDamage.toFixed(2);
    document.getElementById('fight-dev-chance2').textContent = (defender.chance * 100).toFixed(1) + '%';

    const tbody = document.querySelector('#fight-devastating-table tbody');
    tbody.innerHTML = '';
    [
        ['Attacker', attacker],
        ['Defender', defender]
    ].forEach(([label, stats]) => {
        if (stats.value <= 0) return;
        const entries = Object.entries(stats.distribution)
            .map(([damage, probability]) => [Number(damage), probability])
            .sort((a, b) => a[0] - b[0]);
        let cumulative = 0;
        entries.forEach(([damage, probability]) => {
            cumulative += probability;
            const row = tbody.insertRow();
            row.insertCell().textContent = label;
            row.insertCell().textContent = damage;
            row.insertCell().textContent = (probability * 100).toFixed(2) + '%';
            row.insertCell().textContent = (cumulative * 100).toFixed(1) + '%';
        });
    });
}

function renderFightKeywordImpact(weapon1, weapon2, style1, style2, analysis) {
    const section = document.getElementById('fight-keyword-impact-section');
    const note = document.getElementById('fight-keyword-impact-note');
    const result = ProbabilityEngine.getFightingKeywordImpacts(weapon1, weapon2, style1, style2, analysis);
    const show = result.skipped || result.impacts.length > 0;
    section.hidden = !show;
    if (!show) return;

    if (result.skipped) {
        note.textContent = `Keyword impact is not calculated when the combined attack pools exceed ${result.limit} dice (currently ${result.totalDice}). Devastating damage is still shown above.`;
        const tbody = document.querySelector('#fight-keyword-impact-table tbody');
        tbody.innerHTML = '<tr><td colspan="4" class="impact-neutral">Impact breakdown skipped for this pool size.</td></tr>';
        return;
    }

    note.textContent = 'Marginal change when each active keyword is removed while all other active keywords remain.';
    const tbody = document.querySelector('#fight-keyword-impact-table tbody');
    tbody.innerHTML = '';
    result.impacts.forEach(impact => {
        const row = tbody.insertRow();
        row.insertCell().textContent = impact.side === 'attacker' ? 'Attacker' : 'Defender';
        const keywordCell = row.insertCell();
        keywordCell.innerHTML = `<div class="rule-badges">${formatRuleBadges(formatRuleLabel(impact.key, impact.value), '—')}</div>`;
        setDelta(row.insertCell(), impact.expectedDamageDelta);
        setDelta(row.insertCell(), impact.expectedTakenDelta);
    });
}

function atMostFromObj(obj, threshold) {
    let t=0; for (const [k,p] of Object.entries(obj)) if (Number(k) <= threshold) t+=p; return t;
}

function calculateDuel() {
    const weapon1 = getSide(1);
    const weapon2 = getSide(2);
    const wounds1 = parseInt(document.getElementById('fight-wounds1').value);
    const wounds2 = parseInt(document.getElementById('fight-wounds2').value);
    const result = MockFightSimulator.simulate(
        weapon1,
        wounds1,
        weapon2,
        wounds2,
        getStyle(1),
        getStyle(2)
    );

    document.getElementById('fight-duel-win').textContent = pct1(result.attackerWinRate);
    const roundsEl = document.getElementById('fight-duel-rounds');
    if (roundsEl) roundsEl.textContent = result.avgRounds.toFixed(2);
    const w1Med = medianFromObj(result.wounds1LostDistribution || {});
    const w2Med = medianFromObj(result.wounds2LostDistribution || {});
    const medRoundsEl = document.getElementById('fight-duel-median-rounds');
    if (medRoundsEl) medRoundsEl.textContent = String(medianFromObj(result.roundsDistribution || {}));
    const quickEl = document.getElementById('fight-duel-quick');
    if (quickEl) quickEl.textContent = pct1(atMostFromObj(result.roundsDistribution || {}, 2));
    document.getElementById('fight-duel-wounds1').textContent = `${result.avgWounds1Lost.toFixed(2)} (med ${w1Med})`;
    document.getElementById('fight-duel-wounds2').textContent = `${result.avgWounds2Lost.toFixed(2)} (med ${w2Med})`;

    document.getElementById('fight-duel-results').style.display = 'block';
    document.getElementById('fight-single-results').style.display = 'none';

    const sortedRounds = Object.keys(result.roundsDistribution).map(Number).sort((a, b) => a - b);
    let cum = 0;
    const roundsTbody = document.querySelector('#fight-duel-rounds-table tbody');
    if (roundsTbody) {
        roundsTbody.innerHTML = '';
        sortedRounds.forEach(round => {
            const p = result.roundsDistribution[round] || 0; cum += p;
            const row = roundsTbody.insertRow();
            row.insertCell().textContent = round;
            row.insertCell().textContent = pct(p);
            row.insertCell().textContent = pct1(cum);
        });
    }

    if (window.Chart) {
        const palette = window.getChartPalette ? window.getChartPalette() : {};
        if (window.duelChart) window.duelChart.destroy();
        const ctx = document.getElementById('fight-duel-chart').getContext('2d');
        window.duelChart = new window.Chart(ctx, {
            type: 'bar',
            data: {
                labels: sortedRounds,
                datasets: [{
                    label: 'Probability (%)',
                    data: sortedRounds.map(r => ((result.roundsDistribution[r] || 0) * 100)),
                    backgroundColor: palette.chart3 || '#d8b25a',
                    borderColor: palette.chart3 || '#ffd166',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    title: { display: true, text: 'Duel Duration Distribution (Fight Actions)', color: palette.chartTitle || '#eee7d4' }
                },
                scales: {
                    x: {
                        title: { display: true, text: 'Fight actions', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    },
                    y: {
                        beginAtZero: true,
                        title: { display: true, text: 'Probability (%)', color: palette.chartText || '#c2b8a2' },
                        ticks: { color: palette.chartText || '#c2b8a2' },
                        grid: { color: palette.chartGrid || '#2a342a' }
                    }
                }
            }
        });

        const wctxEl = document.getElementById('fight-duel-wounds-chart');
        if (wctxEl) {
            if (window.duelWoundsChart) window.duelWoundsChart.destroy();
            const w1 = result.wounds1LostDistribution || {};
            const w2 = result.wounds2LostDistribution || {};
            const woundKeys = [...new Set([...Object.keys(w1), ...Object.keys(w2)].map(Number))].sort((a,b)=>a-b);
            window.duelWoundsChart = new window.Chart(wctxEl.getContext('2d'), {
                type: 'bar',
                data: {
                    labels: woundKeys,
                    datasets: [
                        { label: 'Attacker wounds lost', data: woundKeys.map(k => ((w1[k]||0)*100)), backgroundColor: palette.chart1 || '#ff7a45' },
                        { label: 'Defender wounds lost', data: woundKeys.map(k => ((w2[k]||0)*100)), backgroundColor: palette.chart2 || '#8be9a2' }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { labels: { color: palette.chartText || '#c2b8a2' } } },
                    scales: {
                        y: { beginAtZero: true, title:{display:true,text:'Probability (%)',color: palette.chartText || '#c2b8a2'}, ticks: { color: palette.chartText || '#c2b8a2' }, grid: { color: palette.chartGrid || '#2a342a' } },
                        x: { title:{display:true,text:'Wounds lost',color: palette.chartText || '#c2b8a2'}, ticks: { color: palette.chartText || '#c2b8a2' }, grid: { color: palette.chartGrid || '#2a342a' } }
                    }
                }
            });
        }
    }
}

function swapFightSides() {
    const fields = ['team', 'op', 'weapon', 'wounds', 'style', 'atk', 'hit', 'normal-dmg', 'crit-dmg'];
    const state = {};

    [1, 2].forEach(side => {
        state[side] = {
            custom: document.getElementById(`fight-custom${side}`).checked,
            rules: document.getElementById(`fight-weapon-rules${side}`).dataset.rules || '',
            context: getContextState(`fight-context-rules${side}`),
            values: {}
        };
        fields.forEach(field => {
            state[side].values[field] = document.getElementById(`fight-${field}${side}`).value;
        });
    });

    [1, 2].forEach(side => {
        const other = side === 1 ? 2 : 1;
        document.getElementById(`fight-custom${side}`).checked = state[other].custom;
        fields.forEach(field => {
            document.getElementById(`fight-${field}${side}`).value = state[other].values[field];
        });
        renderRuleBadges(document.getElementById(`fight-weapon-rules${side}`), state[other].rules, 'None');
        setContextState(`fight-context-rules${side}`, state[other].context);
    });

    [1, 2].forEach(side => {
        const custom = document.getElementById(`fight-custom${side}`).checked;
        ['atk', 'hit', 'normal-dmg', 'crit-dmg', 'wounds'].forEach(field => {
            document.getElementById(`fight-${field}${side}`).disabled = !custom;
        });
        document.getElementById(`fight-team${side}-group`).classList.toggle('hidden', custom);
        document.getElementById(`fight-stats${side}-group`).classList.toggle('hidden', !custom);

        if (custom) {
            document.getElementById(`fight-op${side}-group`).classList.add('hidden');
            document.getElementById(`fight-weapon${side}-group`).classList.add('hidden');
        } else {
            const other = side === 1 ? 2 : 1;
            applySwappedCatalogSide(side, state[other].values.op, state[other].values.weapon);
        }
    });

    window.updateCalculateButtonStates();
}

function applySwappedCatalogSide(side, opValue, weaponValue) {
    document.getElementById(`fight-team${side}`).dispatchEvent(new Event('change'));

    setTimeout(() => {
        const op = document.getElementById(`fight-op${side}`);
        if (opValue !== '') {
            op.value = opValue;
            op.dispatchEvent(new Event('change'));
        }

        setTimeout(() => {
            const weapon = document.getElementById(`fight-weapon${side}`);
            if (weaponValue !== '') {
                weapon.value = weaponValue;
                weapon.dispatchEvent(new Event('change'));
            }
            window.updateCalculateButtonStates();
        }, 0);
    }, 0);
}

export default { init };

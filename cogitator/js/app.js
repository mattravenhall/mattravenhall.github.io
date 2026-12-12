import {
    FIGHT_MODIFIER_RULES,
    SHOOTING_ATTACKER_MODIFIER_RULES,
    SHOOTING_TARGET_MODIFIER_RULES,
    formatRuleBadges,
    renderContextModifiers,
    renderRuleBadges
} from './rules.js';

const TEAM_LOGOS_BY_FACTION = {
    'Imperium - Space Marines': 'assets/logos/space-marines.svg',
    'Imperium - Adeptus Mechanicus': 'assets/logos/mechanicus.svg',
    'Imperium - Adepta Sororitas': 'assets/logos/sororitas.svg',
    'Imperium - Astra Militarum': 'assets/logos/astra-militarum.svg',
    'Imperium - Deathwatch': 'assets/logos/deathwatch.svg',
    'Imperium - Inquisition': 'assets/logos/inquisition.svg',
    'Imperium - Unaligned': 'assets/logos/imperium.svg',
    'Imperium - Navy': 'assets/logos/imperial-navy.svg',
    'Imperium - Tempestus Scions': 'assets/logos/militarum-tempestus.svg',
    'Imperium - Tempestus': 'assets/logos/militarum-tempestus.svg',
    'Imperium - Adeptus Ministorum': 'assets/logos/sororitas.svg',
    'Imperium - Space Wolves': 'assets/logos/space-wolves.svg',
    'Chaos - Heretics': 'assets/logos/chaos.svg',
    'Chaos - Beastmen': 'assets/logos/chaos.svg',
    'Chaos - Nurgle': 'assets/logos/death-guard.svg',
    'Chaos - World Eaters': 'assets/logos/world-eaters.svg',
    'Chaos - Heretic Astartes': 'assets/logos/heretic-astartes.svg',
    'Chaos - Thousand Sons': 'assets/logos/thousand-sons.svg',
    'Chaos - Death Guard': 'assets/logos/death-guard.svg',
    'Aeldari - Ynnari': 'assets/logos/ynnari.svg',
    'Aeldari - Corsairs': 'assets/logos/aeldari.svg',
    'Aeldari - Exodites': 'assets/logos/exodites.svg',
    'Harlequins': 'assets/logos/harlequins.svg',
    'Orks': 'assets/logos/orks.svg',
    'Ork': 'assets/logos/orks.svg',
    'Tyranids': 'assets/logos/tyranids.svg',
    'Tyranids - Genestealer Cults': 'assets/logos/genestealer-cults.svg',
    'Necrons': 'assets/logos/necrons.svg',
    "T'au Empire": 'assets/logos/tau.svg',
    'Drukhari': 'assets/logos/drukhari.svg',
    'Leagues of Votann': 'assets/logos/votann.svg'
};

function logoForTeam(team) {
    if (!team) return 'assets/logos/imperium.svg';
    return TEAM_LOGOS_BY_FACTION[team.faction] || 'assets/logos/imperium.svg';
}

function syncTeamSelectUI(select) {
    const wrap = select.closest('.team-select-wrap');
    if (!wrap) return;
    const btn = wrap.querySelector('.team-select-btn');
    const label = wrap.querySelector('.team-select-label');
    const logo = wrap.querySelector('.team-select-logo');
    const opt = select.options[select.selectedIndex];
    const team = opt?.dataset?.logo ? { logo: opt.dataset.logo } : null;
    const logoUrl = opt?.dataset?.logo || '';
    const text = opt?.textContent || 'Select Team';
    if (label) label.textContent = text;
    if (logo) {
        if (logoUrl) {
            logo.style.display = '';
            logo.style.webkitMaskImage = `url("${logoUrl}")`;
            logo.style.maskImage = `url("${logoUrl}")`;
        } else {
            logo.style.display = 'none';
        }
    }
    if (btn) btn.title = text;
    wrap.querySelectorAll('.team-select-option').forEach(o => {
        o.classList.toggle('selected', o.dataset.value === select.value);
        o.setAttribute('aria-selected', o.dataset.value === select.value ? 'true' : 'false');
    });
}

function closeTeamSelects(exceptWrap = null) {
    document.querySelectorAll('.team-select-wrap.open').forEach(wrap => {
        if (wrap === exceptWrap) return;
        wrap.classList.remove('open');
        const btn = wrap.querySelector('.team-select-btn');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    });
}

function enhanceTeamSelect(selectId) {
    const select = document.getElementById(selectId);
    if (!select || select.dataset.enhanced === 'true') return;
    const wrap = document.createElement('div');
    wrap.className = 'team-select-wrap';
    select.parentNode.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add('team-select-native');
    select.dataset.enhanced = 'true';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'team-select-btn';
    btn.id = `${selectId}-btn`;
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="team-select-logo" aria-hidden="true"></span><span class="team-select-label"></span><span class="team-select-caret" aria-hidden="true"></span>';
    wrap.appendChild(btn);

    const label = wrap.closest('.form-group')?.querySelector(`label[for="${selectId}"]`);
    if (label) {
        label.addEventListener('click', (e) => { e.preventDefault(); btn.click(); btn.focus(); });
    }

    const list = document.createElement('div');
    list.className = 'team-select-list';
    list.setAttribute('role', 'listbox');
    wrap.appendChild(list);

    btn.addEventListener('click', () => {
        const isOpen = wrap.classList.toggle('open');
        btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        if (isOpen) closeTeamSelects(wrap);
    });
    btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            wrap.classList.add('open');
            btn.setAttribute('aria-expanded', 'true');
            closeTeamSelects(wrap);
            const selected = list.querySelector('.team-select-option.selected') || list.querySelector('.team-select-option');
            if (selected) selected.focus();
        }
    });
    select.addEventListener('change', () => syncTeamSelectUI(select));
}

function renderTeamSelectOptions(selectId, options, defaultValue = '') {
    const select = document.getElementById(selectId);
    const wrap = select?.closest('.team-select-wrap');
    const list = wrap?.querySelector('.team-select-list');
    if (!select || !list) return;
    list.innerHTML = '';
    const all = defaultValue ? [{ value: '', text: defaultValue, logo: '' }, ...options] : options;
    all.forEach(opt => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'team-select-option';
        item.dataset.value = String(opt.value);
        item.setAttribute('role', 'option');
        item.tabIndex = -1;
        const logo = document.createElement('span');
        logo.className = 'team-select-logo';
        if (opt.logo) {
            logo.style.webkitMaskImage = `url("${opt.logo}")`;
            logo.style.maskImage = `url("${opt.logo}")`;
        } else {
            logo.style.display = 'none';
        }
        const label = document.createElement('span');
        label.className = 'team-select-option-label';
        label.textContent = opt.text;
        item.append(logo, label);
        item.addEventListener('click', () => {
            select.value = String(opt.value);
            select.dispatchEvent(new Event('change', { bubbles: true }));
            wrap.classList.remove('open');
            wrap.querySelector('.team-select-btn')?.setAttribute('aria-expanded', 'false');
            wrap.querySelector('.team-select-btn')?.focus();
        });
        item.addEventListener('keydown', (e) => {
            const items = Array.from(list.querySelectorAll('.team-select-option'));
            const idx = items.indexOf(item);
            if (e.key === 'Escape') { wrap.classList.remove('open'); wrap.querySelector('.team-select-btn')?.focus(); }
            if (e.key === 'ArrowDown') { e.preventDefault(); (items[idx + 1] || items[0]).focus(); }
            if (e.key === 'ArrowUp') { e.preventDefault(); (items[idx - 1] || items[items.length - 1]).focus(); }
        });
        list.appendChild(item);
    });
    syncTeamSelectUI(select);
}

export function populateSelect(selectId, options, defaultValue = '') {
    const select = document.getElementById(selectId);
    const previousValue = select.value;
    const desired = defaultValue
        ? [{ value: '', text: defaultValue }, ...options]
        : options;
    const current = Array.from(select.options);
    const sameOptions = current.length === desired.length &&
        desired.every((opt, index) =>
            current[index].value === String(opt.value) &&
            current[index].textContent === String(opt.text)
        );

    if (!sameOptions) {
        select.innerHTML = '';
        desired.forEach(opt => {
            const el = document.createElement('option');
            el.value = opt.value;
            el.textContent = opt.text;
            if (opt.logo) el.dataset.logo = opt.logo;
            select.appendChild(el);
        });
    }

    if (previousValue && desired.some(opt => String(opt.value) === previousValue)) {
        select.value = previousValue;
    }

    const isTeamSelect = ['shoot-team','shoot-target-team','fight-team1','fight-team2','ref-team-a','ref-team-b','teamref-team'].includes(selectId);
    if (isTeamSelect) {
        enhanceTeamSelect(selectId);
        if (!sameOptions || !select.closest('.team-select-wrap')?.querySelector('.team-select-option')) {
            renderTeamSelectOptions(selectId, options, defaultValue);
        } else {
            syncTeamSelectUI(select);
        }
    }

    if (options.length === 1) {
        const onlyValue = String(options[0].value);
        const wasSelected = previousValue === onlyValue;
        select.value = onlyValue;
        if (isTeamSelect) syncTeamSelectUI(select);
        if (!wasSelected && document.activeElement !== select) {
            queueMicrotask(() => select.dispatchEvent(new Event('change')));
        }
    } else if (isTeamSelect) {
        syncTeamSelectUI(select);
    }
}

export function renderTeamReference() {
    const { KT_DATA } = window.appState;
    const teamIdx = document.getElementById('teamref-team').value;
    const container = document.getElementById('teamref-content');

    if (teamIdx === '') {
        container.innerHTML = '<p style="color: var(--text-secondary);">Select a team to view its operatives and weapons.</p>';
        return;
    }

    const team = KT_DATA.teams[teamIdx];
    let html = `<h3 style="color: var(--accent); margin-bottom: 16px;">${team.icon || ''} ${team.name} (${team.faction})</h3>`;

    html += '<div style="display: grid; gap: 16px;">';

    team.operatives.forEach(op => {
        html += `<div style="background: var(--bg-primary); padding: 16px; border-radius: 8px; border: 1px solid var(--border);">`;
        html += `<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">`;
        html += `<span style="font-weight: 600; color: var(--accent);">${op.name}</span>`;
        html += `<span style="color: var(--text-secondary); font-size: 0.9em;">W: ${op.wounds}</span>`;
        html += `</div>`;

        if (op.weapons && op.weapons.length > 0) {
            html += '<table style="width: 100%; font-size: 0.85em;">';
            html += '<thead><tr style="border-bottom: 1px solid var(--border);"><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Weapon</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">ATK</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">HIT</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">NORM</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">CRIT</th><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Type</th><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Keywords</th></tr></thead>';
            html += '<tbody>';
            op.weapons.forEach(w => {
                html += `<tr style="border-bottom: 1px solid var(--border);">`;
                html += `<td style="padding: 4px;">${w.name}</td>`;
                html += `<td style="text-align: center; padding: 4px;">${w.atk}</td>`;
                html += `<td style="text-align: center; padding: 4px;">${w.hit}+</td>`;
                html += `<td style="text-align: center; padding: 4px;">${w.normalDmg}</td>`;
                html += `<td style="text-align: center; padding: 4px;">${w.critDmg}</td>`;
                html += `<td style="padding: 4px; color: ${w.type === 'ranged' ? '#8be9a2' : '#d8b25a'};">${w.type}</td>`;
                html += `<td style="padding: 4px;"><div class="rule-badges">${formatRuleBadges(w.rules, '—')}</div></td>`;
                html += `</tr>`;
            });
            html += '</tbody></table>';
        }
        html += '</div>';
    });
    html += '</div>';

    container.innerHTML = html;
}

export function populateRefOperatives(teamIdx, opSelectId) {
    const { KT_DATA } = window.appState;
    const sel = document.getElementById(opSelectId);
    const selectedOp = sel.value;
    sel.innerHTML = '<option value="">Select Operative</option>';
    if (teamIdx === '') return;
    const team = KT_DATA.teams[teamIdx];
    team.operatives.forEach((op, i) => {
        sel.innerHTML += `<option value="${i}" ${i == selectedOp ? 'selected' : ''}>${op.name}</option>`;
    });
}

export function updateReferenceContent() {
    const { KT_DATA } = window.appState;
    const teamIdxA = document.getElementById('ref-team-a').value;
    const teamIdxB = document.getElementById('ref-team-b').value;

    if (!teamIdxA && !teamIdxB) {
        const container = document.getElementById('reference-content');
        container.innerHTML = '<p style="color: var(--text-secondary);">Select teams to compare operatives.</p>';
        return;
    }

    const opIdxA = document.getElementById('ref-op-a').value;
    const opIdxB = document.getElementById('ref-op-b').value;

    if (!opIdxA && !opIdxB) {
        document.getElementById('reference-content').innerHTML = '<p style="color: var(--text-secondary);">Select operatives to compare.</p>';
        return;
    }

    const container = document.getElementById('reference-content');
    let html = '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">';

    const renderOperative = (team, op, color) => {
        if (!team || !op) return '';
        let h = `<div style="background: var(--bg-primary); padding: 16px; border-radius: 8px; border: 2px solid ${color};">`;
        h += `<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">`;
        h += `<span style="font-weight: 600; color: ${color};">${op.name}</span>`;
        h += `<span style="color: var(--text-secondary); font-size: 0.9em;">W: ${op.wounds}</span>`;
        h += `</div>`;
        h += `<div style="font-size: 0.85em; color: var(--text-secondary); margin-bottom: 8px;">${team.icon || ''} ${team.name}</div>`;
        if (op.weapons && op.weapons.length > 0) {
            h += '<table style="width: 100%; font-size: 0.85em;">';
            h += '<thead><tr style="border-bottom: 1px solid var(--border);"><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Weapon</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">ATK</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">HIT</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">NORM</th><th style="text-align: center; padding: 4px; color: var(--text-secondary);">CRIT</th><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Type</th><th style="text-align: left; padding: 4px; color: var(--text-secondary);">Keywords</th></tr></thead>';
            h += '<tbody>';
            op.weapons.forEach(w => {
                h += `<tr style="border-bottom: 1px solid var(--border);">`;
                h += `<td style="padding: 4px;">${w.name}</td>`;
                h += `<td style="text-align: center; padding: 4px;">${w.atk}</td>`;
                h += `<td style="text-align: center; padding: 4px;">${w.hit}+</td>`;
                h += `<td style="text-align: center; padding: 4px;">${w.normalDmg}</td>`;
                h += `<td style="text-align: center; padding: 4px;">${w.critDmg}</td>`;
                h += `<td style="padding: 4px; color: ${w.type === 'ranged' ? '#8be9a2' : '#d8b25a'};">${w.type}</td>`;
                h += `<td style="padding: 4px;"><div class="rule-badges">${formatRuleBadges(w.rules, '—')}</div></td>`;
                h += `</tr>`;
            });
            h += '</tbody></table>';
        }
        h += '</div>';
        return h;
    };

    const teamA = teamIdxA !== '' ? KT_DATA.teams[teamIdxA] : null;
    const opA = teamIdxA !== '' && opIdxA !== '' ? teamA.operatives[opIdxA] : null;
    const teamB = teamIdxB !== '' ? KT_DATA.teams[teamIdxB] : null;
    const opB = teamIdxB !== '' && opIdxB !== '' ? teamB.operatives[opIdxB] : null;

    html += renderOperative(teamA, opA, '#d8b25a');
    html += renderOperative(teamB, opB, '#8be9a2');
    html += '</div>';

    container.innerHTML = html;
}

function populateFightSide(side, teamIndex) {
    populateOperatives(
        `fight-op${side}`,
        `fight-weapon${side}`,
        teamIndex,
        'melee',
        `fight-op${side}-group`,
        `fight-weapon${side}-group`,
        `fight-weapon-rules${side}`
    );
}

function loadFightWeaponStats(side, weaponIndex) {
    const { KT_DATA } = window.appState;
    const teamIdx = document.getElementById(`fight-team${side}`).value;
    const opIdx = document.getElementById(`fight-op${side}`).value;

    if (teamIdx === '' || opIdx === '') return;

    const operative = KT_DATA.teams[teamIdx].operatives[opIdx];
    const weapon = operative.weapons[weaponIndex];
    if (!weapon) return;

    document.getElementById(`fight-atk${side}`).value = weapon.atk;
    document.getElementById(`fight-hit${side}`).value = weapon.hit;
    document.getElementById(`fight-normal-dmg${side}`).value = weapon.normalDmg;
    document.getElementById(`fight-crit-dmg${side}`).value = weapon.critDmg;
    document.getElementById(`fight-wounds${side}`).value = operative.wounds;
    renderRuleBadges(document.getElementById(`fight-weapon-rules${side}`), weapon.rules, 'None');
}

function setupFightSide(side) {
    document.getElementById(`fight-team${side}`).addEventListener('change', (e) => {
        populateFightSide(side, e.target.value);
        updateCalculateButtonStates();
    });

    document.getElementById(`fight-weapon${side}`).addEventListener('change', (e) => {
        loadFightWeaponStats(side, e.target.value);
        document.getElementById(`fight-weapon${side}-group`).classList.toggle('hidden', e.target.value === '');
        updateCalculateButtonStates();
    });

    document.getElementById(`fight-custom${side}`).addEventListener('change', (e) => {
        const custom = e.target.checked;
        ['atk', 'hit', 'normal-dmg', 'crit-dmg', 'wounds'].forEach(field => {
            document.getElementById(`fight-${field}${side}`).disabled = !custom;
        });
        document.getElementById(`fight-team${side}-group`).classList.toggle('hidden', custom);
        document.getElementById(`fight-stats${side}-group`).classList.toggle('hidden', !custom);
        if (custom) {
            document.getElementById(`fight-op${side}-group`).classList.add('hidden');
            document.getElementById(`fight-weapon${side}-group`).classList.add('hidden');
        } else {
            populateFightSide(side, document.getElementById(`fight-team${side}`).value);
        }
        renderRuleBadges(document.getElementById(`fight-weapon-rules${side}`), '', 'None');
        updateCalculateButtonStates();
    });
}

let teamSelectGlobalHandlersBound = false;
export function populateTeams(KT_DATA) {
    if (!teamSelectGlobalHandlersBound) {
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.team-select-wrap')) closeTeamSelects();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') closeTeamSelects();
        });
        teamSelectGlobalHandlersBound = true;
    }
    const teamOptions = KT_DATA.teams.map((t, i) => ({
        value: i,
        text: t.name,
        logo: logoForTeam(t)
    }));

    renderContextModifiers(document.getElementById('shoot-context-rules'), SHOOTING_ATTACKER_MODIFIER_RULES);
    renderContextModifiers(document.getElementById('shoot-target-context-rules'), SHOOTING_TARGET_MODIFIER_RULES);
    renderContextModifiers(document.getElementById('fight-context-rules1'), FIGHT_MODIFIER_RULES);
    renderContextModifiers(document.getElementById('fight-context-rules2'), FIGHT_MODIFIER_RULES);

    populateSelect('shoot-team', teamOptions, 'Select Team');
    populateSelect('shoot-target-team', teamOptions, 'Select Target Team');
    populateSelect('fight-team1', teamOptions, 'Select Team');
    populateSelect('fight-team2', teamOptions, 'Select Team');

    ['ref-team-a', 'ref-team-b', 'teamref-team'].forEach(id => {
        populateSelect(id, teamOptions, 'Select Team');
    });

    document.getElementById('shoot-team').addEventListener('change', (e) => {
        populateOperatives(
            'shoot-operative',
            'shoot-weapon',
            e.target.value,
            'ranged',
            'shoot-operative-group',
            'shoot-weapon-group',
            'shoot-weapon-rules'
        );
        updateCalculateButtonStates();
    });

    function resetShootTarget(clearOperative = true) {
        const wounds = document.getElementById('shoot-wounds');
        const def = document.getElementById('shoot-def');
        const help = document.getElementById('shoot-target-wounds-help');
        const resetBtn = document.getElementById('shoot-reset-wounds');
        if (clearOperative) {
            populateSelect('shoot-target-operative', [], 'Select Target Operative');
            document.getElementById('shoot-target-operative-group').classList.add('hidden');
        }
        delete wounds.dataset.maxWounds;
        wounds.max = '50';
        resetBtn.disabled = true;
        help.textContent = 'Manual target or select a target operative. (Save may need manual entry.)';
        return { wounds, def, help, resetBtn };
    }

    document.getElementById('shoot-target-team').addEventListener('change', (e) => {
        const teamIndex = e.target.value;
        resetShootTarget(true);
        if (teamIndex === '') return;
        const team = KT_DATA.teams[teamIndex];
        const opOptions = team.operatives.map((o, i) => ({ value: i, text: o.name }));
        populateSelect('shoot-target-operative', opOptions, 'Select Target Operative');
        document.getElementById('shoot-target-operative-group').classList.remove('hidden');
    });

    document.getElementById('shoot-target-operative').addEventListener('change', (e) => {
        const teamIndex = document.getElementById('shoot-target-team').value;
        const opIndex = e.target.value;
        const wounds = document.getElementById('shoot-wounds');
        const def = document.getElementById('shoot-def');
        const help = document.getElementById('shoot-target-wounds-help');
        const resetBtn = document.getElementById('shoot-reset-wounds');
        if (teamIndex === '' || opIndex === '') {
            delete wounds.dataset.maxWounds;
            resetBtn.disabled = true;
            help.textContent = 'Manual target or select a target operative. (Save may need manual entry.)';
            return;
        }
        const op = KT_DATA.teams[teamIndex].operatives[opIndex];
        const save = op.save ?? op.def ?? op.sv;
        if (save != null && save !== '') def.value = save;
        wounds.value = op.wounds;
        wounds.dataset.maxWounds = String(op.wounds);
        wounds.max = String(op.wounds);
        resetBtn.disabled = true;
        const saveNote = (save == null || save === '') ? ' Save not in data—set manually.' : ` Save ${save}+.`;
        help.textContent = `${op.name}: ${op.wounds}W max (adjust for damage).${saveNote}`;
    });

    document.getElementById('shoot-reset-wounds').addEventListener('click', () => {
        const wounds = document.getElementById('shoot-wounds');
        const max = wounds.dataset.maxWounds;
        if (max) wounds.value = max;
    });

    document.getElementById('shoot-wounds').addEventListener('input', () => {
        const wounds = document.getElementById('shoot-wounds');
        const max = Number(wounds.dataset.maxWounds || 0);
        const resetBtn = document.getElementById('shoot-reset-wounds');
        if (max) resetBtn.disabled = Number(wounds.value) >= max;
    });

    document.getElementById('ref-team-a').addEventListener('change', (e) => {
        if (e.target.value !== '') populateRefOperatives(e.target.value, 'ref-op-a');
        updateReferenceContent();
    });
    document.getElementById('ref-team-b').addEventListener('change', (e) => {
        if (e.target.value !== '') populateRefOperatives(e.target.value, 'ref-op-b');
        updateReferenceContent();
    });
    document.getElementById('ref-op-a').addEventListener('change', () => updateReferenceContent());
    document.getElementById('ref-op-b').addEventListener('change', () => updateReferenceContent());
    document.getElementById('teamref-team').addEventListener('change', () => renderTeamReference());

    function syncShootMode() {
        const compare = document.getElementById('shoot-mode').value === 'compare';
        const custom = document.getElementById('shoot-custom-stats').checked;
        const opSelected = document.getElementById('shoot-operative').value !== '';
        const weaponSelected = document.getElementById('shoot-weapon').value !== '';
        document.getElementById('shoot-mode-info').textContent = compare
            ? 'Compare two weapons from the same operative against the same target. Uses the same cover and contextual modifiers for both profiles.'
            : 'Resolve one weapon profile against the target.';
        document.getElementById('shoot-custom-group').classList.toggle('hidden', compare);
        document.getElementById('shoot-weapon2-group').classList.toggle('hidden', !(compare && opSelected));
        document.getElementById('shoot-weapon2-rules-group').classList.toggle('hidden', !compare);
        document.getElementById('shooting-results').style.display = 'none';
        document.getElementById('shooting-compare-results').style.display = 'none';
        if (compare) {
            document.getElementById('shoot-custom-stats').checked = false;
            ['shoot-atk', 'shoot-hit', 'shoot-normal-dmg', 'shoot-crit-dmg']
                .forEach(id => { document.getElementById(id).disabled = true; });
            document.getElementById('shoot-team-group').classList.remove('hidden');
            document.getElementById('shoot-stats-group').classList.add('hidden');
            document.getElementById('shoot-operative-group').classList.toggle('hidden', document.getElementById('shoot-team').value === '');
            document.getElementById('shoot-weapon-group').classList.toggle('hidden', !opSelected);
            if (opSelected) {
                const { KT_DATA } = window.appState;
                const teamIdx = document.getElementById('shoot-team').value;
                const opIdx = document.getElementById('shoot-operative').value;
                const op = KT_DATA.teams[teamIdx]?.operatives[opIdx];
                if (op) {
                    const weaponOptions = op.weapons
                        .map((w, i) => ({ value: i, text: w.name }))
                        .filter(w => op.weapons[w.value].type === 'ranged');
                    const sel2 = document.getElementById('shoot-weapon2');
                    const prev2 = sel2.value;
                    populateSelect('shoot-weapon2', weaponOptions, 'Select Second Weapon');
                    if (prev2 !== '' && weaponOptions.some(o => String(o.value) === String(prev2))) sel2.value = prev2;
                    renderRuleBadges(document.getElementById('shoot-weapon-rules2'),
                        sel2.value !== '' ? (op.weapons[sel2.value]?.rules || '') : '', 'None');
                }
            }
        } else {
            document.getElementById('shoot-weapon2-rules-group').classList.add('hidden');
            document.getElementById('shoot-weapon2-group').classList.add('hidden');
            document.getElementById('shoot-operative-group').classList.toggle('hidden', document.getElementById('shoot-team').value === '' || custom);
            document.getElementById('shoot-weapon-group').classList.toggle('hidden', !opSelected || custom);
            document.getElementById('shoot-stats-group').classList.toggle('hidden', !custom && !weaponSelected);
            renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
        }
        updateCalculateButtonStates();
    }

    document.getElementById('shoot-mode').addEventListener('change', syncShootMode);

    document.getElementById('shoot-weapon').addEventListener('change', (e) => {
        loadWeaponStats('shoot', e.target.value);
        document.getElementById('shoot-weapon-group').classList.toggle('hidden', e.target.value === '');
        if (!document.getElementById('shoot-custom-stats').checked) {
            document.getElementById('shoot-stats-group').classList.toggle('hidden', e.target.value === '');
        }
        updateCalculateButtonStates();
    });

    document.getElementById('shoot-weapon2').addEventListener('change', (e) => {
        const { KT_DATA } = window.appState;
        const teamIdx = document.getElementById('shoot-team').value;
        const opIdx = document.getElementById('shoot-operative').value;
        const weapon = teamIdx !== '' && opIdx !== '' && e.target.value !== ''
            ? KT_DATA.teams[teamIdx].operatives[opIdx].weapons[e.target.value]
            : null;
        renderRuleBadges(document.getElementById('shoot-weapon-rules2'), weapon?.rules || '', 'None');
        updateCalculateButtonStates();
    });

    document.getElementById('shoot-custom-stats').addEventListener('change', (e) => {
        const compare = document.getElementById('shoot-mode').value === 'compare';
        const custom = compare ? false : e.target.checked;
        if (compare) e.target.checked = false;
        const inputs = ['shoot-atk', 'shoot-hit', 'shoot-normal-dmg', 'shoot-crit-dmg'];
        inputs.forEach(id => {
            document.getElementById(id).disabled = !custom;
        });
        document.getElementById('shoot-team-group').classList.toggle('hidden', custom);
        document.getElementById('shoot-stats-group').classList.toggle('hidden', !custom);
        if (!custom) {
            document.getElementById('shoot-team').dispatchEvent(new Event('change'));
        } else {
            document.getElementById('shoot-operative-group').classList.add('hidden');
            document.getElementById('shoot-weapon-group').classList.add('hidden');
            document.getElementById('shoot-weapon2-group').classList.add('hidden');
            document.getElementById('shoot-weapon2-rules-group').classList.add('hidden');
            renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
        }
        renderRuleBadges(document.getElementById('shoot-weapon-rules'), '', 'None');
        updateCalculateButtonStates();
    });

    setupFightSide(1);
    setupFightSide(2);

    if (KT_DATA.teams.length > 0) {
        document.getElementById('shoot-mode').dispatchEvent(new Event('change'));
        document.getElementById('shoot-team').value = 0;
        document.getElementById('shoot-team').dispatchEvent(new Event('change'));

        [1, 2].forEach(side => {
            document.getElementById(`fight-team${side}`).value = 0;
            document.getElementById(`fight-team${side}`).dispatchEvent(new Event('change'));
        });

        setTimeout(() => updateCalculateButtonStates(), 0);
    }
}

export function populateOperatives(opSelectId, weaponSelectId, teamIndex, weaponType = 'ranged', opGroupId, weaponGroupId, rulesContainerId) {
    const { KT_DATA } = window.appState;
    const opGroup = document.getElementById(opGroupId || `${opSelectId}-group`);
    const weaponGroup = document.getElementById(weaponGroupId || `${weaponSelectId}-group`);
    const rulesContainer = rulesContainerId ? document.getElementById(rulesContainerId) : null;
    const isShooting = weaponSelectId === 'shoot-weapon';
    const compareMode = isShooting && document.getElementById('shoot-mode')?.value === 'compare';
    const opSelected = isShooting && document.getElementById('shoot-operative').value !== '';

    if (teamIndex === '') {
        populateSelect(opSelectId, [], 'Select Operative');
        populateSelect(weaponSelectId, [], 'Select Weapon');
        if (isShooting) populateSelect('shoot-weapon2', [], 'Select Second Weapon');
        opGroup.classList.add('hidden');
        weaponGroup.classList.add('hidden');
        if (isShooting) {
            document.getElementById('shoot-weapon2-group').classList.add('hidden');
            document.getElementById('shoot-weapon2-rules-group').classList.add('hidden');
            renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
        }
        renderRuleBadges(rulesContainer, '', 'None');
        return;
    }

    const team = KT_DATA.teams[teamIndex];
    const opOptions = team.operatives.map((o, i) => ({ value: i, text: o.name }));
    populateSelect(opSelectId, opOptions, 'Select Operative');

    opGroup.classList.remove('hidden');
    populateSelect(weaponSelectId, [], 'Select Weapon');
    if (isShooting) populateSelect('shoot-weapon2', [], 'Select Second Weapon');
    weaponGroup.classList.add('hidden');
    if (isShooting) {
        document.getElementById('shoot-weapon2-group').classList.toggle('hidden', !(compareMode && opSelected));
        document.getElementById('shoot-weapon2-rules-group').classList.toggle('hidden', !compareMode);
        renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
    }
    renderRuleBadges(rulesContainer, '', 'None');

    const opSelect = document.getElementById(opSelectId);
    opSelect.onchange = (e) => {
        if (e.target.value !== '') {
            const op = team.operatives[e.target.value];
            const weaponOptions = op.weapons
                .map((w, i) => ({ value: i, text: w.name }))
                .filter(w => op.weapons[w.value].type === weaponType);
            populateSelect(weaponSelectId, weaponOptions, 'Select Weapon');
            if (isShooting) {
                populateSelect('shoot-weapon2', weaponOptions, 'Select Second Weapon');
                const compare = document.getElementById('shoot-mode').value === 'compare';
                document.getElementById('shoot-weapon2-group').classList.toggle('hidden', !compare);
                document.getElementById('shoot-weapon2-rules-group').classList.toggle('hidden', !compare);
                renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
            }
            weaponGroup.classList.remove('hidden');
        } else {
            populateSelect(weaponSelectId, [], 'Select Weapon');
            if (isShooting) {
                populateSelect('shoot-weapon2', [], 'Select Second Weapon');
                document.getElementById('shoot-weapon2-group').classList.add('hidden');
                document.getElementById('shoot-weapon2-rules-group').classList.add('hidden');
                renderRuleBadges(document.getElementById('shoot-weapon-rules2'), '', 'None');
            }
            weaponGroup.classList.add('hidden');
        }
        renderRuleBadges(rulesContainer, '', 'None');
        updateCalculateButtonStates();
    };
}

export function loadWeaponStats(prefix, weaponIndex) {
    const { KT_DATA } = window.appState;
    const teamIdx = document.getElementById(`${prefix}-team`).value;
    const opIdx = document.getElementById(`${prefix}-operative`).value;

    if (teamIdx === '' || opIdx === '') return;

    const weapon = KT_DATA.teams[teamIdx].operatives[opIdx].weapons[weaponIndex];
    if (weapon) {
        document.getElementById(`${prefix}-atk`).value = weapon.atk;
        document.getElementById(`${prefix}-hit`).value = weapon.hit;
        document.getElementById(`${prefix}-normal-dmg`).value = weapon.normalDmg;
        document.getElementById(`${prefix}-crit-dmg`).value = weapon.critDmg;
        renderRuleBadges(document.getElementById(`${prefix}-weapon-rules`), weapon.rules, 'None');
    }
}

export function initTabHandling() {
}

function fightSideReady(side) {
    if (document.getElementById(`fight-custom${side}`).checked) return true;
    const team = document.getElementById(`fight-team${side}`).value !== '';
    const op = document.getElementById(`fight-op${side}`).value !== '';
    const weapon = document.getElementById(`fight-weapon${side}`).value !== '';
    return team && op && weapon;
}

export function updateCalculateButtonStates() {
    const shootMode = document.getElementById('shoot-mode')?.value || 'single';
    const shootCustom = shootMode !== 'compare' && document.getElementById('shoot-custom-stats').checked;
    const shootTeam = document.getElementById('shoot-team').value !== '';
    const shootOp = document.getElementById('shoot-operative').value !== '';
    const shootWeapon = document.getElementById('shoot-weapon').value;
    const shootWeapon2 = document.getElementById('shoot-weapon2').value;
    const shootReady = shootCustom || (shootMode === 'compare'
        ? (shootTeam && shootOp && shootWeapon !== '' && shootWeapon2 !== '')
        : (shootTeam && shootOp && shootWeapon !== ''));
    document.getElementById('shoot-calculate-btn').disabled = !shootReady;

    document.getElementById('fight-calculate-btn').disabled = !(fightSideReady(1) && fightSideReady(2));
}

export default { populateSelect, populateTeams, initTabHandling, updateCalculateButtonStates };

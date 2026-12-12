const GENERIC_DESCRIPTION = 'Team-specific keyword. No description is available in the current reference data.';

const RULES = new Map([
    ['accurate', {
        name: 'Accurate',
        description: 'Retain up to X attack dice as normal successes without rolling them. Multiple instances are treated as Accurate 2.',
        values: [1, 2],
        defaultValue: 1
    }],
    ['balanced', {
        name: 'Balanced',
        description: 'Re-roll one failed attack die.'
    }],
    ['blast', {
        name: 'Blast',
        description: 'Resolve the primary target, then each secondary target within X of it. Blast multi-target resolution is not modelled.'
    }],
    ['brutal', {
        name: 'Brutal',
        description: 'The opponent can only block with critical successes.'
    }],
    ['ceaseless', {
        name: 'Ceaseless',
        description: 'Re-roll attack dice that rolled a chosen result. The current model uses the selected face.',
        values: [1, 2, 3, 4, 5, 6],
        defaultValue: 1
    }],
    ['devastating', {
        name: 'Devastating',
        description: 'Each retained critical success immediately inflicts X damage and is not discarded. Distance-prefixed splash damage is not modelled.',
        values: [1, 2, 3, 4],
        defaultValue: 1
    }],
    ['heavy', {
        name: 'Heavy',
        description: 'Restricts movement when using the weapon. Movement restrictions are not modelled.'
    }],
    ['hot', {
        name: 'Hot',
        description: 'After use, roll a D6 and possibly suffer self-damage. Self-damage is not modelled.'
    }],
    ['lethal', {
        name: 'Lethal',
        description: 'Attack successes equal to or greater than X are critical successes.',
        values: [2, 3, 4, 5, 6],
        defaultValue: 5
    }],
    ['limited', {
        name: 'Limited',
        description: 'The weapon can be used X times per battle. Usage limits are not modelled.'
    }],
    ['obscured', {
        name: 'Obscured',
        description: 'Discard one success and retain all critical successes as normal successes. This overrides effects that would create critical successes and applies to shooting only.'
    }],
    ['piercing', {
        name: 'Piercing',
        description: 'The defender collects X fewer defence dice.',
        values: [1, 2, 3],
        defaultValue: 1
    }],
    ['piercingCrits', {
        name: 'Piercing Crits',
        description: 'As Piercing X, but only applies if the attacker retains at least one critical success.',
        values: [1, 2, 3],
        defaultValue: 1
    }],
    ['punishing', {
        name: 'Punishing',
        description: 'If the attacker retains any critical successes, it can retain one failed attack die as a normal success.'
    }],
    ['range', {
        name: 'Range',
        description: 'Only operatives within X are valid targets. Range is not modelled.'
    }],
    ['relentless', {
        name: 'Relentless',
        description: 'Re-roll any attack dice. The current model re-rolls failed dice.'
    }],
    ['rending', {
        name: 'Rending',
        description: 'If the attacker retains any critical successes, it can change one normal success into a critical success.'
    }],
    ['saturate', {
        name: 'Saturate',
        description: 'The defender cannot retain cover saves.'
    }],
    ['seek', {
        name: 'Seek',
        description: 'The target cannot use terrain for cover. Seek does not remove an existing cover save.'
    }],
    ['seekLight', {
        name: 'Seek Light',
        description: 'The target cannot use Light terrain for cover. Seek Light does not remove an existing cover save.'
    }],
    ['severe', {
        name: 'Severe',
        description: 'If the attacker does not retain any critical successes, it can change one normal success into a critical success.'
    }],
    ['shock', {
        name: 'Shock',
        description: 'The first critical strike in each sequence also discards one of the opponent’s unresolved successes.'
    }],
    ['silent', {
        name: 'Silent',
        description: 'The operative can perform the Shoot action while it has a Conceal order. Conceal-order interactions are not modelled.'
    }],
    ['stun', {
        name: 'Stun',
        description: 'A retained critical success reduces the target’s APL by 1. APL effects are not modelled.'
    }],
    ['torrent', {
        name: 'Torrent',
        description: 'Resolve the primary target, then other valid targets within X. Torrent multi-target resolution is not modelled.'
    }]
]);

const RULE_ALIASES = new Map([
    ['accurate', 'accurate'],
    ['balanced', 'balanced'],
    ['blast', 'blast'],
    ['brutal', 'brutal'],
    ['ceaseless', 'ceaseless'],
    ['devastating', 'devastating'],
    ['heavy', 'heavy'],
    ['hot', 'hot'],
    ['lethal', 'lethal'],
    ['limited', 'limited'],
    ['obscured', 'obscured'],
    ['piercingcrits', 'piercingCrits'],
    ['piercing', 'piercing'],
    ['punishing', 'punishing'],
    ['range', 'range'],
    ['rng', 'range'],
    ['relentless', 'relentless'],
    ['rending', 'rending'],
    ['saturate', 'saturate'],
    ['seeklight', 'seekLight'],
    ['seek', 'seek'],
    ['severe', 'severe'],
    ['shock', 'shock'],
    ['silent', 'silent'],
    ['stun', 'stun'],
    ['torrent', 'torrent']
]);

export const SHOOTING_ATTACKER_MODIFIER_RULES = [
    'accurate',
    'balanced',
    'ceaseless',
    'relentless',
    'lethal',
    'punishing',
    'rending',
    'severe',
    'piercing',
    'piercingCrits',
    'brutal',
    'devastating',
    'shock',
    'saturate',
    'seek',
    'seekLight'
];

export const SHOOTING_TARGET_MODIFIER_RULES = [
    'obscured'
];

export const SHOOTING_MODIFIER_RULES = [
    ...SHOOTING_ATTACKER_MODIFIER_RULES,
    ...SHOOTING_TARGET_MODIFIER_RULES
];

export const FIGHT_MODIFIER_RULES = [
    'accurate',
    'balanced',
    'ceaseless',
    'relentless',
    'lethal',
    'punishing',
    'rending',
    'severe',
    'brutal',
    'devastating',
    'shock'
];

function normalise(value) {
    return String(value).toLowerCase().replace(/[^a-z0-9]+/g, '');
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function findRuleKey(part) {
    const words = String(part).toLowerCase().match(/[a-z0-9]+/g);
    if (!words) return null;
    const candidates = [
        normalise(words.slice(0, 2).join('')),
        normalise(words[0])
    ];
    for (const candidate of candidates) {
        if (RULE_ALIASES.has(candidate)) return RULE_ALIASES.get(candidate);
    }
    return null;
}

function clampRuleValue(definition, value) {
    if (!definition.values) return null;
    if (value === null) return definition.defaultValue;
    if (definition.values.includes(value)) return value;
    return definition.values.reduce((closest, option) =>
        Math.abs(option - value) < Math.abs(closest - value) ? option : closest
    );
}

export function formatRuleLabel(key, value) {
    const definition = RULES.get(key);
    if (!definition) return String(value || '');
    if (key === 'lethal') return `${definition.name} ${value}+`;
    if (definition.values) return `${definition.name} ${value}`;
    return definition.name;
}

export function parseRuleKeywords(rules) {
    if (typeof rules !== 'string') return [];
    return rules
        .split(/[,;]+/)
        .map(part => part.trim())
        .filter(part => part && part !== '-')
        .map(part => {
            const key = findRuleKey(part);
            const definition = key ? RULES.get(key) : null;
            return {
                key,
                label: part,
                name: definition ? definition.name : part,
                description: definition ? definition.description : GENERIC_DESCRIPTION
            };
        });
}

export function formatRuleBadges(rules, emptyLabel = 'None') {
    const badges = parseRuleKeywords(rules);
    if (badges.length === 0) {
        return `<span class="rule-empty">${escapeHtml(emptyLabel)}</span>`;
    }
    return badges.map(badge =>
        `<button type="button" class="rule-badge" data-rule-name="${escapeHtml(badge.name)}" data-rule-description="${escapeHtml(badge.description)}">${escapeHtml(badge.label)}</button>`
    ).join('');
}

export function renderRuleBadges(container, rules, emptyLabel = 'None') {
    if (!container) return;
    container.dataset.rules = typeof rules === 'string' ? rules : '';
    container.innerHTML = formatRuleBadges(rules, emptyLabel);
}

export function renderContextModifiers(container, ruleKeys) {
    if (!container) return;
    const staticHtml = container.querySelector('[data-static-rule="true"]')?.outerHTML || '';
    container.innerHTML = staticHtml + ruleKeys.map(key => {
        const definition = RULES.get(key);
        if (!definition) return '';
        const inputId = `${container.id}-${key}`;
        const valueControl = definition.values
            ? `<select data-rule-value="${key}" aria-label="${escapeHtml(definition.name)} value">${definition.values.map(value =>
                `<option value="${value}"${value === definition.defaultValue ? ' selected' : ''}>${escapeHtml(key === 'lethal' ? `${value}+` : String(value))}</option>`
            ).join('')}</select>`
            : '';
        return `<div class="context-rule">
            <label for="${inputId}" title="${escapeHtml(definition.description)}">
                <input type="checkbox" id="${inputId}" data-rule="${key}">
                <span>${escapeHtml(definition.name)}</span>
            </label>
            ${valueControl}
        </div>`;
    }).join('');
}

export function collectContextRules(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return '';
    return Array.from(container.querySelectorAll('input[data-rule]:checked'))
        .map(input => {
            const key = input.dataset.rule;
            const definition = RULES.get(key);
            const select = container.querySelector(`select[data-rule-value="${key}"]`);
            const value = clampRuleValue(definition || {}, select ? Number(select.value) : null);
            return formatRuleLabel(key, value);
        })
        .filter(Boolean)
        .join(', ');
}

export function getContextState(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    return Array.from(container.querySelectorAll('input[data-rule]')).map(input => {
        const select = container.querySelector(`select[data-rule-value="${input.dataset.rule}"]`);
        return {
            rule: input.dataset.rule,
            checked: input.checked,
            value: select ? select.value : null
        };
    });
}

export function setContextState(containerId, state) {
    const container = document.getElementById(containerId);
    if (!container || !Array.isArray(state)) return;
    state.forEach(item => {
        const input = container.querySelector(`input[data-rule="${item.rule}"]`);
        if (input) input.checked = item.checked;
        const select = container.querySelector(`select[data-rule-value="${item.rule}"]`);
        if (select && item.value !== null) select.value = item.value;
    });
}

export function initRuleTooltips() {
    if (document.getElementById('rule-tooltip')) return;

    const tooltip = document.createElement('div');
    tooltip.id = 'rule-tooltip';
    tooltip.className = 'rule-tooltip';
    tooltip.hidden = true;
    tooltip.setAttribute('role', 'tooltip');
    const title = document.createElement('strong');
    const description = document.createElement('span');
    tooltip.append(title, description);
    document.body.appendChild(tooltip);

    let activeBadge = null;
    let pinned = false;

    const positionTooltip = () => {
        if (!activeBadge || tooltip.hidden) return;
        const rect = activeBadge.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        let left = Math.max(12, rect.left);
        let top = rect.bottom + 8;
        if (left + tooltipRect.width > window.innerWidth - 12) {
            left = window.innerWidth - tooltipRect.width - 12;
        }
        if (top + tooltipRect.height > window.innerHeight - 12) {
            top = rect.top - tooltipRect.height - 8;
        }
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${Math.max(12, top)}px`;
    };

    const show = (badge) => {
        activeBadge = badge;
        title.textContent = badge.dataset.ruleName || '';
        description.textContent = badge.dataset.ruleDescription || '';
        tooltip.hidden = false;
        requestAnimationFrame(positionTooltip);
    };

    const hide = () => {
        activeBadge = null;
        pinned = false;
        tooltip.hidden = true;
    };

    document.addEventListener('pointerover', event => {
        if (event.pointerType && event.pointerType !== 'mouse') return;
        const badge = event.target.closest?.('.rule-badge');
        if (badge) show(badge);
    });

    document.addEventListener('pointerout', event => {
        if (event.pointerType && event.pointerType !== 'mouse') return;
        const badge = event.target.closest?.('.rule-badge');
        if (badge && !pinned) hide();
    });

    document.addEventListener('focusin', event => {
        const badge = event.target.closest?.('.rule-badge');
        if (badge) show(badge);
    });

    document.addEventListener('focusout', event => {
        const badge = event.target.closest?.('.rule-badge');
        if (badge && !pinned) hide();
    });

    document.addEventListener('click', event => {
        const badge = event.target.closest?.('.rule-badge');
        if (badge) {
            event.preventDefault();
            if (pinned && activeBadge === badge) {
                hide();
                return;
            }
            show(badge);
            pinned = true;
            return;
        }
        if (!tooltip.contains(event.target)) hide();
    });

    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') hide();
    });

    window.addEventListener('scroll', positionTooltip, { passive: true });
    window.addEventListener('resize', positionTooltip);
}

export function getRuleDefinition(key) {
    return RULES.get(key) || null;
}

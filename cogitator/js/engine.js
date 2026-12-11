const STYLE_ATTACK = 'full_attack';
const STYLE_DEFEND = 'full_defense';
const STYLE_RANDOM = 'random';

const RULE_ALIASES = {
    accurate: 'accurate',
    balanced: 'balanced',
    blast: 'blast',
    brutal: 'brutal',
    ceaseless: 'ceaseless',
    devastating: 'devastating',
    heavy: 'heavy',
    hot: 'hot',
    lethal: 'lethal',
    limited: 'limited',
    obscured: 'obscured',
    piercingcrits: 'piercingCrits',
    piercing: 'piercing',
    punishing: 'punishing',
    range: 'range',
    relentless: 'relentless',
    rng: 'range',
    rending: 'rending',
    saturate: 'saturate',
    seeklight: 'seekLight',
    seek: 'seek',
    severe: 'severe',
    shock: 'shock',
    silent: 'silent',
    stun: 'stun',
    torrent: 'torrent'
};

const RULE_DEFAULTS = {
    accurate: 0,
    balanced: false,
    blast: 0,
    brutal: false,
    ceaseless: null,
    devastating: 0,
    heavy: false,
    hot: false,
    lethal: null,
    limited: 0,
    obscured: false,
    piercing: 0,
    piercingCrits: 0,
    punishing: false,
    range: 0,
    relentless: false,
    rending: false,
    saturate: false,
    seek: false,
    seekLight: false,
    severe: false,
    shock: false,
    silent: false,
    stun: false,
    torrent: 0
};

const SHOOTING_IMPACT_RULES = [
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
    'obscured',
    'saturate',
    'seek',
    'seekLight'
];

const FIGHT_IMPACT_RULES = [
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

const FIGHT_IMPACT_DICE_LIMIT = 16;

function clampInteger(value, min, max) {
    const number = Number.parseInt(value, 10);
    if (Number.isNaN(number)) return min;
    return Math.min(max, Math.max(min, number));
}

function normalizeRuleName(name) {
    return RULE_ALIASES[String(name).toLowerCase().replace(/[^a-z]/g, '')];
}

function setRuleValue(result, name, value) {
    const key = normalizeRuleName(name);
    if (!key) return;

    if (key === 'accurate') {
        const accurate = clampInteger(value || 1, 1, 2);
        result.accurate = result.accurate > 0 ? 2 : accurate;
    } else if (key === 'ceaseless') {
        result.ceaseless = clampInteger(value || 1, 1, 6);
    } else if (key === 'lethal') {
        result.lethal = clampInteger(value || 6, 2, 6);
    } else if (key === 'piercing' || key === 'piercingCrits' || key === 'devastating' || key === 'blast' || key === 'torrent' || key === 'range' || key === 'limited') {
        result[key] = Math.max(result[key], clampInteger(value || 1, 0, 99));
    } else if (Object.hasOwn(result, key)) {
        result[key] = true;
    }
}

function isRuleActive(rules, key) {
    const value = rules[key];
    const defaultValue = RULE_DEFAULTS[key];
    if (typeof defaultValue === 'boolean') return value === true;
    if (defaultValue === null) return value !== null && value !== 0;
    return Number(value) > 0;
}

function withoutRule(rules, key) {
    return { ...rules, [key]: RULE_DEFAULTS[key] };
}

function getDevastatingStats(attackDistribution, rules) {
    const value = rules.devastating || 0;
    const distribution = new Map();
    let expectedDamage = 0;
    let chance = 0;
    let maxDamage = 0;

    for (const attack of attackDistribution) {
        const bonusDamage = attack.crit * value;
        distribution.set(bonusDamage, (distribution.get(bonusDamage) || 0) + attack.prob);
        expectedDamage += bonusDamage * attack.prob;
        if (bonusDamage > 0) chance += attack.prob;
        maxDamage = Math.max(maxDamage, bonusDamage);
    }

    let modeDamage = 0;
    let modeProbability = -1;
    for (const [damage, probability] of distribution) {
        if (probability > modeProbability) {
            modeDamage = damage;
            modeProbability = probability;
        }
    }

    return {
        value,
        distribution: mapToProbabilityObject(distribution),
        expectedDamage,
        chance,
        maxDamage,
        modeDamage
    };
}

function normalizeRules(rules) {
    const result = { ...RULE_DEFAULTS };
    if (!rules) return result;

    if (typeof rules === 'string') {
        rules.split(/[,;\n]+/).forEach(part => {
            const cleaned = part.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
            if (!cleaned) return;
            const match = cleaned.match(/^(piercing crits|seek light)\b(?:\s+(\d+)\s*\+?)?/) ||
                cleaned.match(/^([a-z]+)(?:\s+(\d+)\s*\+?)?/);
            if (!match) return;
            setRuleValue(result, match[1], match[2]);
        });
        return result;
    }

    if (Array.isArray(rules)) {
        rules.forEach(rule => {
            if (typeof rule === 'string') {
                setRuleValue(result, rule, null);
            } else if (rule && typeof rule === 'object') {
                setRuleValue(result, rule.name, rule.value);
            }
        });
        return result;
    }

    if (typeof rules === 'object') {
        Object.entries(rules).forEach(([name, value]) => {
            if (value === false || value === null || value === 0 || value === '') return;
            setRuleValue(result, name, typeof value === 'number' ? value : null);
        });
    }

    return result;
}

function countFacesAtLeast(minFace, maxFace, threshold) {
    let count = 0;
    for (let face = minFace; face <= maxFace; face++) {
        if (face >= threshold) count++;
    }
    return count;
}

function getDefenseNormalFaces(defValue) {
    const def = Math.min(6, Math.max(1, defValue));
    return countFacesAtLeast(1, 5, def);
}

function buildDiceDistribution(count, normalFaces, criticalFaces = 1) {
    const pNormal = normalFaces / 6;
    const pCritical = criticalFaces / 6;
    const pFail = 1 - pNormal - pCritical;
    let states = new Map([['0,0', 1]]);

    for (let die = 0; die < count; die++) {
        const next = new Map();
        for (const [key, probability] of states) {
            const [normal, critical] = key.split(',').map(Number);
            const add = (n, c, p) => {
                if (p === 0) return;
                const nextKey = `${n},${c}`;
                next.set(nextKey, (next.get(nextKey) || 0) + probability * p);
            };
            add(normal + 1, critical, pNormal);
            add(normal, critical + 1, pCritical);
            add(normal, critical, pFail);
        }
        states = next;
    }

    return [...states].map(([key, probability]) => {
        const [normal, critical] = key.split(',').map(Number);
        return { normal, crit: critical, prob: probability };
    });
}

function getAttackFaceOutcome(face, hit, criticalThreshold) {
    if (face < hit) return 'fail';
    return face >= criticalThreshold ? 'crit' : 'normal';
}

function getAttackDistribution(count, hitValue, rulesInput) {
    const rules = normalizeRules(rulesInput);
    const attackCount = Math.max(0, Number.parseInt(count, 10) || 0);
    const hit = clampInteger(hitValue, 1, 6);
    const criticalThreshold = Math.max(hit, rules.lethal || 6);
    const accurate = Math.min(attackCount, rules.accurate);
    const rolledCount = attackCount - accurate;
    let states = new Map([[`0,0,${rules.balanced ? 1 : 0}`, 1]]);

    for (let die = 0; die < rolledCount; die++) {
        const next = new Map();
        for (const [key, probability] of states) {
            const [normal, critical, balancedAvailable] = key.split(',').map(Number);

            const add = (n, c, available, p) => {
                const nextKey = `${n},${c},${available}`;
                next.set(nextKey, (next.get(nextKey) || 0) + probability * p);
            };

            for (let face = 1; face <= 6; face++) {
                const outcome = getAttackFaceOutcome(face, hit, criticalThreshold);
                const forcedReroll = (rules.relentless && outcome === 'fail') ||
                    (rules.ceaseless !== null && face === rules.ceaseless);

                if (forcedReroll) {
                    for (let rerollFace = 1; rerollFace <= 6; rerollFace++) {
                        const rerollOutcome = getAttackFaceOutcome(rerollFace, hit, criticalThreshold);
                        add(
                            normal + (rerollOutcome === 'normal' ? 1 : 0),
                            critical + (rerollOutcome === 'crit' ? 1 : 0),
                            balancedAvailable,
                            1 / 36
                        );
                    }
                } else if (balancedAvailable && outcome === 'fail') {
                    for (let rerollFace = 1; rerollFace <= 6; rerollFace++) {
                        const rerollOutcome = getAttackFaceOutcome(rerollFace, hit, criticalThreshold);
                        add(
                            normal + (rerollOutcome === 'normal' ? 1 : 0),
                            critical + (rerollOutcome === 'crit' ? 1 : 0),
                            0,
                            1 / 36
                        );
                    }
                } else {
                    add(
                        normal + (outcome === 'normal' ? 1 : 0),
                        critical + (outcome === 'crit' ? 1 : 0),
                        balancedAvailable,
                        1 / 6
                    );
                }
            }
        }
        states = next;
    }

    const results = new Map();
    for (const [key, probability] of states) {
        const [rolledNormal, rolledCrit] = key.split(',').map(Number);
        let normal = rolledNormal + accurate;
        let critical = rolledCrit;
        const misses = Math.max(0, attackCount - normal - critical);

        if (rules.obscured) {
            const successes = normal + critical;
            normal = Math.max(0, successes - 1);
            critical = 0;
        } else if (critical > 0) {
            if (rules.punishing && misses > 0) normal++;
            if (rules.rending && normal > 0) {
                normal--;
                critical++;
            }
        } else if (rules.severe && normal > 0) {
            normal--;
            critical++;
        }

        const resultKey = `${normal},${critical}`;
        results.set(resultKey, (results.get(resultKey) || 0) + probability);
    }

    return [...results].map(([key, probability]) => {
        const [normal, critical] = key.split(',').map(Number);
        return { normal, crit: critical, prob: probability };
    });
}

function getDefenseDistribution(defValue, cover, rulesInput, attackHasCrit = false) {
    const rules = normalizeRules(rulesInput);
    const effectiveCover = cover && !rules.saturate && !rules.seek && !rules.seekLight;
    const piercing = rules.piercing + (attackHasCrit ? rules.piercingCrits : 0);
    const rolledCount = Math.max(0, (effectiveCover ? 2 : 3) - piercing);
    const rolled = buildDiceDistribution(rolledCount, getDefenseNormalFaces(defValue), 1);
    if (!effectiveCover) return rolled;
    return rolled.map(outcome => ({
        normal: outcome.normal + 1,
        crit: outcome.crit,
        prob: outcome.prob
    }));
}

function getShootingDamage(attack, defense, normalDmg, critDmg, rulesInput) {
    const rules = normalizeRules(rulesInput);
    const attackNormals = attack.normal;
    const attackCrits = attack.crit;
    let defenseNormals = defense.normal;
    let defenseCrits = defense.crit;
    let best = Infinity;

    if (rules.shock && attackCrits > 0) {
        if (defenseNormals > 0) {
            defenseNormals--;
        } else if (defenseCrits > 0) {
            defenseCrits--;
        }
    }

    for (let critsBlockedByCrits = 0; critsBlockedByCrits <= Math.min(defenseCrits, attackCrits); critsBlockedByCrits++) {
        const critsAfterCritSaves = attackCrits - critsBlockedByCrits;
        const critSavesAfterCrits = defenseCrits - critsBlockedByCrits;

        for (let normalsBlockedByCrits = 0; normalsBlockedByCrits <= Math.min(critSavesAfterCrits, attackNormals); normalsBlockedByCrits++) {
            const normalsAfterCritSaves = attackNormals - normalsBlockedByCrits;
            const maxCritsBlockedByNormals = rules.brutal
                ? 0
                : Math.min(Math.floor(defenseNormals / 2), critsAfterCritSaves);

            for (let critsBlockedByNormals = 0; critsBlockedByNormals <= maxCritsBlockedByNormals; critsBlockedByNormals++) {
                const remainingCrits = critsAfterCritSaves - critsBlockedByNormals;
                const normalsAvailableToBlock = rules.brutal ? 0 : defenseNormals - (critsBlockedByNormals * 2);
                const remainingNormals = Math.max(0, normalsAfterCritSaves - normalsAvailableToBlock);
                const damage = (remainingNormals * normalDmg) + (remainingCrits * critDmg);
                if (damage < best) best = damage;
            }
        }
    }

    return best;
}

function attackDistributionToObject(attackDistribution) {
    const result = {};
    for (const outcome of attackDistribution) {
        result[`${outcome.normal}:${outcome.crit}`] = {
            normal: outcome.normal,
            crit: outcome.crit,
            prob: outcome.prob
        };
    }
    return result;
}

function mapToProbabilityObject(distribution) {
    const result = {};
    for (const [key, probability] of distribution) {
        result[key] = probability;
    }
    return result;
}

function getShootingAnalysis(weapon, defValue, cover) {
    const rules = normalizeRules(weapon.rules);
    const attackDistribution = getAttackDistribution(weapon.atk, weapon.hit, rules);
    const defenseDistributionWithoutCrit = getDefenseDistribution(defValue, cover, rules, false);
    const defenseDistributionWithCrit = getDefenseDistribution(defValue, cover, rules, true);
    const damageDistribution = new Map();
    const baseDamageDistribution = new Map();
    const devastatingOutcomeDistribution = new Map();
    let avgNormalHits = 0;
    let avgCritHits = 0;
    let avgDefNormal = 0;
    let avgDefCrit = 0;
    let expectedDamage = 0;
    let expectedBaseDamage = 0;

    for (const attack of attackDistribution) {
        avgNormalHits += attack.normal * attack.prob;
        avgCritHits += attack.crit * attack.prob;

        const defenseDistribution = attack.crit > 0
            ? defenseDistributionWithCrit
            : defenseDistributionWithoutCrit;

        for (const defense of defenseDistribution) {
            const baseDamage = getShootingDamage(attack, defense, weapon.normalDmg, weapon.critDmg, rules);
            const devastatingBonus = attack.crit * rules.devastating;
            const damage = baseDamage + devastatingBonus;
            const probability = attack.prob * defense.prob;
            damageDistribution.set(damage, (damageDistribution.get(damage) || 0) + probability);
            baseDamageDistribution.set(baseDamage, (baseDamageDistribution.get(baseDamage) || 0) + probability);
            if (devastatingBonus > 0) {
                devastatingOutcomeDistribution.set(
                    damage,
                    (devastatingOutcomeDistribution.get(damage) || 0) + probability
                );
            }
        }
    }

    for (const defense of defenseDistributionWithoutCrit) {
        avgDefNormal += defense.normal * defense.prob;
        avgDefCrit += defense.crit * defense.prob;
    }

    for (const [damage, probability] of damageDistribution) {
        expectedDamage += damage * probability;
    }

    for (const [damage, probability] of baseDamageDistribution) {
        expectedBaseDamage += damage * probability;
    }

    const damageValues = [...damageDistribution.keys()];

    return {
        hitDistribution: attackDistributionToObject(attackDistribution),
        damageDistribution: mapToProbabilityObject(damageDistribution),
        baseDamageDistribution: mapToProbabilityObject(baseDamageDistribution),
        devastatingOutcomeDistribution: mapToProbabilityObject(devastatingOutcomeDistribution),
        minDamage: damageValues.length ? Math.min(...damageValues) : 0,
        maxDamage: damageValues.length ? Math.max(...damageValues) : 0,
        expectedDamage,
        expectedBaseDamage,
        expectedRawDamage: (avgNormalHits * weapon.normalDmg) + (avgCritHits * (weapon.critDmg + rules.devastating)),
        devastating: getDevastatingStats(attackDistribution, rules),
        avgNormalHits,
        avgCritHits,
        avgDefNormal,
        avgDefCrit
    };
}

function getShootingKeywordImpacts(weapon, defValue, cover, currentAnalysis) {
    const rules = normalizeRules(weapon.rules);
    const current = currentAnalysis || getShootingAnalysis(weapon, defValue, cover);

    return SHOOTING_IMPACT_RULES
        .filter(key => isRuleActive(rules, key))
        .map(key => {
            const baseline = getShootingAnalysis(
                { ...weapon, rules: withoutRule(rules, key) },
                defValue,
                cover
            );

            return {
                key,
                value: rules[key],
                expectedDamageDelta: current.expectedDamage - baseline.expectedDamage,
                expectedNormalDelta: current.avgNormalHits - baseline.avgNormalHits,
                expectedCritDelta: current.avgCritHits - baseline.avgCritHits,
                expectedDefNormalDelta: current.avgDefNormal - baseline.avgDefNormal,
                expectedDefCritDelta: current.avgDefCrit - baseline.avgDefCrit
            };
        });
}

function normalizeStyle(style) {
    if (style === STYLE_ATTACK) return STYLE_ATTACK;
    if (style === STYLE_DEFEND || style === 'full_defend') return STYLE_DEFEND;
    return STYLE_RANDOM;
}

function canBlock(own, opponent, brutal) {
    if (brutal) return opponent.crit > 0;
    if (own.crit > 0) return opponent.crit > 0 || opponent.normal > 0;
    if (own.normal > 0) return opponent.normal > 0;
    return false;
}

function getBlockTypes(own, opponent, brutal) {
    if (brutal) {
        if (opponent.crit === 0) return null;
        if (own.crit > 0) return ['crit', 'crit'];
        if (own.normal > 0) return ['normal', 'crit'];
        return null;
    }
    if (own.crit > 0 && opponent.crit > 0) return ['crit', 'crit'];
    if (own.normal > 0 && opponent.normal > 0) return ['normal', 'normal'];
    if (own.crit > 0 && opponent.normal > 0) return ['crit', 'normal'];
    return null;
}

function getActionOptions(own, opponent, style, brutal) {
    const blockPossible = canBlock(own, opponent, brutal);

    if (style === STYLE_ATTACK) {
        return [{ action: 'strike', prob: 1 }];
    }

    if (style === STYLE_DEFEND) {
        return [{ action: blockPossible ? 'block' : 'strike', prob: 1 }];
    }

    if (blockPossible) {
        return [
            { action: 'block', prob: 0.5 },
            { action: 'strike', prob: 0.5 }
        ];
    }

    return [{ action: 'strike', prob: 1 }];
}

function resolveFightPools(an, ac, bn, bc, turn, styleA, styleB, weaponA, weaponB, rulesA, rulesB, shockUsedA, shockUsedB, memo) {
    const key = `${an},${ac},${bn},${bc},${turn},${shockUsedA ? 1 : 0},${shockUsedB ? 1 : 0}`;
    if (memo.has(key)) return memo.get(key);

    let result;

    if (an + ac === 0 && bn + bc === 0) {
        result = new Map([['0,0', 1]]);
    } else if (turn === 0 && an + ac === 0) {
        result = resolveFightPools(an, ac, bn, bc, 1, styleA, styleB, weaponA, weaponB, rulesA, rulesB, shockUsedA, shockUsedB, memo);
    } else if (turn === 1 && bn + bc === 0) {
        result = resolveFightPools(an, ac, bn, bc, 0, styleA, styleB, weaponA, weaponB, rulesA, rulesB, shockUsedA, shockUsedB, memo);
    } else {
        const own = turn === 0 ? { normal: an, crit: ac } : { normal: bn, crit: bc };
        const opponent = turn === 0 ? { normal: bn, crit: bc } : { normal: an, crit: ac };
        const style = turn === 0 ? styleA : styleB;
        const ownRules = turn === 0 ? rulesA : rulesB;
        const opponentRules = turn === 0 ? rulesB : rulesA;
        const options = getActionOptions(own, opponent, style, opponentRules.brutal);

        result = new Map();

        for (const option of options) {
            let nextAn = an;
            let nextAc = ac;
            let nextBn = bn;
            let nextBc = bc;
            let nextShockA = shockUsedA;
            let nextShockB = shockUsedB;
            let damageA = 0;
            let damageB = 0;

            if (option.action === 'strike') {
                let struckWithCrit = false;

                if (turn === 0) {
                    if (ac > 0) {
                        nextAc--;
                        damageA = weaponA.critDmg;
                        struckWithCrit = true;
                    } else {
                        nextAn--;
                        damageA = weaponA.normalDmg;
                    }
                } else if (bc > 0) {
                    nextBc--;
                    damageB = weaponB.critDmg;
                    struckWithCrit = true;
                } else {
                    nextBn--;
                    damageB = weaponB.normalDmg;
                }

                if (struckWithCrit && ownRules.shock && (turn === 0 ? !nextShockA : !nextShockB)) {
                    if (turn === 0) {
                        if (nextBn > 0) nextBn--;
                        else if (nextBc > 0) nextBc--;
                        nextShockA = true;
                    } else {
                        if (nextAn > 0) nextAn--;
                        else if (nextAc > 0) nextAc--;
                        nextShockB = true;
                    }
                }
            } else {
                const types = getBlockTypes(own, opponent, opponentRules.brutal);
                if (types) {
                    if (turn === 0) {
                        if (types[0] === 'crit') nextAc--; else nextAn--;
                        if (types[1] === 'crit') nextBc--; else nextBn--;
                    } else {
                        if (types[0] === 'crit') nextBc--; else nextBn--;
                        if (types[1] === 'crit') nextAc--; else nextAn--;
                    }
                }
            }

            const nextResult = resolveFightPools(
                nextAn,
                nextAc,
                nextBn,
                nextBc,
                1 - turn,
                styleA,
                styleB,
                weaponA,
                weaponB,
                rulesA,
                rulesB,
                nextShockA,
                nextShockB,
                memo
            );
            for (const [outcomeKey, probability] of nextResult) {
                const [nextDamageA, nextDamageB] = outcomeKey.split(',').map(Number);
                const newKey = `${nextDamageA + damageA},${nextDamageB + damageB}`;
                result.set(newKey, (result.get(newKey) || 0) + (option.prob * probability));
            }
        }
    }

    memo.set(key, result);
    return result;
}

function normalizeFightStyles(attackerStyle = STYLE_ATTACK, defenderStyle) {
    if (defenderStyle === undefined) {
        defenderStyle = attackerStyle;
        attackerStyle = STYLE_ATTACK;
    }
    return {
        attackerStyle: normalizeStyle(attackerStyle),
        defenderStyle: normalizeStyle(defenderStyle)
    };
}

function getFightExchange(weaponA, weaponB, styleA, styleB) {
    const rulesA = normalizeRules(weaponA.rules);
    const rulesB = normalizeRules(weaponB.rules);
    const attackA = getAttackDistribution(weaponA.atk, weaponA.hit, rulesA);
    const attackB = getAttackDistribution(weaponB.atk, weaponB.hit, rulesB);
    const memo = new Map();
    const joint = new Map();
    const baseJoint = new Map();
    const attackerDevastatingJoint = new Map();
    const defenderDevastatingJoint = new Map();

    for (const attackOutcomeA of attackA) {
        for (const attackOutcomeB of attackB) {
            const rollProbability = attackOutcomeA.prob * attackOutcomeB.prob;
            const devastatingA = attackOutcomeA.crit * rulesA.devastating;
            const devastatingB = attackOutcomeB.crit * rulesB.devastating;
            const outcome = resolveFightPools(
                attackOutcomeA.normal,
                attackOutcomeA.crit,
                attackOutcomeB.normal,
                attackOutcomeB.crit,
                0,
                normalizeStyle(styleA),
                normalizeStyle(styleB),
                weaponA,
                weaponB,
                rulesA,
                rulesB,
                false,
                false,
                memo
            );

            for (const [key, probability] of outcome) {
                const [damageToDefender, damageToAttacker] = key.split(',').map(Number);
                const probabilityWithRolls = rollProbability * probability;
                baseJoint.set(key, (baseJoint.get(key) || 0) + probabilityWithRolls);

                const newKey = `${damageToDefender + devastatingA},${damageToAttacker + devastatingB}`;
                joint.set(newKey, (joint.get(newKey) || 0) + probabilityWithRolls);
                if (devastatingA > 0) {
                    attackerDevastatingJoint.set(
                        newKey,
                        (attackerDevastatingJoint.get(newKey) || 0) + probabilityWithRolls
                    );
                }
                if (devastatingB > 0) {
                    defenderDevastatingJoint.set(
                        newKey,
                        (defenderDevastatingJoint.get(newKey) || 0) + probabilityWithRolls
                    );
                }
            }
        }
    }

    return {
        joint,
        baseJoint,
        attackerDevastatingJoint,
        defenderDevastatingJoint,
        attackA,
        attackB,
        rulesA,
        rulesB
    };
}

function getFightingAnalysis(attacker, defender, attackerStyle = STYLE_ATTACK, defenderStyle) {
    const styles = normalizeFightStyles(attackerStyle, defenderStyle);
    const exchange = getFightExchange(attacker, defender, styles.attackerStyle, styles.defenderStyle);
    const attackerDistribution = new Map();
    const defenderDistribution = new Map();
    const attackerBaseDistribution = new Map();
    const defenderBaseDistribution = new Map();
    const attackerDevastatingOutcomeDistribution = new Map();
    const defenderDevastatingOutcomeDistribution = new Map();
    let expectedDamage = 0;
    let expectedTaken = 0;

    for (const [key, probability] of exchange.joint) {
        const [damageToDefender, damageToAttacker] = key.split(',').map(Number);
        attackerDistribution.set(damageToDefender, (attackerDistribution.get(damageToDefender) || 0) + probability);
        defenderDistribution.set(damageToAttacker, (defenderDistribution.get(damageToAttacker) || 0) + probability);
        expectedDamage += damageToDefender * probability;
        expectedTaken += damageToAttacker * probability;
    }

    for (const [key, probability] of exchange.baseJoint) {
        const [damageToDefender, damageToAttacker] = key.split(',').map(Number);
        attackerBaseDistribution.set(damageToDefender, (attackerBaseDistribution.get(damageToDefender) || 0) + probability);
        defenderBaseDistribution.set(damageToAttacker, (defenderBaseDistribution.get(damageToAttacker) || 0) + probability);
    }

    for (const [key, probability] of exchange.attackerDevastatingJoint) {
        const [damageToDefender] = key.split(',').map(Number);
        attackerDevastatingOutcomeDistribution.set(
            damageToDefender,
            (attackerDevastatingOutcomeDistribution.get(damageToDefender) || 0) + probability
        );
    }

    for (const [key, probability] of exchange.defenderDevastatingJoint) {
        const [, damageToAttacker] = key.split(',').map(Number);
        defenderDevastatingOutcomeDistribution.set(
            damageToAttacker,
            (defenderDevastatingOutcomeDistribution.get(damageToAttacker) || 0) + probability
        );
    }

    const damageValues = [...attackerDistribution.keys()];

    return {
        attackerDistribution: mapToProbabilityObject(attackerDistribution),
        defenderDistribution: mapToProbabilityObject(defenderDistribution),
        attackerBaseDistribution: mapToProbabilityObject(attackerBaseDistribution),
        defenderBaseDistribution: mapToProbabilityObject(defenderBaseDistribution),
        attackerDevastatingOutcomeDistribution: mapToProbabilityObject(attackerDevastatingOutcomeDistribution),
        defenderDevastatingOutcomeDistribution: mapToProbabilityObject(defenderDevastatingOutcomeDistribution),
        attackerDevastating: getDevastatingStats(exchange.attackA, exchange.rulesA),
        defenderDevastating: getDevastatingStats(exchange.attackB, exchange.rulesB),
        minDamage: damageValues.length ? Math.min(...damageValues) : 0,
        maxDamage: damageValues.length ? Math.max(...damageValues) : 0,
        expectedDamage,
        expectedTaken
    };
}

function getFightingKeywordImpacts(attacker, defender, attackerStyle, defenderStyle, currentAnalysis) {
    const styles = normalizeFightStyles(attackerStyle, defenderStyle);
    const attackerRules = normalizeRules(attacker.rules);
    const defenderRules = normalizeRules(defender.rules);
    const requested = [
        ...FIGHT_IMPACT_RULES
            .filter(key => isRuleActive(attackerRules, key))
            .map(key => ({ side: 'attacker', key, value: attackerRules[key] })),
        ...FIGHT_IMPACT_RULES
            .filter(key => isRuleActive(defenderRules, key))
            .map(key => ({ side: 'defender', key, value: defenderRules[key] }))
    ];

    if (requested.length === 0) {
        return { skipped: false, limit: FIGHT_IMPACT_DICE_LIMIT, totalDice: 0, impacts: [] };
    }

    const totalDice = (Number.parseInt(attacker.atk, 10) || 0) + (Number.parseInt(defender.atk, 10) || 0);
    if (totalDice > FIGHT_IMPACT_DICE_LIMIT) {
        return { skipped: true, limit: FIGHT_IMPACT_DICE_LIMIT, totalDice, impacts: [] };
    }

    const current = currentAnalysis || getFightingAnalysis(
        attacker,
        defender,
        styles.attackerStyle,
        styles.defenderStyle
    );

    const impacts = requested.map(({ side, key, value }) => {
        const baseline = side === 'attacker'
            ? getFightingAnalysis(
                { ...attacker, rules: withoutRule(attackerRules, key) },
                defender,
                styles.attackerStyle,
                styles.defenderStyle
            )
            : getFightingAnalysis(
                attacker,
                { ...defender, rules: withoutRule(defenderRules, key) },
                styles.attackerStyle,
                styles.defenderStyle
            );

        return {
            side,
            key,
            value,
            expectedDamageDelta: current.expectedDamage - baseline.expectedDamage,
            expectedTakenDelta: current.expectedTaken - baseline.expectedTaken
        };
    });

    return { skipped: false, limit: FIGHT_IMPACT_DICE_LIMIT, totalDice, impacts };
}

function toCumulativeAttackOutcomes(weapon) {
    const distribution = getAttackDistribution(weapon.atk, weapon.hit, weapon.rules);
    let cumulative = 0;
    return distribution.map(outcome => {
        cumulative += outcome.prob;
        return { ...outcome, cumulative };
    });
}

function sampleOutcome(outcomes) {
    const roll = Math.random();
    for (const outcome of outcomes) {
        if (roll <= outcome.cumulative) return outcome;
    }
    return outcomes[outcomes.length - 1];
}

function resolveFightForWounds(poolFirst, weaponFirst, poolSecond, weaponSecond, styleFirst, styleSecond, woundsFirst, woundsSecond) {
    const rulesFirst = normalizeRules(weaponFirst.rules);
    const rulesSecond = normalizeRules(weaponSecond.rules);
    let firstNormal = poolFirst.normal;
    let firstCrit = poolFirst.crit;
    let secondNormal = poolSecond.normal;
    let secondCrit = poolSecond.crit;
    let firstWounds = woundsFirst - (secondCrit * rulesSecond.devastating);
    let secondWounds = woundsSecond - (firstCrit * rulesFirst.devastating);
    let firstShockUsed = false;
    let secondShockUsed = false;
    let turn = 0;

    while (firstWounds > 0 && secondWounds > 0 && (firstNormal + firstCrit + secondNormal + secondCrit) > 0) {
        if (turn === 0 && firstNormal + firstCrit === 0) {
            turn = 1;
            continue;
        }
        if (turn === 1 && secondNormal + secondCrit === 0) {
            turn = 0;
            continue;
        }

        const own = turn === 0
            ? { normal: firstNormal, crit: firstCrit }
            : { normal: secondNormal, crit: secondCrit };
        const opponent = turn === 0
            ? { normal: secondNormal, crit: secondCrit }
            : { normal: firstNormal, crit: firstCrit };
        const style = turn === 0 ? styleFirst : styleSecond;
        const ownRules = turn === 0 ? rulesFirst : rulesSecond;
        const opponentRules = turn === 0 ? rulesSecond : rulesFirst;
        const options = getActionOptions(own, opponent, style, opponentRules.brutal);
        const roll = Math.random();
        let selected = options[options.length - 1];
        let cumulative = 0;
        for (const option of options) {
            cumulative += option.prob;
            if (roll <= cumulative) {
                selected = option;
                break;
            }
        }

        if (selected.action === 'strike') {
            let struckWithCrit = false;

            if (turn === 0) {
                if (firstCrit > 0) {
                    firstCrit--;
                    secondWounds -= weaponFirst.critDmg;
                    struckWithCrit = true;
                } else {
                    firstNormal--;
                    secondWounds -= weaponFirst.normalDmg;
                }
            } else if (secondCrit > 0) {
                secondCrit--;
                firstWounds -= weaponSecond.critDmg;
                struckWithCrit = true;
            } else {
                secondNormal--;
                firstWounds -= weaponSecond.normalDmg;
            }

            if (struckWithCrit && ownRules.shock && (turn === 0 ? !firstShockUsed : !secondShockUsed)) {
                if (turn === 0) {
                    if (secondNormal > 0) secondNormal--;
                    else if (secondCrit > 0) secondCrit--;
                    firstShockUsed = true;
                } else {
                    if (firstNormal > 0) firstNormal--;
                    else if (firstCrit > 0) firstCrit--;
                    secondShockUsed = true;
                }
            }
        } else {
            const types = getBlockTypes(own, opponent, opponentRules.brutal);
            if (types) {
                if (turn === 0) {
                    if (types[0] === 'crit') firstCrit--; else firstNormal--;
                    if (types[1] === 'crit') secondCrit--; else secondNormal--;
                } else {
                    if (types[0] === 'crit') secondCrit--; else secondNormal--;
                    if (types[1] === 'crit') firstCrit--; else firstNormal--;
                }
            }
        }

        turn = 1 - turn;
    }

    return {
        firstWounds: Math.max(0, firstWounds),
        secondWounds: Math.max(0, secondWounds)
    };
}

export const ProbabilityEngine = {
    getShootingAnalysis(weapon, defValue, cover) {
        return getShootingAnalysis(weapon, defValue, cover);
    },

    getShootingKeywordImpacts(weapon, defValue, cover, currentAnalysis) {
        return getShootingKeywordImpacts(weapon, defValue, cover, currentAnalysis);
    },

    getShootingSuccessDistribution(weapon) {
        return attackDistributionToObject(getAttackDistribution(weapon.atk, weapon.hit, weapon.rules));
    },

    normalizeRules(rules) {
        return normalizeRules(rules);
    },

    calculateShootingMinMax(weapon, defValue, cover) {
        const analysis = getShootingAnalysis(weapon, defValue, cover);
        return {
            minDamage: analysis.minDamage,
            maxDamage: analysis.maxDamage,
            expectedDamage: analysis.expectedDamage,
            expectedRawDamage: analysis.expectedRawDamage,
            avgNormalHits: analysis.avgNormalHits,
            avgCritHits: analysis.avgCritHits,
            avgDefNormal: analysis.avgDefNormal,
            avgDefCrit: analysis.avgDefCrit
        };
    },

    simulateShootingDistribution(weapon, defValue, cover) {
        return getShootingAnalysis(weapon, defValue, cover).damageDistribution;
    },

    getFightingAnalysis(attacker, defender, attackerStyle, defenderStyle) {
        return getFightingAnalysis(attacker, defender, attackerStyle, defenderStyle);
    },

    getFightingKeywordImpacts(attacker, defender, attackerStyle, defenderStyle, currentAnalysis) {
        return getFightingKeywordImpacts(attacker, defender, attackerStyle, defenderStyle, currentAnalysis);
    },

    simulateFighting(attacker, defender, attackerStyle, defenderStyle) {
        return getFightingAnalysis(attacker, defender, attackerStyle, defenderStyle).attackerDistribution;
    },

    simulateFightingExchange(attacker, defender, attackerStyle, defenderStyle) {
        return getFightingAnalysis(attacker, defender, attackerStyle, defenderStyle);
    }
};

export const MockFightSimulator = {
    simulate(weapon1, wounds1, weapon2, wounds2, style1 = 'average', style2 = 'average', iterations = 10000) {
        const normalizedStyle1 = normalizeStyle(style1);
        const normalizedStyle2 = normalizeStyle(style2);
        const outcomes1 = toCumulativeAttackOutcomes(weapon1);
        const outcomes2 = toCumulativeAttackOutcomes(weapon2);
        let attackerWins = 0;
        let totalRounds = 0;
        let totalWounds1Lost = 0;
        let totalWounds2Lost = 0;
        const roundsDistribution = {};
        const wounds1LostDistribution = {};
        const wounds2LostDistribution = {};

        for (let iteration = 0; iteration < iterations; iteration++) {
            let currentWounds1 = wounds1;
            let currentWounds2 = wounds2;
            let rounds = 0;
            let firstPlayer = 0;

            while (currentWounds1 > 0 && currentWounds2 > 0 && rounds < 1000) {
                rounds++;
                const pool1 = sampleOutcome(outcomes1);
                const pool2 = sampleOutcome(outcomes2);

                if (firstPlayer === 0) {
                    const result = resolveFightForWounds(
                        pool1,
                        weapon1,
                        pool2,
                        weapon2,
                        normalizedStyle1,
                        normalizedStyle2,
                        currentWounds1,
                        currentWounds2
                    );
                    currentWounds1 = result.firstWounds;
                    currentWounds2 = result.secondWounds;
                } else {
                    const result = resolveFightForWounds(
                        pool2,
                        weapon2,
                        pool1,
                        weapon1,
                        normalizedStyle2,
                        normalizedStyle1,
                        currentWounds2,
                        currentWounds1
                    );
                    currentWounds2 = result.firstWounds;
                    currentWounds1 = result.secondWounds;
                }

                firstPlayer = 1 - firstPlayer;
            }

            if (currentWounds1 > 0 && currentWounds2 <= 0) attackerWins++;
            totalRounds += rounds;
            const lost1 = wounds1 - currentWounds1;
            const lost2 = wounds2 - currentWounds2;
            totalWounds1Lost += lost1;
            totalWounds2Lost += lost2;
            roundsDistribution[rounds] = (roundsDistribution[rounds] || 0) + 1;
            wounds1LostDistribution[lost1] = (wounds1LostDistribution[lost1] || 0) + 1;
            wounds2LostDistribution[lost2] = (wounds2LostDistribution[lost2] || 0) + 1;
        }

        const normalize = (dist) => {
            const out = {};
            for (const key in dist) out[key] = dist[key] / iterations;
            return out;
        };

        return {
            attackerWinRate: attackerWins / iterations,
            avgRounds: totalRounds / iterations,
            avgWounds1Lost: totalWounds1Lost / iterations,
            avgWounds2Lost: totalWounds2Lost / iterations,
            roundsDistribution: normalize(roundsDistribution),
            wounds1LostDistribution: normalize(wounds1LostDistribution),
            wounds2LostDistribution: normalize(wounds2LostDistribution)
        };
    }
};

export default { ProbabilityEngine, MockFightSimulator };

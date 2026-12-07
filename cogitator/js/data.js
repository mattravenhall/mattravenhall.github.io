export let KT_DATA = { teams: [] };

export async function loadTeamData() {
    try {
        const resp = await fetch(`data/teams.json?v=${Date.now()}`, { cache: 'no-store' });
        if (resp.ok) {
            KT_DATA = await resp.json();
            KT_DATA.teams.sort((a, b) => a.name.localeCompare(b.name));
        }
    } catch (e) {
        console.warn('Could not load teams.json:', e);
    }
}

export function getTeamData() {
    return KT_DATA;
}

export default { KT_DATA, loadTeamData, getTeamData };
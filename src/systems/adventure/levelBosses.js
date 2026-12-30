/** The kinds of the bosses a level has: a test arena's own (`boss`), and those waiting in its arenas (`bosses`). */
export const bossesOf = (level) => [...new Set([level.boss, ...(level.bosses ?? [])].filter(Boolean).map((boss) => boss.kind))];

import type { QuestItem } from './types';

export interface QuestStats {
  walkDistance: number;
  jumps: number;
  wobbles: number;
  ballKicks: number;
  swimSeconds: number;
  trampolineBounces: number;
  driveDistance: number;
  rideDistance: number;
  starsCollected: number;
  visitedAnimalIds: Set<string>;
  visitedPondIds: Set<string>;
  visitedCampfireIds: Set<string>;
  visitedHouseIds: Set<string>;
  collectedStarIds: Set<string>;
}

const STORAGE_KEY = 'soma-vilaga-quest-stats-v1';

export function createInitialQuestStats(): QuestStats {
  return {
    walkDistance: 0,
    jumps: 0,
    wobbles: 0,
    ballKicks: 0,
    swimSeconds: 0,
    trampolineBounces: 0,
    driveDistance: 0,
    rideDistance: 0,
    starsCollected: 0,
    visitedAnimalIds: new Set<string>(),
    visitedPondIds: new Set<string>(),
    visitedCampfireIds: new Set<string>(),
    visitedHouseIds: new Set<string>(),
    collectedStarIds: new Set<string>(),
  };
}

export function loadQuestStats(): QuestStats {
  const base = createInitialQuestStats();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const data = JSON.parse(raw) as Record<string, unknown>;
    return {
      walkDistance: Number(data.walkDistance) || 0,
      jumps: Number(data.jumps) || 0,
      wobbles: Number(data.wobbles) || 0,
      ballKicks: Number(data.ballKicks) || 0,
      swimSeconds: Number(data.swimSeconds) || 0,
      trampolineBounces: Number(data.trampolineBounces) || 0,
      driveDistance: Number(data.driveDistance) || 0,
      rideDistance: Number(data.rideDistance) || 0,
      starsCollected: Number(data.starsCollected) || 0,
      visitedAnimalIds: new Set(
        Array.isArray(data.visitedAnimalIds) ? data.visitedAnimalIds : []
      ),
      visitedPondIds: new Set(
        Array.isArray(data.visitedPondIds) ? data.visitedPondIds : []
      ),
      visitedCampfireIds: new Set(
        Array.isArray(data.visitedCampfireIds) ? data.visitedCampfireIds : []
      ),
      visitedHouseIds: new Set(
        Array.isArray(data.visitedHouseIds) ? data.visitedHouseIds : []
      ),
      collectedStarIds: new Set(
        Array.isArray(data.collectedStarIds) ? data.collectedStarIds : []
      ),
    };
  } catch {
    return base;
  }
}

export function saveQuestStats(stats: QuestStats): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        walkDistance: stats.walkDistance,
        jumps: stats.jumps,
        wobbles: stats.wobbles,
        ballKicks: stats.ballKicks,
        swimSeconds: stats.swimSeconds,
        trampolineBounces: stats.trampolineBounces,
        driveDistance: stats.driveDistance,
        rideDistance: stats.rideDistance,
        starsCollected: stats.starsCollected,
        visitedAnimalIds: Array.from(stats.visitedAnimalIds),
        visitedPondIds: Array.from(stats.visitedPondIds),
        visitedCampfireIds: Array.from(stats.visitedCampfireIds),
        visitedHouseIds: Array.from(stats.visitedHouseIds),
        collectedStarIds: Array.from(stats.collectedStarIds),
      })
    );
  } catch {
    // Ha a böngésző tárolója nem elérhető, csendben figyelmen kívül hagyjuk
  }
}

export function evaluateQuests(stats: QuestStats): QuestItem[] {
  const list: Omit<QuestItem, 'completed'>[] = [
    {
      id: 'q-walk',
      title: 'Első lépések',
      description: 'Sétálj egy kicsit Soma világában!',
      difficulty: 'Könnyű',
      progress: Math.min(350, Math.round(stats.walkDistance)),
      target: 350,
    },
    {
      id: 'q-wobble',
      title: 'Lötyögős tánc',
      description: 'Ugorj egyet és próbáld ki a Lötyög gombot!',
      difficulty: 'Könnyű',
      progress: (stats.jumps > 0 ? 1 : 0) + (stats.wobbles > 0 ? 1 : 0),
      target: 2,
    },
    {
      id: 'q-stars-1',
      title: 'Csillaggyűjtő',
      description: 'Gyűjts össze 3 aranycsillagot a réten!',
      difficulty: 'Könnyű',
      progress: Math.min(3, stats.starsCollected),
      target: 3,
    },
    {
      id: 'q-ball',
      title: 'Labdázás',
      description: 'Guríts meg egy strandlabdát 3 alkalommal!',
      difficulty: 'Könnyű',
      progress: Math.min(3, stats.ballKicks),
      target: 3,
    },
    {
      id: 'q-swim',
      title: 'Csobbanás!',
      description: 'Ússz valamelyik tóban legalább 3 másodpercig!',
      difficulty: 'Közepes',
      progress: Math.min(3, Math.floor(stats.swimSeconds)),
      target: 3,
    },
    {
      id: 'q-trampoline',
      title: 'Ugrómester',
      description: 'Pattanj fel 5-ször a trambulinokon!',
      difficulty: 'Közepes',
      progress: Math.min(5, stats.trampolineBounces),
      target: 5,
    },
    {
      id: 'q-drive',
      title: 'Úton vagyunk!',
      description: 'Ülj be egy járműbe és vezess vele egy jó darabon!',
      difficulty: 'Közepes',
      progress: Math.min(2000, Math.round(stats.driveDistance)),
      target: 2000,
    },
    {
      id: 'q-campfire',
      title: 'Táborozó',
      description: 'Látogass meg 2 különböző tábortüzet a világban!',
      difficulty: 'Közepes',
      progress: Math.min(2, stats.visitedCampfireIds.size),
      target: 2,
    },
    {
      id: 'q-ride',
      title: 'Lovas kaland',
      description: 'Ülj fel egy lóra vagy szelíd mackóra és lovagolj vele!',
      difficulty: 'Közepes',
      progress: Math.min(1200, Math.round(stats.rideDistance)),
      target: 1200,
    },
    {
      id: 'q-animals',
      title: 'Állatbarát',
      description: 'Közelíts meg 6 különböző bárányt vagy nyuszit a réten!',
      difficulty: 'Nehéz',
      progress: Math.min(6, stats.visitedAnimalIds.size),
      target: 6,
    },
    {
      id: 'q-swim-long',
      title: 'Vízilény',
      description: 'Ússz a tavakban összesen legalább 12 másodpercig!',
      difficulty: 'Nehéz',
      progress: Math.min(12, Math.floor(stats.swimSeconds)),
      target: 12,
    },
    {
      id: 'q-drive-far',
      title: 'Száguldás!',
      description: 'Vezess járművekkel összesen 6000 egységnyi utat!',
      difficulty: 'Nehéz',
      progress: Math.min(6000, Math.round(stats.driveDistance)),
      target: 6000,
    },
    {
      id: 'q-ride-far',
      title: 'Vágtató bajnok',
      description: 'Lovagolj nagy állatok hátán összesen 5000 egységnyi utat!',
      difficulty: 'Nehéz',
      progress: Math.min(5000, Math.round(stats.rideDistance)),
      target: 5000,
    },
    {
      id: 'q-stars-2',
      title: 'Kincsvadász',
      description: 'Gyűjts össze 10 aranycsillagot a világ különböző pontjain!',
      difficulty: 'Nehéz',
      progress: Math.min(10, stats.starsCollected),
      target: 10,
    },
    {
      id: 'q-houses',
      title: 'Kisvárosi séta',
      description: 'Látogass meg 4 különböző házikót!',
      difficulty: 'Nehéz',
      progress: Math.min(4, stats.visitedHouseIds.size),
      target: 4,
    },
    {
      id: 'q-ponds',
      title: 'Világjáró felfedező',
      description: 'Fedezd fel a hatalmas világ 6 különböző tavát!',
      difficulty: 'Mester',
      progress: Math.min(6, stats.visitedPondIds.size),
      target: 6,
    },
    {
      id: 'q-stars-3',
      title: 'Csillagkirály',
      description: 'Gyűjts össze 18 aranycsillagot a hatalmas világban!',
      difficulty: 'Mester',
      progress: Math.min(18, stats.starsCollected),
      target: 18,
    },
    {
      id: 'q-stars-4',
      title: 'Soma világának legendája',
      description: 'Gyűjts össze 30 aranycsillagot a 30 000 × 22 500-as világban!',
      difficulty: 'Mester',
      progress: Math.min(30, stats.starsCollected),
      target: 30,
    },
  ];

  return list
    .map((q) => ({
      ...q,
      completed: q.progress >= q.target,
    }))
    .sort((a, b) => Number(a.completed) - Number(b.completed));
}

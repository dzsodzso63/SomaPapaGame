export type PlanetId = 'earth' | 'moon' | 'mars' | 'candy' | 'ice' | 'cybertron';

export interface PlanetMeta {
  id: PlanetId;
  icon: string;
  name: string;
  shortDesc: string;
  color: string;
}

export const PLANET_LIST: PlanetMeta[] = [
  {
    id: 'moon',
    icon: '🌕',
    name: 'Hold',
    shortDesc: 'Kráterek, holdjáró, asztronauták és kis űrlények',
    color: '#94a3b8',
  },
  {
    id: 'mars',
    icon: '🔴',
    name: 'Mars',
    shortDesc: 'Vörös sivatag, vulkánok, marsjáró és marslakók',
    color: '#ef4444',
  },
  {
    id: 'candy',
    icon: '🍭',
    name: 'Édesség Bolygó',
    shortDesc: 'Óriás nyalókák, fánkok és vidám cukorrobotok',
    color: '#ec4899',
  },
  {
    id: 'ice',
    icon: '❄️',
    name: 'Jégbolygó',
    shortDesc: 'Jéghegyek, hóemberek, pingvinek és jégkristályok',
    color: '#38bdf8',
  },
  {
    id: 'cybertron',
    icon: '🤖',
    name: 'Cybertron',
    shortDesc: 'Neon robotváros, Energon tornyok és mini-botok',
    color: '#8b5cf6',
  },
  {
    id: 'earth',
    icon: '🌍',
    name: 'Föld (Vissza)',
    shortDesc: 'Visszatérés a Kiber-városba és az erdőbe',
    color: '#22c55e',
  },
];

export interface SpacePlanetProp {
  id: number;
  x: number;
  y: number;
  kind:
    | 'crater'
    | 'flag'
    | 'rover'
    | 'volcano'
    | 'lollipop'
    | 'donut'
    | 'snowman'
    | 'iceberg'
    | 'cybertower'
    | 'launchpad';
  radius: number;
  color: string;
  label?: string;
}

export interface SpacePlanetCreature {
  id: number;
  name: string;
  emoji: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  timer: number;
  funnyTimer?: number;
  hitCooldown?: number;
}

export interface SpacePlanetCrystal {
  id: number;
  x: number;
  y: number;
  emoji: string;
  color: string;
  collected: boolean;
  respawnTimer: number;
  pulseOffset: number;
}

export interface SpacePlanetWorld {
  id: Exclude<PlanetId, 'earth'>;
  name: string;
  width: number;
  height: number;
  groundColor: string;
  groundSpotColor: string;
  borderColor: string;
  props: SpacePlanetProp[];
  creatures: SpacePlanetCreature[];
  crystals: SpacePlanetCrystal[];
  stars: { x: number; y: number; size: number; alpha: number }[];
}

function createRng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generatePlanetWorld(planetId: Exclude<PlanetId, 'earth'>): SpacePlanetWorld {
  const seedMap: Record<Exclude<PlanetId, 'earth'>, number> = {
    moon: 10101,
    mars: 20202,
    candy: 30303,
    ice: 40404,
    cybertron: 50505,
  };
  const rand = createRng(seedMap[planetId]);
  const width = 2600;
  const height = 2600;

  const themes: Record<
    Exclude<PlanetId, 'earth'>,
    {
      name: string;
      groundColor: string;
      groundSpotColor: string;
      borderColor: string;
      propKinds: SpacePlanetProp['kind'][];
      propColors: string[];
      creatures: { name: string; emoji: string }[];
      crystalEmoji: string;
      crystalColor: string;
    }
  > = {
    moon: {
      name: '🌕 A Hold',
      groundColor: '#64748b',
      groundSpotColor: '#475569',
      borderColor: '#94a3b8',
      propKinds: ['crater', 'flag', 'rover', 'crater'],
      propColors: ['#334155', '#f8fafc', '#f59e0b', '#475569'],
      creatures: [
        { name: 'Hold-Asztronauta', emoji: '👨‍🚀' },
        { name: 'Hold-Űrlény', emoji: '👾' },
        { name: 'Sajt-Robot', emoji: '🧀' },
      ],
      crystalEmoji: '💎',
      crystalColor: '#38bdf8',
    },
    mars: {
      name: '🔴 Mars',
      groundColor: '#b45309',
      groundSpotColor: '#92400e',
      borderColor: '#f87171',
      propKinds: ['crater', 'volcano', 'rover', 'flag'],
      propColors: ['#78350f', '#dc2626', '#fbbf24', '#ef4444'],
      creatures: [
        { name: 'Marslakó', emoji: '👽' },
        { name: 'Mars-Kutató', emoji: '👨‍🚀' },
        { name: 'Vörös Bogár', emoji: '🐞' },
      ],
      crystalEmoji: '🔥',
      crystalColor: '#fb923c',
    },
    candy: {
      name: '🍭 Édesség Bolygó',
      groundColor: '#f472b6',
      groundSpotColor: '#ec4899',
      borderColor: '#fbcfe8',
      propKinds: ['lollipop', 'donut', 'lollipop', 'donut'],
      propColors: ['#facc15', '#38bdf8', '#a855f7', '#4ade80'],
      creatures: [
        { name: 'Cukorbot', emoji: '🧁' },
        { name: 'Fánk-Űrlény', emoji: '🍩' },
        { name: 'Maci', emoji: '🧸' },
      ],
      crystalEmoji: '🍬',
      crystalColor: '#fde047',
    },
    ice: {
      name: '❄️ Jégbolygó',
      groundColor: '#7dd3fc',
      groundSpotColor: '#38bdf8',
      borderColor: '#e0f2fe',
      propKinds: ['snowman', 'iceberg', 'snowman', 'iceberg'],
      propColors: ['#f8fafc', '#bae6fd', '#0284c7', '#e0f2fe'],
      creatures: [
        { name: 'Pingvin', emoji: '🐧' },
        { name: 'Jegesmedve', emoji: '🐻‍❄️' },
        { name: 'Hómanó', emoji: '⛄' },
      ],
      crystalEmoji: '❄️',
      crystalColor: '#e0f2fe',
    },
    cybertron: {
      name: '🤖 Cybertron',
      groundColor: '#312e81',
      groundSpotColor: '#1e1b4b',
      borderColor: '#a78bfa',
      propKinds: ['cybertower', 'rover', 'cybertower', 'flag'],
      propColors: ['#8b5cf6', '#22d3ee', '#f43f5e', '#38bdf8'],
      creatures: [
        { name: 'Mini-Bot', emoji: '🤖' },
        { name: 'Űr-Drón', emoji: '🛸' },
        { name: 'Kiber-Kutya', emoji: '🦾' },
      ],
      crystalEmoji: '⚡',
      crystalColor: '#22d3ee',
    },
  };

  const t = themes[planetId];
  const props: SpacePlanetProp[] = [
    {
      id: 1,
      x: 1300,
      y: 1300,
      kind: 'launchpad',
      radius: 56,
      color: '#f97316',
      label: '🚀 Leszállóhely',
    },
  ];

  for (let i = 0; i < 36; i++) {
    const px = 180 + rand() * (width - 360);
    const py = 180 + rand() * (height - 360);
    if (Math.hypot(px - 1300, py - 1300) < 160) continue;
    const kind = t.propKinds[i % t.propKinds.length];
    props.push({
      id: i + 2,
      x: px,
      y: py,
      kind,
      radius: kind === 'crater' ? 28 + rand() * 34 : 24 + rand() * 14,
      color: t.propColors[i % t.propColors.length],
    });
  }

  const creatures: SpacePlanetCreature[] = [];
  for (let i = 0; i < 22; i++) {
    const cDef = t.creatures[i % t.creatures.length];
    const cx = 200 + rand() * (width - 400);
    const cy = 200 + rand() * (height - 400);
    const ang = rand() * Math.PI * 2;
    creatures.push({
      id: i + 1,
      name: `${cDef.name} ${i + 1}`,
      emoji: cDef.emoji,
      x: cx,
      y: cy,
      vx: Math.cos(ang) * 45,
      vy: Math.sin(ang) * 45,
      angle: ang,
      timer: 1 + rand() * 3,
    });
  }

  const crystals: SpacePlanetCrystal[] = [];
  for (let i = 0; i < 28; i++) {
    crystals.push({
      id: i + 1,
      x: 180 + rand() * (width - 360),
      y: 180 + rand() * (height - 360),
      emoji: t.crystalEmoji,
      color: t.crystalColor,
      collected: false,
      respawnTimer: 0,
      pulseOffset: rand() * Math.PI * 2,
    });
  }

  const stars: { x: number; y: number; size: number; alpha: number }[] = [];
  for (let i = 0; i < 160; i++) {
    stars.push({
      x: -500 + rand() * (width + 1000),
      y: -500 + rand() * (height + 1000),
      size: 1 + rand() * 2.5,
      alpha: 0.35 + rand() * 0.65,
    });
  }

  return {
    id: planetId,
    name: t.name,
    width,
    height,
    groundColor: t.groundColor,
    groundSpotColor: t.groundSpotColor,
    borderColor: t.borderColor,
    props,
    creatures,
    crystals,
    stars,
  };
}

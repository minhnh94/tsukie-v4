export interface GameEntry {
  id: string;
  name: string;
  category: string;
  status: 'live' | 'coming-soon';
  accent: string;
  desc: string;
  meta?: string;
  img?: string;
  bgImg?: string;
}

export const games: GameEntry[] = [
  {
    id: 'endless-defense',
    name: 'Endless Defense',
    category: '3D Arcade',
    status: 'live',
    accent: '#ffcf48',
    desc: 'One tank. Endless waves. Build weapon combos and keep HQ standing on mobile or desktop.',
    img: '/images/portfolio/play.svg',
    bgImg: '/images/portfolio/defense.webp',
  },
  {
    id: 'coming-soon-2',
    name: 'More coming',
    category: 'Coming soon',
    status: 'coming-soon',
    accent: '#baabff',
    desc: 'More quick arcade experiments will land right here on this board.',
  },
];

export const liveGameIds = new Set(
  games.filter((g) => g.status === 'live').map((g) => g.id),
);

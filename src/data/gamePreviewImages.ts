import gameEasyStarsImg from '../assets/images/game_easy_stars_real.png';
import gameMediumLabyrinthImg from '../assets/images/game_medium_labyrinth_real.png';
import gameHardShadowsImg from '../assets/images/game_hard_shadows_real.png';
import { GameProjectId } from './gameProjectsData';

export const GAME_PREVIEW_IMAGES: Record<
  GameProjectId,
  { src: string; alt: string }
> = {
  'game-easy-stars': {
    src: gameEasyStarsImg,
    alt: 'Screenshot reale DirectX 12 del Gioco 1 (Facile): Raccogli le Stelle 2D eseguito con PyBitEngine',
  },
  'game-medium-labyrinth': {
    src: gameMediumLabyrinthImg,
    alt: 'Screenshot reale DirectX 12 del Gioco 2 (Medio): Fuga dal Labirinto Neon con laser attivi, drone e muri',
  },
  'game-hard-shadows': {
    src: gameHardShadowsImg,
    alt: 'Screenshot reale DirectX 12 del Gioco 3 (Difficile): Guardiano delle Ombre 2.5D con luce direzionale, ombre, riflesso planare e scudo orbitante',
  },
};

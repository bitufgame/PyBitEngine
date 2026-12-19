import gameEasyStarsImg from '../assets/images/game_easy_stars_2d_1797603467105.jpg';
import gameMediumLabyrinthImg from '../assets/images/game_medium_labyrinth_2d_1797603468887.jpg';
import gameHardShadowsImg from '../assets/images/game_hard_shadows_25d_1797603468453.jpg';
import { GameProjectId } from './gameProjectsData';

export const GAME_PREVIEW_IMAGES: Record<
  GameProjectId,
  { src: string; alt: string }
> = {
  'game-easy-stars': {
    src: gameEasyStarsImg,
    alt: 'Anteprima Gioco 1 (Facile): Raccogli le Stelle 2D con giocatore azzurro, stelle dorate e inseguitore rosso',
  },
  'game-medium-labyrinth': {
    src: gameMediumLabyrinthImg,
    alt: 'Anteprima Gioco 2 (Medio): Fuga dal Labirinto Neon con muri, chiavi dorate e barriere laser rosse',
  },
  'game-hard-shadows': {
    src: gameHardShadowsImg,
    alt: 'Anteprima Gioco 3 (Difficile): Guardiano delle Ombre 2.5D con pilastri estrusi, ombre morbide, scudo orbitante e acqua riflettente',
  },
};

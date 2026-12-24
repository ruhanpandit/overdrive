import './ui/styles.css';
import { Game } from './game';

const game = new Game(document.getElementById('view') as HTMLCanvasElement, document.getElementById('ui')!, document.getElementById('hud')!);
void game.boot();

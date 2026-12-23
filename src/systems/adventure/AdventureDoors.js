import { TILE } from '../adventureMap.js';
import { doorAt } from './areas.js';

// The doors between a level's areas (systems/adventure/areas.js; the Rising Shaft's tower is one):
// as Pix steps onto a door's cells, he stops, the screen fades to black, he (and Sidi) are put at
// its other end, the camera there at once, and it fades back in. The scene makes it and calls
// update every frame; `warp(x, feet, face)` puts Pix there (the scene's own: it ends his dash, a
// climb and so on, as after a fall).

// fadeMs: each fade, out and in (ms); holdMs: the black between them.
const DOORS = { fadeMs: 240, holdMs: 120 };

export class AdventureDoors {
  constructor(scene, level, { warp }) {
    this.scene = scene;
    this.level = level;
    this.warp = warp;
    this.going = false;
  }

  /** Each frame: through a door, if he's just stepped onto one (standing or walking, not mid-jump). */
  update(cat) {
    if (this.going || !this.level.doors?.length || !cat.body.blocked.down) return;
    const door = doorAt(this.level, Math.floor(cat.body.center.x / TILE), Math.floor((cat.body.bottom - 1) / TILE));
    if (door) this.through(door, cat);
  }

  /** Whether he's going through a door now (the scene holds his controls). */
  get busy() {
    return this.going;
  }

  through(door, cat) {
    const { scene } = this;
    const cam = scene.cameras.main;
    this.going = true;
    cat.body.setVelocity(0, 0);
    cat.moveVelocity = 0;
    scene.audio.playSfx('thud');
    cam.fadeOut(DOORS.fadeMs, 0, 0, 0);
    cam.once('camerafadeoutcomplete', () => {
      this.warp((door.to.col + 0.5) * TILE, (door.to.row + 1) * TILE, door.face ?? 1);
      scene.time.delayedCall(DOORS.holdMs, () => {
        cam.fadeIn(DOORS.fadeMs, 0, 0, 0);
        this.going = false;
      });
    });
  }
}

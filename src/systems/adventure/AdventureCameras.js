import Phaser from 'phaser';
import { VIEW, easedZoom, layerOf, sortsOwnLayer } from './cameraLayers.js';

// The adventure's cameras, for a level whose camera zooms (cameraLayers.js, cameraZooms: the Rising
// Shaft's tower). The level's own camera (the scene's main camera) zooms out, so it shows more of
// the world; what's fixed to the screen keeps its size, drawn by cameras of its own:
//   back:  the backdrop behind the level (its layers, light rays and fog) and the sky's colour;
//   world: the level, zoomed out (VIEW.zoom), following the cat (the scene's main camera);
//   hud:   the screen's own things over it: hearts, coins, hints, the boss bar, the menu button,
//          the leaves drifting in front, the mood's wash, the film bars.
// Each thing is drawn by one of them (cameraLayers.js, layerOf): what's fixed to the screen (scroll
// factor 0) by the hud, unless it's marked as the backdrop's (inBack); everything else by the world.
// New things are sorted as they're made, just before they're first drawn. Input follows: a button is
// clicked where it's drawn.
// Only the world shakes and flashes (cameras.main), as before.

export class AdventureCameras {
  // sky: the colour behind everything (the level's sky).
  constructor(scene, { sky, zoom = VIEW.zoom }) {
    this.scene = scene;
    const world = scene.cameras.main;
    world.setZoom(zoom).setBackgroundColor('rgba(0, 0, 0, 0)');
    const { width, height } = world;
    this.back = scene.cameras.add(0, 0, width, height, false, 'back').setBackgroundColor(sky);
    this.hud = scene.cameras.add(0, 0, width, height, false, 'hud');
    this.back.inputEnabled = false;
    // Drawn in order: the backdrop first, then the world, then the hud.
    const list = scene.cameras.cameras;
    list.splice(list.indexOf(this.back), 1);
    list.unshift(this.back);
    this.layers = { back: this.back, world, hud: this.hud };

    // Everything there now, and each new thing before it's first drawn.
    this.pending = new Set(scene.sys.displayList.list);
    const added = (object) => this.pending.add(object);
    const sort = () => this.sortPending();
    scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, added);
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, sort);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.ADDED_TO_SCENE, added);
      scene.events.off(Phaser.Scenes.Events.PRE_RENDER, sort);
    });
    // Keeps them the screen's size when the window changes.
    const resize = (size) => { this.back.setSize(size.width, size.height); this.hud.setSize(size.width, size.height); };
    scene.scale.on(Phaser.Scale.Events.RESIZE, resize);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, resize));
  }

  /** Each frame: the level's camera eases towards `zoom`. */
  zoomTo(zoom, ms) {
    const world = this.layers.world;
    if (world.zoom !== zoom) world.setZoom(easedZoom(world.zoom, zoom, ms));
  }

  sortPending() {
    if (!this.pending.size) return;
    for (const object of this.pending) {
      if (!object.scene || !sortsOwnLayer(object)) continue; // gone already, or drawn by its container
      const layer = layerOf(object);
      for (const [name, camera] of Object.entries(this.layers)) {
        if (name === layer) object.cameraFilter &= ~camera.id;
        else camera.ignore(object);
      }
    }
    this.pending.clear();
  }
}

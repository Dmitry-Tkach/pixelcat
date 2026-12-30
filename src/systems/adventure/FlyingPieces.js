// The pieces of something broken, flying off and falling, lying a moment, then fading: the cave's crystals and mines.
// rules: { gravity, lieMs, fadeMs }.
const LIES = 6; // px over the floor, where a piece comes to rest

export class FlyingPieces {
  constructor(scene, rules) {
    Object.assign(this, { scene, rules, list: [] });
  }

  /** Sends `image` off at vx, vy (px a second), turning `turn` (radians a second), to land on `floor` (px). */
  send(image, { floor, vx, vy, turn }) {
    this.list.push({ image, floor, vx, vy, turn });
  }

  update(ms) {
    if (!this.list.length) return;
    const dt = ms / 1000;
    const { gravity, lieMs, fadeMs } = this.rules;
    this.list = this.list.filter((piece) => {
      const { image, floor } = piece;
      piece.vy += gravity * dt;
      image.setPosition(image.x + piece.vx * dt, Math.min(floor - LIES, image.y + piece.vy * dt));
      image.rotation += piece.turn * dt;
      if (image.y < floor - LIES) return true;
      this.scene.tweens.add({ targets: image, alpha: 0, delay: lieMs, duration: fadeMs, onComplete: () => image.destroy() });
      return false;
    });
  }
}

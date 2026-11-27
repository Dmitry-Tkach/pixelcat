// The cat's footsteps (the owner's wish: light, soft footsteps, as in Rayman Legends): a soft hissing
// "shoo" of his paws through grass and leaves, left and right in turn, each a touch louder or softer
// than the last so they never sound like a machine. They follow the ground he covers, so running fast
// they come quickly and walking slowly they come slowly; standing still, jumping, climbing, swimming,
// sliding or dashing, none. Plain code: update() says when a step is heard ({ sfx, volume }), the
// scene plays it.

// stride: px of ground between steps; minSpeed: px a second under which he isn't walking; volume: each
// step's loudness, at least and at most (shares: soft, under everything; the owner turned them down);
// sounds: the left and right paw (data/adventure/sounds.js); firstShare: a share of a stride already
// done as he lands or sets off, so his first step comes soon.
export const FOOTSTEPS = { stride: 82, minSpeed: 40, volume: [0.4, 0.56], sounds: ['pawStepLeft', 'pawStepRight'], firstShare: 0.6 };

export class Footsteps {
  constructor({ random = Math.random } = {}) {
    this.random = random;
    this.covered = FOOTSTEPS.stride * FOOTSTEPS.firstShare;
    this.foot = 0;
  }

  // On by `seconds`: on the ground or not, his speed across (px a second), and whether he's doing
  // something that isn't walking (climbing, swimming, sliding, dashing). A step to play, or none.
  update(seconds, { onGround, speed, busy = false }) {
    const F = FOOTSTEPS;
    if (!onGround || busy || Math.abs(speed) < F.minSpeed) {
      this.covered = F.stride * F.firstShare;
      return null;
    }
    this.covered += Math.abs(speed) * seconds;
    if (this.covered < F.stride) return null;
    this.covered -= F.stride;
    this.foot = 1 - this.foot;
    const [least, most] = F.volume;
    return { sfx: F.sounds[this.foot], volume: least + (most - least) * this.random() };
  }
}

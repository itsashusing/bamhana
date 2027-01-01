import { WALK, PLAY } from '../config.js';
import { makePerson } from './person.js';

/** The same person on foot. Turns on the spot, walks or runs with bending knees and swinging arms. */
export class Walker {
  constructor(scene) {
    this.x = 0; this.z = 0; this.h = 0; this.v = 0;
    this.phase = 0; this.t = 0;
    this.onRoad = true;
    this.person = makePerson();
    this.group = this.person.group;
    this.group.visible = false;
    this.group.rotation.order = 'YXZ'; // a fall tips the body forward along its heading
    scene.add(this.group);
  }

  update(dt, inp, world) {
    const target = inp.up ? (inp.boost ? WALK.run : WALK.walk) : inp.down ? WALK.back : 0;
    this.v += (target - this.v) * Math.min(1, dt * 8);
    this.h += inp.steer * WALK.turn * dt;
    const nx = this.x - Math.sin(this.h) * this.v * dt, nz = this.z - Math.cos(this.h) * this.v * dt;
    if (world.houses.hit(nx, nz, WALK.radius) || world.obstacles.hit(nx, nz, WALK.radius) || Math.abs(nx) > PLAY || Math.abs(nz) > PLAY) this.v = 0;
    else { this.x = nx; this.z = nz; }
    this.onRoad = world.roads.onRoad(this.x, this.z);

    const sp = Math.abs(this.v);
    this.t += dt;
    // one step every ~0.75 m when walking, longer strides when running
    this.phase += (dt * sp * Math.PI) / (sp > WALK.walk + 0.5 ? 1.25 : 0.75) * Math.sign(this.v || 1);
    const amount = sp < 0.05 ? 0 : sp <= WALK.walk ? sp / WALK.walk : 1 + (sp - WALK.walk) / (WALK.run - WALK.walk);
    this.person.walk(this.phase, amount, this.t);
    this.group.position.set(this.x, 0, this.z);
    this.group.rotation.y = this.h;
  }
}

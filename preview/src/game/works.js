// Work with the hands (a wait with params.activity and a place): the hero really does it.  The time runs only while he
// stands still at the place (mission.js Wait); here he takes the pose of the work and a bar under the goal shows how
// far he is.  No draw calls: one small element of the page.
import { MOVES } from './player/body.js';
import { ACTS } from './acting_acts.js';
// the hero's own movement for each work: the act's pose without its tool, standing (acting_acts.js gives the hero only the acts without a tool)
for (const [id, a] of Object.entries(ACTS)) { const p = a.pose; if (!p) continue; const m = { ...(p.keys ? p.keys[Math.floor(p.keys.length / 2)][1] : p) }; if (a.ground) delete m.legs; MOVES['work_' + id] = m; }
const POSE = { brush_horse: 'tend', salve_horse: 'tend', inspect_horse: 'tend', wash_horse: 'wash', walk_horse: 'attend', water_horses: 'draw_water', water_oxen: 'draw_water', fill_jar: 'draw_water', fit_wheel: 'hammer',
  weave_garland: 'cook', tear_cloth: 'cook', dress_hair: 'give', braid_hair: 'give', arrange: 'sweep', serve_food: 'give', light_lamps: 'give', fill_lamps: 'give', sell_listen: 'sell', count: 'read_scroll', calm_crowd: 'stop', help_board: 'give', serve_wine: 'give', serve_water: 'wash', lift_key: 'give', lift_bar: 'draw_water', raise_standard: 'hammer' };
const P = (d, k) => (d && d.params ? d.params[k] : undefined);
export class Works {
  constructor(sys) { this.sys = sys; this.g = sys.g; this.el = null; this.t = 0; }
  running() { const c = this.sys.ctx; return c ? c.runner.tracker.active.find((o) => o.state === 'active' && o.def.type === 'wait' && P(o.def, 'activity') && o.working) : null; }
  update(dt) {
    const o = this.running(), g = this.g; if (!o) { if (this.el && this.on) { this.on = false; this.el.style.display = 'none'; } return; }
    if (!this.el) {
      this.el = document.createElement('div'); this.el.className = 'g-work'; this.el.style.cssText = 'display:none;width:150px;height:7px;margin:5px auto 0;border-radius:4px;background:rgba(20,12,6,.62);overflow:hidden;box-shadow:0 0 0 1px rgba(240,205,130,.45)';
      this.bar = document.createElement('div'); this.bar.style.cssText = 'height:100%;width:0;background:linear-gradient(90deg,#d9992f,#f6d98a)'; this.el.append(this.bar); g.hud.objBox.after(this.el);
    }
    if (!this.on) { this.on = true; this.el.style.display = 'block'; }
    this.bar.style.width = `${Math.min(100, 100 * o.counted / Math.max(1, o.durationS)).toFixed(1)}%`;
    const pose = 'work_' + (POSE[P(o.def, 'activity')] || 'tend'); this.t -= dt;
    if (this.t <= 0 && MOVES[pose] && !g.sys.vehicle && g.c.heroControls.heroGesture) { this.t = 1.1; g.c.heroControls.heroGesture(pose, 1.5); }
  }
}

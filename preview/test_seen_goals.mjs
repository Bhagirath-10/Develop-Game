// Every goal with a clock is seen.  All goals of a stage begin together unless "after" says otherwise, a goal's own seconds also run
// under the black bars of a scene, and only the first open goal stands on the screen: "Hold the line for 90 seconds" ran out while he
// rode there, "Calm the horses" was over before the scene was, and nobody ever read them.  A point plays every stage of every mission
// in the page's own runner (src/game/mission.js), once with a quick hand and once with a slow one (measured in honest plays: a cut
// road of 370 m took 67 to 95 s); a goal "wait", "defend" or "survive" with seconds that is done, and whose line was the first on the
// screen for less than SEEN_S (it takes that long to read), fails.  LEFT names those that are meant or left for now, each with its reason; one that is seen again
// must come off the list.  What this does not know: walls, fights and what a player does wrong; it is a test of the order of the goals.
// And what counts against him begins with the goal's turn: a goal behind another one that counts how far he is, that he stands still or is left behind
// ran from the stage's first second ("Never fall behind Karna": he was 98 m off before the torches were fixed).  It waits with "after", or stands in FAIR.
//   node preview/test_seen_goals.mjs            LIST=1: every timed goal with its seconds       DIR=<folder>: other mission files
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), G = path.join(HERE, '../game'), D = process.env.DIR || path.join(G, 'missions'), SEEN_S = 3, DT = 0.1, HANDS = { quick: [8, 4], slow: [4, 3.6] };
const { build } = createRequire(import.meta.url)('esbuild'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'seen_')), out = path.join(tmp, 'mission.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/mission.js')], outfile: out, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' }); const rulesAt = path.join(tmp, 'tallies.mjs');
await build({ entryPoints: [path.join(HERE, 'src/game/tallies.js')], outfile: rulesAt, bundle: true, format: 'esm', platform: 'neutral', logLevel: 'error' }); const { TALLIES } = await import(pathToFileURL(rulesAt));
const { Bus, MissionCtx, MissionRunner } = await import(pathToFileURL(out)); fs.rmSync(tmp, { recursive: true, force: true });
const reg = JSON.parse(fs.readFileSync(path.join(G, 'world/regions.json'))), POI = new Map(), PL = new Map(JSON.parse(fs.readFileSync(path.join(G, 'world/locations.json'))).locations.map((l) => [l.id, l]));
for (const r of reg.regions) for (const p of [...(r.poi || []), ...(r.settlements || [])]) if (p.pos_km) POI.set(p.id, { x: p.pos_km[0], y: p.pos_km[1] });
const spot = (id, n = 0) => { const l = PL.get(id); if (!l || n > 6) return POI.get(id) || null; const a = l.at || {}, b = l.pos_km ? { x: l.pos_km[0], y: l.pos_km[1] } : spot(typeof a === 'string' ? a : a.location ?? a.poi ?? a.settlement, n + 1), o = Array.isArray(l.offset_m) ? l.offset_m : l.offset_m ? [l.offset_m.east ?? l.offset_m.x ?? 0, l.offset_m.north ?? l.offset_m.y ?? 0] : [0, 0]; return b && { x: b.x + o[0] / 1000, y: b.y + o[1] / 1000 }; };
const LOC = Object.fromEntries([...PL.keys()].map((id) => [id, spot(id)]).filter(([, p]) => p).map(([id, p]) => [id, [p.x, p.y]]));
const fight = 'its clock runs beside the fight of the same stage, whose line ("beat them") stands first: meant so, nothing is lost', later = 'left for now, on the list';
const ends = 'it is over with the fight beside it (until_objective), so that nobody stands there with nobody left to fight; the fight\'s line stands first, and a hint or a talk of the stage says what he guards';
const brief = 'twenty seconds beside the fight, so that the words said there are over before the next stage: a quick hand reads this line, for a slow one the fight\'s line stands in its place';
const LEFT = {
  'ch02_crowd_guard/both_sides/hold_again': ends,
  'ch12_deed_herds_of_matsya/stampede/drums_now': ends,
  'ch12_deed_herds_of_matsya/hold_ford/hold': ends,
  'ch03_march_of_the_levy/night_raid/save_carts': ends,
  'ch03_march_of_the_levy/second_wave/carts_again': ends,
  'ch06_race_of_the_new_city/ashus_grooms/keep_chariot': ends,
  'ch07_deed_captive_kings/hold_the_door/hold': brief,
  'ch13_sanjayas_embassy_p/the_crowd/protect': brief,
  'ch14_the_eighth_day_k/gap/gap_hold': ends,
  'ch15_the_elephant_screen_p/hold_gap/hold': ends,
  'ch15_the_elephant_screen_p/elephant/survive_charge': fight,
  'ch06_measuring_the_city/robbers_at_ford/guard_carts': fight,
  'ch07_the_freed_kings/loyalists/guard_king': fight,
  'ch08_the_nishada_king/loud_way/keep_drivers': fight,
  'ch08_the_western_march/parley_ambush/keep_elder': fight,
  'ch11_the_sindhu_kings_raid/p_bring_back/stragglers_off': fight,
  'ch13_sanjayas_embassy_k/night_road/chariot_safe': fight,
  'ch13_sanjayas_embassy_p/dawn_road/chariot_safe': ends,
  'ch14_the_first_morning_p/clash/keep_slot': fight,
  'ch15_the_elephant_screen_k/bhima/mahout_safe': fight,
  'ch03_karnas_charge/the_streets/survive_streets': 'it runs beside the bringing of the arrows through the same streets, whose line stands first',
  'ch03_word_to_hastinapura/the_trade/fresh_horses': later + ': ten seconds under the talk with the horse dealer',
  'side_w_horse_trader/the_road/wolves': later + ': the wolves come while he drives, and the line says only "Drive"',
  'ch03_the_new_border/ambush/guard_carts': fight,
  'ch11_the_sindhu_kings_raid/p_battle/guard_priest': fight,
  'ch13_prep_fresh_horses/night_drive/keep_string': fight,
  'ch15_ashvatthama_is_dead_k/dawn/wheels': fight,
  'ch15_outside_the_wheel_p/the_wall/push': fight,
  'ch16_the_search_at_the_lake_k/the_rout/rout': fight,
  'ch03_karnas_charge/the_roofs/hold_car': fight,
  'ch03_the_second_assault/the_flank/keep_line': fight,
  'ch04_purochanas_mule_car/closed_mouths/keep_car': fight,
  'ch05_karna_at_the_bow/the_wheel_men/keep_horses': fight,
  'ch11_kirmiras_road_p/hold_the_carts/defend_carts': 'its line comes when the four are beaten and there are torches left to light: the fight stands before it',
  'ch13_the_camp_ditches_p/bank_slip/bank_slip_hold': fight,
  'ch13_the_envoys_road_k/river_toughs/river_toughs_hold': fight,
  'ch14_the_first_morning_k/the_line/the_line_hold': fight,
  'ch14_the_first_morning_p/breach/breach_hold': fight,
  'ch14_the_healers_for_the_grandsire/the_rush/the_rush_hold': fight,
  'ch15_outside_the_wheel_k/mace/mace_hold': fight,
  'ch16_the_road_of_the_women/raid/raid_hold': fight,
  'ch16_the_search_at_the_lake_k/last_stand/last_stand_hold': fight,
  'ch17_the_blind_kings_road_k/road_bandits/road_bandits_hold': fight,
  'ch17_the_last_chariot/strippers/strippers_hold': fight,
  'side_w_nishada_boy/brawl/keep_boy_back': fight,
  'ch14_the_first_morning_k/clash/hold_line': fight,
  'ch13_deed_envoys_road/ferry_bank/ropes': fight,
  'ch17_water_for_karna/wood_thieves/wood_thieves_hold': fight,
  'ch18_the_old_kings_gifts/grabbers/grabbers_hold': fight,
};
const near = 'it counts only once he has been there, and the goal before it brings him there', there = 'the fight before it is at that very place, and honest plays win the medal', stays = 'who is led keeps to him and does not go ahead while he does the goal before', told = 'the fight before it tells him itself what he guards ("Guard the last cart: ..."), so he is not to leave it from the first second';
const FAIR = {
  'ch03_march_of_the_levy/night_raid/save_carts': there,
  'ch03_march_of_the_levy/second_wave/carts_again': there,
  'ch10_the_invitation/the_road/escort_vidura': stays,
  'ch11_the_gandharva_grove/p_free/ladies': stays,
  'ch11_kirmiras_road_p/hold_the_carts/defend_carts': told,
  'ch15_ashvatthama_is_dead_k/dawn/wheels': told,
  'ch16_the_road_of_the_women/raid/raid_hold': told,
  'ch16_the_search_at_the_lake_k/last_stand/last_stand_hold': told,
  'ch12_deed_herds_of_matsya/plain_battle/herd_safe': 'it has no clock and no end, so it is done in its first step and takes no cow at all (tried with the real runner: 100 m off for 60 s, 0 lost); its words are a warning only',
  'ch12_deed_herds_of_matsya/hold_ford/hold': near,
  'ch13_deed_envoys_road/ferry_bank/ropes': near,
  'ch13_sanjayas_embassy_p/the_crowd/protect': there,
  'ch17_the_women_on_the_field/the_field/beasts': near,
};
const m2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)*1000, P=(o,k)=>(o.params||{})[k];
// one stage from its start to its end: { t, shown: goal -> s its line stood first on the screen, done, forced }
function play(m, st, chain, from, RIDE, FOOT) {
  const alt = 0;
  const W={bus:new Bus(),t:0,hero:{...from},pos:new Map(),items:new Map()};
  const none=()=>{}, L=(id)=>LOC[id]?{x:LOC[id][0],y:LOC[id][1]}:null, hud=new Proxy({},{get:()=>none}), follow=new Set();
  const place=(id,l)=>W.pos.set(id,l||{...W.hero});
  const shown=new Map(); let cur=null; const H=new Proxy({setObjective:(t,id)=>{cur=id||null;}},{get:(t,k)=>t[k]||none});
  let cid=0;
  const hub={bus:W.bus,flags:new Map(),hud:H,log:none,lookup:()=>null,progress:{chapter:m.chapter||1,dharma:0,standing:{},skill:{},xp:0,level:1,grade:'padati',kingsMen:0},
    clock:{hour:9,day:1,setHour:none,restDay(){this.day++;},setMoon:none,setAir:none},inventory:{count:(i)=>W.items.get(i)||0,give:(i,n)=>W.items.set(i,(W.items.get(i)||0)+n),take:(i,n)=>W.items.set(i,Math.max(0,(W.items.get(i)||0)-n)),nishka:()=>1000,addNishka:none},
    world:{heroId:'p_sainik',playerPosition:()=>W.hero,resolveLocation:L,position:(id)=>W.pos.get(id)||null,spawnProp:(a)=>{ const e=a.entityId||a.id; place(e, a.location?L(a.location):null); return e; },despawn:(id)=>W.pos.delete(id)},
    npcs:{spawn:(a)=>{const e=a.entityId||a.id||('w'+cid++); place(e,a.location?L(a.location):null); if(a.task==='follow_player')follow.add(e); return e;},setTask:(e,task,a)=>{follow.delete(e); if(task==='follow_player')follow.add(e); else if(a&&a.x_km!=null)place(e,{x:a.x_km,y:a.y_km});},position:(id)=>W.pos.get(id)||null,isDead:()=>false,wasHurtByPlayer:()=>false,exists:(id)=>W.pos.has(id),despawn:(id)=>W.pos.delete(id),perform:none}};
  const def={...m,start_stage:st.id,stages:m.stages.map(s=>s.id===st.id?{...s,next:'zz_end',branches:undefined}:s).concat([{id:'zz_end',on_enter:[],objectives:[{id:'zz',type:'wait',hud:{en:'x'},params:{until_timer:'never'}}]}])};
  const r=W.runner=new MissionRunner(hub,{[m.id]:def});
  // what the stages before have set down
  const pre=[]; for(const s of chain) for(const a of [...(s.on_enter||[]),...(s.on_exit||[])]) if(/^(spawn_|despawn|set_npc_task|set_flag|set_hero)/.test(a.do)) pre.push(a);
  def.stages=def.stages.map(s=>s.id===st.id?{...s,on_enter:[...pre,...(s.on_enter||[])]}:s);
  const done=new Map(), began=new Map(); W.bus.on('ObjectiveCompleted',e=>{ if(!done.has(e.objectiveId)) done.set(e.objectiveId,W.t); }); W.bus.on('ObjectiveStarted',e=>began.set(e.objectiveId,W.t));
  let offer=null, game=null, scene=null; W.bus.on('ChoiceOffered',e=>offer={e,t:W.t+2.5}); W.bus.on('MinigameRequested',e=>game={e,t:W.t+15}); 
  const convs=[]; W.bus.on('DialogueStarted',e=>{convs.push([+W.t.toFixed(1),e.conversation]);const c=(m.dialogue||[]).find(x=>x.id===e.conversation); scene=c&&c.kind==='cutscene'?e.conversation:null;}); W.bus.on('DialogueFinished',()=>scene=null);
  r.barsOn=()=>!!scene;
  r.start(m.id); const drive=st.objectives.some(o=>/drive|race/.test(o.type)||P(o,'by_chariot')||P(o,'vehicle')||P(o,'on_horse')||P(o,'horse')), walked={}; let act=0;
  if(drive) W.bus.emit('PlayerVehicleChanged',{vehicle:'car'});
  for(let i=0;i<9000&&r.state==='stage'&&r.ctx.stageId===st.id;i++){
    W.t+=DT; r.tick(DT); if(r.state!=='stage'||r.ctx.stageId!==st.id)break;
    const T=r.tracker.active, o=T.find(x=>x.state==='active'&&!x.def.optional)||null; if(cur)shown.set(cur,(shown.get(cur)||0)+DT); for(const e of follow)W.pos.set(e,{x:W.hero.x+0.002,y:W.hero.y});
    if(offer&&W.t>=offer.t){const ids=offer.e.choiceIds,id=ids[Math.min(alt,ids.length-1)];const c=offer.e.conversation;offer=null;W.bus.emit('PlayerChoseOption',{conversation:c,choiceId:id});}
    if(game&&W.t>=game.t){const e=game.e,g=T.find(x=>x.def.id===e.objectiveId);game=null; if(g&&g.def.type==='hit_targets')for(let k=0;k<g.count();k++)W.bus.emit('TargetHit',{target:g.def.target}); W.bus.emit('MinigameResult',{objectiveId:e.objectiveId,minigame:e.minigame,success:true,score:3});}
    {const c=r.dialogue.cur;if(r.dialogue.paused&&c&&(!o||!/^(go_to|drive_chariot|escort|follow|race|reach_unseen)$/.test(o.def.type)||(o.placeId&&m2(W.hero,L(o.placeId)||W.hero)<30))){const l=c.conv.lines[Math.min(r.dialogue.line,c.conv.lines.length-1)],n=r.ctx.nearest(l.speaker);if(n&&n.d>3){const k=Math.min(1,0.5/n.d);W.hero={x:W.hero.x+(n.pos.x-W.hero.x)*k,y:W.hero.y+(n.pos.y-W.hero.y)*k};continue;}}}
    if(!o||scene||r.phase!=='running')continue; const d=o.def; const w=walked[d.id]=walked[d.id]||{m:0,t:0,set:false}; w.t+=DT;
    if(P(d,'start_at')&&!w.set&&L(P(d,'start_at')))W.hero=L(P(d,'start_at')); w.set=true;
    let to=o.placeId?L(o.placeId):null; if(!to&&(d.type==='deliver'))to=r.ctx.positionOf(P(d,'deliver_to')||d.target); if(!to&&d.target&&!/^item_/.test(d.target))to=r.ctx.positionOf(d.target);
    if(d.type==='talk_to'||o.awaits){const who=o.whom&&o.whom();const p=who&&r.ctx.positionOf(who)||W.hero;to=p;}
    const v=drive?RIDE:FOOT, near=d.type==='talk_to'||o.awaits?2:Math.min(2,(d.radius_m||5)/2); let D0=to?m2(W.hero,to):0;
    if(to&&D0>near){ const cut=Number(P(d,'cut_to_m'))||0; if(cut&&D0>cut+Math.min(80,2*cut)&&w.m>25){const k=cut/D0;W.hero={x:to.x+(W.hero.x-to.x)*k,y:to.y+(W.hero.y-to.y)*k};D0=cut;}
      const s=Math.min(1,v*DT/D0);W.hero={x:W.hero.x+(to.x-W.hero.x)*s,y:W.hero.y+(to.y-W.hero.y)*s};w.m+=v*DT; if(/^(escort|follow)$/.test(d.type))for(const e of r.ctx.entitiesFor(d.target))W.pos.set(e.entityId,{...W.hero}); act=0; continue; }
    act+=DT; const each={talk_to:2,collect:4,defeat:6}[d.type];
    if(o.awaits&&act>1.5){act=0;const id=o.whom();const e=r.ctx.cleanup.find(x=>x.entityId===id);W.bus.emit('TalkedTo',{entityId:id,npcId:e?e.npcId:d.target});}
    else if(each&&act>=each){act=0; if(d.type==='talk_to'){const id=o.whom();const e=r.ctx.cleanup.find(x=>x.entityId===id);W.bus.emit('TalkedTo',{entityId:id||d.target,npcId:e?e.npcId:d.target});} else if(d.type==='collect')W.bus.emit('ItemPicked',{entityId:d.target,itemId:d.target,tag:d.target,count:1}); else W.bus.emit('NpcDown',{entityId:null,npcId:d.target,tag:d.target,fled:false,killed:false});}
    else if(d.type==='race'&&act>40){act=0;W.bus.emit('RaceFinished',{objectiveId:d.id,place:1});}
    else if(/^(escort|follow)$/.test(d.type)){ if(o.placeId)for(const e of r.ctx.entitiesFor(d.target))W.pos.set(e.entityId,{...L(o.placeId)||W.hero}); if(act>2){act=0;o.state='done';r.ctx.doneObjectives.add(d.id);done.set(d.id,W.t);} }
    else if(d.type==='deliver'&&/^item_/.test(d.target||''))W.items.set(d.target,99);
    else if(d.type==='wait'&&P(d,'switch_to')){hub.world.heroId=P(d,'switch_to');}
    else if(act>60&&!/^(wait|defend|survive|watch_cutscene|choose)$/.test(d.type)){act=0;w.forced=1;o.state='done';r.ctx.doneObjectives.add(d.id);done.set(d.id,W.t);}
    else if(act>150){act=0;w.forced=1;o.state='done';r.ctx.doneObjectives.add(d.id);done.set(d.id,W.t);}
  }
  return {t:W.t,state:r.state,fail:r.lastResult&&r.lastResult.failId,shown,done,began,convs,walked};
}
// two fights of one stage for the same men: whoever falls, falls for the goal that is written first (systems.damage), as often as that one asks for.  Is it the
// smaller one ("take one alive" before "drive off the scouts (4)", ch03_march_of_the_levy), the one body lay there for good after one man, and the raid could never be
// ended.  Who is meant is asked as the page asks (MissionCtx.entitiesFor, params.group); goals that wait for one another ("after") are not open together
const shared = []; function sharedFights(m, st, chain) {
  const cleanup = []; for (const a of [...chain.flatMap((s) => [...(s.on_enter || []), ...(s.on_exit || [])]), ...(st.on_enter || [])]) { if (a.do === 'spawn_npc') cleanup.push({ entityId: a.id, localId: a.id, npcId: a.npc, model: a.model || null, past: false }); if (a.do === 'despawn') { const i = cleanup.findIndex((e) => e.localId === a.id); if (i >= 0) cleanup.splice(i, 1); } }
  const c = { cleanup, findSpawned: MissionCtx.prototype.findSpawned }, O = (st.objectives || []).filter((o) => o.type === 'defeat'), waits = (a, b) => { for (let x = b, n = 0; x && n < 20; n++) { const k = P(x, 'after'); if (k === a.id) return true; x = (st.objectives || []).find((q) => q.id === k); } return false; };
  const men = (o) => new Set([o.target, ...(Array.isArray(P(o, 'group')) ? P(o, 'group') : [P(o, 'group')])].filter(Boolean).flatMap((t) => { const e = [...MissionCtx.prototype.entitiesFor.call(c, t), ...cleanup.filter((x) => x.npcId === t)]; return e.length ? e.map((x) => x.localId) : [t]; }));
  O.forEach((a, i) => O.slice(i + 1).forEach((b) => { if (waits(a, b) || waits(b, a)) return; const A = men(a), both = [...men(b)].filter((x) => A.has(x)); if (both.length) shared.push({ at: `${m.id}/${st.id}`, a, b, both }); }));
}
// what a goal counts from its first second: his distance, his standing still, his way (the families of tallies.js), and how far who is led may be (mission.js LEASH and
// the upper end of a band; that one rests while a scene is told, so a scene before it does no harm)
const PLACED = new Set(['left', 'away', 'line', 'via', 'near', 'halt', 'jam', 'whip']), LEASH = ['max_distance_m', 'leash_m', 'max_gap_m', 'keep_within_m', 'max_m', 'lose_distance_m'], early = []; let placed = 0;
function countsEarly(m, st) {
  const O = (st.objectives || []).filter((o) => !o.optional || P(o, 'after')); if (st.complete_when === 'any') return;
  for (const o of st.objectives || []) {
    const what = Object.keys(o.params || {}).filter((k) => { const r = TALLIES[k]; return r && !(r.only && !r.only.includes(o.type)) && [].concat((r.by && r.by[o.type]) || r.on).some((f) => PLACED.has(f)); }), band = ['keep_between_m', 'keep_distance_m'].filter((k) => Array.isArray(P(o, k)));
    const far = /^(follow|escort)$/.test(o.type) ? [...LEASH.filter((k) => P(o, k) != null), ...band] : []; if (!what.length && !far.length) continue; placed++;
    const before = O.slice(0, Math.max(0, O.indexOf(o))).filter((x) => !x.optional), work = before.filter((x) => x.type !== 'watch_cutscene');
    if (!P(o, 'after') && (what.length ? before.length : work.length)) early.push({ at: `${m.id}/${st.id}/${o.id}`, what: [...what, ...far].join(', '), first: before[0] });
  }
}
// A fight at the end of a way that has not begun yet.  A defeat goal sets its men down 20 m before the player as it begins, if they are more than 150 m
// off: begun with the stage they stood where he fixed his torches, and he came to the field 900 m further and had to go back.  Such a fight waits for the
// way (params.after), and its men have no order to fight before (mission_twists.js gives it): one shot from afar would not count, and nobody be left.
const wrongEnd = [];
function fightAtTheEnd(m, st) {
  const O = st.objectives || [], where = {}, order = {}; for (const a of st.on_enter || []) if (a.do === 'spawn_npc') for (const k of [a.id, a.npc]) { where[k] = a.location; order[k] = a.task; }
  for (const o of O) if (o.type === 'defeat') {
    const way = O.find((x) => P(x, 'after') && P(x, 'after') !== o.id && x.location && x.location === where[o.target]);
    if (way && !P(o, 'after')) wrongEnd.push(`${m.id}/${st.id}/${o.id}: its men stand at the end of "${way.id}", which waits, and are set down beside him at once: params.after`);
    // (not after a scene: nobody strikes while he watches it)
    if (P(o, 'after') && (O.find((x) => x.id === P(o, 'after')) || {}).type !== 'watch_cutscene' && order[o.target] === 'fight_player') wrongEnd.push(`${m.id}/${st.id}/${o.id}: its men can be struck down before their goal begins, and do not count: no task fight_player`);
  }
}
// (a goal of three seconds, "He runs! After him!", is read as long as it lasts)
const rows = [], unread = (r) => r.worst != null && r.worst < Math.min(SEEN_S, r.s - 0.5); let stages = 0;
for (const f of fs.readdirSync(D).sort()) if (f.endsWith('.json')) {
  const m = JSON.parse(fs.readFileSync(path.join(D, f), 'utf8')), S = new Map(m.stages.map((s) => [s.id, s])), ways = (s) => [typeof s.next === 'string' ? s.next : null, ...(Array.isArray(s.next) ? s.next : s.branches || []).map((b) => b.goto)].filter((x) => x && S.has(x));
  const before = new Map([[m.start_stage, []]]), q = [m.start_stage]; while (q.length) { const a = q.shift(); for (const b of ways(S.get(a))) if (!before.has(b)) { before.set(b, [...before.get(a), S.get(a)]); q.push(b); } }
  // (a hint is shown once by its key, hud.js hintOnce: said a second time with the same key nobody reads it)
  const said = new Map(); for (const st of m.stages) for (const a of [...(st.on_enter || []), ...(st.on_exit || [])]) if (a.do === 'show_hint' && (a.text || {}).key) { if (said.has(a.text.key)) wrongEnd.push(`${m.id}/${st.id}: the hint "${a.text.en}" has the key of the one in ${said.get(a.text.key)} and is not shown again: a key of its own`); said.set(a.text.key, st.id); }
  for (const st of m.stages) {
    sharedFights(m, st, before.get(st.id) || []); countsEarly(m, st); fightAtTheEnd(m, st);
    const timed = (st.objectives || []).filter((o) => /^(wait|defend|survive)$/.test(o.type) && !o.optional && Number(o.time_limit_s || P(o, 'seconds')) > 0 && (o.hud || {}).en); if (!timed.length) continue; stages++;
    const chain = before.get(st.id) || []; let from = null;
    for (const s of chain) for (const o of s.objectives || []) if (!o.optional) { const l = o.location || (/^loc_/.test(o.target || '') ? o.target : null); if (l && LOC[l]) from = { x: LOC[l][0], y: LOC[l][1] }; }
    if (!from) { const l = [(m.trigger || {}).location, (m.giver || {}).location, ...(st.objectives || []).map((o) => o.location)].find((x) => LOC[x]) || Object.keys(LOC)[0]; from = { x: LOC[l][0], y: LOC[l][1] }; }
    const R = Object.entries(HANDS).map(([hand, [ride, foot]]) => [hand, play(m, st, chain, from, ride, foot)]);
    for (const o of timed) { const see = R.filter(([, r]) => r.done.has(o.id)).map(([hand, r]) => [hand, r.shown.get(o.id) || 0]); rows.push({ at: `${m.id}/${st.id}/${o.id}`, s: Number(o.time_limit_s || P(o, 'seconds')), see, worst: see.length ? Math.min(...see.map((x) => x[1])) : null, en: o.hud.en }); }
  }
}
let bad = 0; const fail = (t) => { bad++; console.log('FAIL ' + t); }, words = (r) => r.see.map(([h, s]) => `${h} hand ${s.toFixed(0)} s`).join(', ');
for (const r of rows) {
  if (process.env.LIST) console.log(`${r.at} | ${r.s} s | on the screen: ${words(r) || 'never done here'}`);
  if (unread(r) && !LEFT[r.at]) fail(`${r.at}: its ${r.s} s end before its line is on the screen (${words(r)}): ${r.en}`);
}
for (const { at, a, b, both } of shared) { const n = (o) => o.count || 1; if (process.env.LIST) console.log(`${at}: ${a.id} (${n(a)}) and ${b.id} (${n(b)}) are for the same men: ${both.join(', ')}`); if (n(a) < n(b)) fail(`${at}: "${a.id}" (${n(a)}) stands before "${b.id}" (${n(b)}) and both are for ${both.join(', ')}: he falls for the first, and the second can never be ended`); }
for (const { at, what, first } of early) if (!FAIR[at]) fail(`${at}: it counts (${what}) from the stage's first second, while "${(first.hud || {}).en}" stands on the screen: params.after`);
for (const w of wrongEnd) fail(w);
for (const k of Object.keys(FAIR)) if (!early.some((x) => x.at === k)) fail(`${k} does not count too early any more: take it off FAIR`); if (placed < 60) fail(`only ${placed} goals found that count a distance or a halt`);
for (const k of Object.keys(LEFT)) { const r = rows.find((x) => x.at === k); if (!r) console.log(`note: LEFT names ${k}, and there is no such goal any more`); else if (!unread(r)) fail(`${k} is seen again (${words(r)}): take it off LEFT`); }
const open = rows.filter((r) => r.worst == null).length; if (rows.length < 100) fail(`only ${rows.length} timed goals found`);
console.log(bad ? `FAILED: ${bad}` : `PASSED: ${rows.length} goals with a clock in ${stages} stages are read before they end, ${Object.keys(LEFT).length} left by name, ${open} not reached by the point; ${shared.length} pairs of fights for the same men, the larger first`); process.exit(bad ? 1 : 0);

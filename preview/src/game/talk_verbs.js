// The name over a head.  People who stand for a group of the world ("obj_market_gossips", systems.worldGroup) are nobody of the
// story: they have one only while a goal of the moment is about them.
// (nor has one who only came to press, run or fight beside the others: "Townsman 4" told nobody anything)
export function nameOver(n, hud, goals) { return n.extraFor || n.group && n.npcId === n.group && !goals.has(n.group) ? '' : hud.name(n.npcId); }
// The word on the button of a goal that names what the hands do (talk_to with params.verb): "Pour: Bhishma", not "Talk: Bhishma".
const V = {
  pour: { en: 'Pour', hi: 'जल दो' }, mount: { en: 'Mount', hi: 'चढ़ो' }, calm: { en: 'Calm', hi: 'शांत करो' }, pull_clear: { en: 'Pull clear', hi: 'खींचो' },
  offer_seat: { en: 'Offer a seat', hi: 'आसन दो' }, namaskara: { en: 'Greet', hi: 'नमस्कार' }, inspect: { en: 'Look over', hi: 'जाँचो' },
};
// the verb of the running goal that wants this person (or animal); null: the plain "Talk"
export function verbOf(active, n, lang) {
  const o = (active || []).find((x) => x.state === 'active' && x.def.type === 'talk_to' && x.def.params && V[x.def.params.verb] && (x.def.target === n.npcId || x.def.target === n.localId));
  if (!o) return null; const w = V[o.def.params.verb]; return w[lang] || w.en;
}

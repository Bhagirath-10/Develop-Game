"""Writes game/world/life.json (street-life sets, zones, densities) from the prop and animal catalogues.
Run: python3 pipeline/life_library.py (after pipeline/props.py and pipeline/animals.py have built their catalogues)."""
import json, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
sys.path.insert(0, HERE); import life_plan as LP
def M(id, a, o, rot=0, p=None, clip=None, **k):
    d = dict(id=id, at=[a, o])
    if rot: d['rot'] = rot
    if p is not None: d['p'] = p
    if clip: d['clip'] = clip
    d.update(k); return d
S = {}
def st(name, members, **k): S[name] = dict(members=members, **k)
# ---- house fronts (anchor on the block edge, out = into the street; band -1.0 .. 1.9)
st('stoop_pots', [M('water_pot', 0, 0.3), M('pot_stack', 0.6, 0.25), M('grain_basket', -0.8, 0.5, p=0.6)])
st('cot_rest', [M('charpai', 0, 0.6), M('water_pot', 1.45, 0.3), M('stool', -1.45, 0.7, p=0.5)])
st('cooking', [M('hearth', 0, 0.75), M('pot_group', 1.6, 0.55, p=0.7), M('firewood_stack', -1.7, 0.6, rot=90, p=0.6)])
st('cow_tied', [M('tether_post', 0.0, 1.45), M('cow', 1.5, 0.95, rot=90, clip='graze'), M('fodder_trough', -1.5, 0.75)], together=True)
st('goats_tied', [M('tether_post', 0.0, 1.45), M('goat', 0.9, 1.1, rot=100, clip='graze'), M('goat', -0.9, 0.9, rot=-80, clip='idle', p=0.7)], together=True)
st('cart_parked', [M('cart_solid', 0.0, 0.5, rot=90), M('yoke', 3.6, 0.6, p=0.5)])
st('grain_work', [M('grain_drying_mat', 0.0, 0.85), M('winnowing_tray', 1.9, 0.45, p=0.8), M('mortar_pestle', -1.9, 0.45, p=0.6)])
st('dung_drying', [M('dung_cakes_drying', 0.0, 0.7), M('grain_basket', 1.0, 0.4, p=0.4)])
st('hens', [M('chicken_coop', 0.0, 0.45), M('chicken', 0.9, 1.0, rot=60, clip='peck'), M('chicken', -0.7, 1.3, rot=-120, clip='walk'), M('chicken', 1.5, 0.4, rot=200, clip='idle', p=0.6)])
st('dog_rest', [M('dog', 0.0, 1.1, rot=75, clip='idle')])
st('storage', [M('storage_jar', 0.0, 0.3), M('sacks', 1.2, 0.65, p=0.7), M('basket_stack', -1.1, 0.5, p=0.7)])
st('stool_pot', [M('stool', 0.0, 0.6), M('water_pot', 0.6, 0.3)])
# ---- courtyards (anchor in the yard behind the front houses, out = towards the block's middle; band 10.6 .. 13.8 m in)
st('court_cooking', [M('hearth', 0, 0.0), M('pot_group', 1.5, 0.3), M('firewood_stack', -1.6, 0.0, p=0.8)])
st('court_grain', [M('storage_jar', 0.0, 0.0), M('grindstone', 1.2, 0.2), M('basket_stack', -1.2, 0.1, p=0.8), M('winnowing_tray', 0.6, -0.9, p=0.6)])
st('court_washing', [M('cloth_line', 0.0, 0.0), M('water_pot', 2.6, -0.6, p=0.6)])
st('court_cattle', [M('cow', 0.0, 0.0, rot=90, clip='graze'), M('calf', 1.8, 0.8, rot=80, clip='idle', p=0.7), M('fodder_trough', -1.9, -0.3), M('tether_post', -0.9, 0.9)], together=True)
st('court_bullocks', [M('bullock', 0.0, -0.65, rot=90, clip='idle'), M('bullock', 0.2, 0.75, rot=90, clip='graze'), M('fodder_trough', 2.3, 0.0)], together=True)
st('court_dung', [M('dung_wall', 0.0, 0.9, rot=180), M('dung_cakes_drying', 0.0, -0.8)])
st('court_hens', [M('chicken_coop', 0.0, 0.0), M('chicken', 1.0, 0.6, rot=40, clip='peck'), M('chicken', -0.9, -0.5, rot=-90, clip='walk'), M('grain_basket', 1.2, -0.6, p=0.6)])
st('court_cot', [M('charpai', 0.0, 0.0), M('stool', 1.5, 0.4, p=0.6), M('water_pot', -1.5, 0.3)])
st('court_cart', [M('cart_spoked', 0.0, 0.0, rot=90), M('yoke', 0.0, -1.3, p=0.5)])
# ---- market street (anchor at a stall row, front towards the shoppers)
for g in ('pottery', 'cloth', 'vegetables', 'metalware'):
    st('stall_' + g, [M('stall_' + g, 0.0, 0.0), M('sacks', 2.45, -0.4, p=0.35), M('basket_stack', -2.4, 0.4, p=0.3), M('dog', 1.5, 2.6, rot=40, clip='sniff', p=0.12)])
st('market_cart', [M('cart_spoked', 0.0, 0.2, rot=90), M('bullock', -1.0, 2.0, rot=-90, clip='idle'), M('bullock', 1.4, 2.1, rot=-80, clip='graze'), M('sacks', 0.0, -1.8)], together=True)
st('market_tree', [M('tree_platform', 0.0, 0.0), M('charpai', 0.0, 2.9, p=0.5)])
st('market_shrine', [M('shrine', 0.0, 0.0), M('water_pot', 0.9, 0.2), M('pot_stack', -0.9, 0.2, p=0.6)])
# ---- hawkers in the market street (anchor on a row nearer the road, front towards the road)
st('hawker_grain', [M('grain_drying_mat', 0.0, 0.0), M('sacks', 1.7, -0.3), M('winnowing_tray', -1.6, 0.3, p=0.7), M('grain_basket', 1.0, 0.95, p=0.6)])
st('hawker_pots', [M('pot_group', 0.0, 0.0), M('pot_stack', 1.3, 0.1), M('water_pot', -1.1, 0.3), M('stool', 0.0, -1.1, p=0.5)])
st('hawker_baskets', [M('basket_stack', 0.0, 0.0), M('grain_basket', 1.0, 0.25), M('winnowing_tray', -1.1, 0.3), M('sacks', 0.1, -1.1, p=0.5)])
st('resting_cart', [M('cart_solid', 0.0, 0.0, rot=90), M('bullock', -1.0, 2.1, rot=-90, clip='graze'), M('bullock', 1.4, 2.3, rot=-80, clip='idle', p=0.7)], together=True)
st('stray_cows', [M('cow', 0.0, 0.0, rot=70, clip='graze'), M('calf', 1.9, 0.9, rot=40, clip='idle', p=0.6), M('dog', -2.2, 1.2, rot=150, clip='sniff', p=0.25)])
st('hawker_cot', [M('charpai', 0.0, 0.0), M('water_pot', 1.45, 0.2), M('stool', -1.45, 0.4, p=0.6)])
# ---- well squares
st('well_square', [M('well', 0.0, 0.0), M('water_trough', 3.3, 0.6), M('water_pot', -2.3, 0.9), M('pot_stack', -2.5, -0.4, p=0.8), M('tree_platform', 0.6, 6.8),
                   M('shrine', 3.6, 5.6, p=0.8), M('cow', 4.0, -2.0, rot=100, clip='idle', p=0.7), M('dog', -3.5, -2.0, rot=30, clip='idle', p=0.6), M('charpai', -4.5, 3.6, rot=90, p=0.6)])
# ---- gates (outside, anchor facing the road)
st('gate_carts', [M('cart_solid', 0.0, 0.0, rot=90), M('bullock', 2.45, 0.62, rot=90, clip='idle'), M('bullock', 2.45, -0.62, rot=90, clip='idle'), M('sacks', -2.0, -2.0, p=0.6)], together=True)
st('gate_horses', [M('hitching_rail', 0.0, 0.0), M('horse', -0.8, 1.35, rot=180, clip='idle'), M('horse', 0.9, 1.4, rot=175, clip='idle', p=0.8), M('water_trough', 2.9, 0.2)], together=True)
st('gate_fodder', [M('straw_heap', 0.0, 0.0), M('fodder_trough', 2.6, 0.6), M('bullock', 2.6, 2.2, rot=90, clip='graze')])
st('gate_guard', [M('hearth', 0.0, 0.0), M('charpai', 2.3, 0.3), M('weapon_rack', -2.4, -0.6), M('water_pot', 1.0, -0.9)])
st('gate_trade', [M('sacks', 0.0, 0.0), M('sacks', 1.5, 0.3), M('cart_spoked', -3.2, 0.0, rot=90), M('dog', 1.0, 1.8, rot=60, clip='sniff', p=0.4)])
st('gate_shrine', [M('shrine', 0.0, 0.0), M('water_pot', 1.0, 0.3), M('tree_platform', 0.0, -3.5, p=0.6)])
# ---- field edges
st('field_straw', [M('straw_heap', 0.0, 0.0), M('dung_cake_stack', 3.4, 0.6), M('cow', 0.0, 3.4, rot=30, clip='graze', p=0.7)])
st('field_herd', [M('cow', 0.0, 0.0, clip='graze'), M('cow', 2.6, 1.0, rot=40, clip='graze'), M('cow', -1.6, 2.6, rot=-30, clip='walk'), M('calf', 1.2, -1.8, rot=20, clip='idle'), M('bullock', -2.8, -0.6, rot=110, clip='graze', p=0.5)])
st('field_goats', [M('goat', 0.0, 0.0, clip='graze'), M('goat', 1.3, 0.9, rot=60, clip='graze'), M('goat', -1.0, 1.4, rot=-50, clip='walk'), M('dog', 2.6, -1.2, rot=200, clip='idle', p=0.5)])
st('field_fence', [M('fence_wattle', 0.0, 0.0), M('fence_wattle', 3.05, 0.0), M('fence_wattle', 6.0, 0.4, rot=12)], together=True)
st('field_cart', [M('cart_solid', 0.0, 0.0, rot=90), M('yoke', 0.0, 2.2), M('bullock', -2.0, 2.8, rot=20, clip='graze'), M('bullock', 2.0, 3.2, rot=-10, clip='graze')])
st('field_dung', [M('dung_cake_stack', 0.0, 0.0), M('dung_cakes_drying', 2.2, 0.0)])
st('field_threshing', [M('grain_drying_mat', 0.0, 0.0), M('winnowing_tray', 1.9, 1.3), M('sacks', -2.2, 0.4), M('straw_heap', 0.0, -3.6)])
# ---- river banks (anchor facing the water)
st('washing', [M('cloth_line', 0.0, -1.6), M('water_pot', 0.8, 0.8), M('water_pot', -0.5, 0.9), M('grain_basket', 1.7, 0.1, p=0.5)])
st('cattle_drink', [M('cow', 0.0, 1.0, clip='idle'), M('cow', 1.7, 0.7, rot=12, clip='graze'), M('calf', -1.4, 0.4, rot=-10, clip='idle', p=0.7)], together=True)
st('bank_pots', [M('pot_group', 0.0, 0.0), M('water_pot', 1.1, 0.6), M('water_pot', -1.0, 0.5)])
# ---- school of arms (anchor on a ring round the yard, facing its middle)
st('archery', [M('archery_target', 0.0, 0.0), M('archery_target', 3.2, 0.0), M('archery_target', -3.2, 0.0)], together=True)
st('weapons', [M('weapon_rack', 0.0, 0.0), M('weapon_rack', 2.7, 0.0, p=0.6), M('water_pot', -1.7, 0.4)])
st('school_horses', [M('hitching_rail', 0.0, 0.0), M('horse', -0.8, 1.35, rot=180, clip='idle'), M('horse', 0.9, 1.4, rot=175, clip='graze'), M('water_trough', 3.0, 0.3)], together=True)
st('school_fence', [M('fence_rail', 0.0, -1.0), M('fence_rail', 3.1, -1.0), M('fence_rail', -3.1, -1.0)], together=True)
st('school_rest', [M('charpai', 0.0, 0.0), M('hearth', 2.2, 0.3), M('water_pot', -1.5, 0.3)])
for v in S.values():
    v.setdefault('jitter_m', 0.12)
Z = {
 'house_front': dict(where='in front of the houses on every street edge of a town block: the strip between the house and the street lane', settlements=['capital', 'town', 'city', 'fort', 'hill_fort'],
                     spacing_m=6.0, fill=0.72, band_m=[-1.0, 1.9], corner_skip_m=3.0, end_m=0.5, seed=1,
                     sets=dict(stoop_pots=5, cot_rest=4, cooking=3, cow_tied=3, goats_tied=1, cart_parked=1, grain_work=2, dung_drying=1, hens=2, dog_rest=2, storage=2, stool_pot=3)),
 'courtyard': dict(where='inside a block, the yard behind the houses of each street edge (10.6 to 13.8 m in from the edge)', settlements=['capital', 'town', 'city', 'fort', 'hill_fort'],
                   spacing_m=10.0, fill=0.45, band_m=[10.6, 13.8], corner_skip_m=14.0, end_m=11.0, seed=2,
                   sets=dict(court_cooking=3, court_grain=3, court_washing=2, court_cattle=3, court_bullocks=1, court_dung=2, court_hens=2, court_cot=2, court_cart=1)),
 'well_square': dict(where='a well with its trough, tree platform and shrine: in the main street of a town (south of the market, one side then the other, facing along the street), in the middle of a village', settlements=['capital', 'town', 'city', 'fort', 'hill_fort'] + list(LP.VILLAGES),
                     count=dict(capital=3, town=2, city=2, fort=1, hill_fort=1), length_m=220.0, first_m=40.0, step_m=140.0, setback_m=5.6, fill=1.0, seed=4, sets=dict(well_square=1)),
 'market_street': dict(where='the bazaar in the main north-south street of a walled town (28 m between the shop fronts), south of the palace: a row of stalls in front of the shops on each side facing the middle, hawkers on mats, resting carts and stray cattle a little further out, and stalls back to back down the middle where no road runs (the road keeps the middle clear)', settlements=['capital', 'town', 'city'],
                       length_m=220.0, spacing_m=5.2, fill=0.85, setback_m=3.7, centre_row_m=1.5, seed=3, hawker_row_m=7.0, hawker_spacing_m=7.5,
                       hawker_sets=dict(hawker_grain=3, hawker_pots=3, hawker_baskets=2, resting_cart=1.5, stray_cows=1.5, hawker_cot=1),
                       sets=dict(stall_pottery=4, stall_cloth=4, stall_vegetables=5, stall_metalware=2, market_cart=1, market_tree=1, market_shrine=1)),
 'gate': dict(where='outside each town gate, either side of the road: carts waiting, horses tied, the guards fire, fodder', settlements=['capital', 'town', 'city', 'fort', 'hill_fort'],
              per_gate=7, lateral_m=[15.0, 34.0], out_m=[12.0, 42.0], fill=0.9, seed=5, sets=dict(gate_carts=3, gate_horses=2, gate_fodder=2, gate_guard=1, gate_trade=2, gate_shrine=1)),
 'field_edge': dict(where='a ring outside the town walls or the village edge: straw stacks, dung-cake stores, herds grazing, carts, fences', settlements=['capital', 'town', 'city', 'fort', 'hill_fort', 'herders_camp'] + list(LP.VILLAGES),
                    spacing_m=38.0, out_m=[24.0, 62.0], fill=0.7, seed=6, sets=dict(field_straw=3, field_herd=3, field_goats=2, field_fence=2, field_cart=1, field_dung=2, field_threshing=2)),
 'river_bank': dict(where='the dry bank beside river water near a settlement, facing the water: washing lines, pots, cattle drinking', settlements=['capital', 'town', 'city', 'fort', 'ghat_village', 'village', 'forest_village', 'ashrama', 'herders_camp'],
                    spacing_m=34.0, reach_m=150.0, bank_m=[3.0, 7.0], fill=0.6, seed=7, sets=dict(washing=3, cattle_drink=3, bank_pots=2)),
 'school_of_arms': dict(where="a ring round the open yard of Drona's school of arms (POI school_of_arms, 74 to 92 % of its clear radius), facing the yard", settlements=['capital'],
                        poi='school_of_arms', count=14, ring=[0.74, 0.92], fill=0.95, seed=8, sets=dict(archery=3, weapons=3, school_horses=2, school_fence=3, school_rest=1)),
 'village': dict(where='in front of each hut of a village (1.4 m beyond its door side)', settlements=list(LP.VILLAGES),
                 out_m=1.4, fill=0.85, seed=9, sets=dict(stoop_pots=3, cot_rest=3, cooking=3, cow_tied=4, goats_tied=3, grain_work=2, dung_drying=3, hens=3, dog_rest=2, storage=1, stool_pot=1)),
}
lib = LP.library_from_catalogues()
GUESS = dict(cow=(0.7, 2.4), bullock=(0.85, 2.7), calf=(0.45, 1.5), goat=(0.4, 1.15), dog=(0.3, 1.0), chicken=(0.22, 0.42), horse=(0.75, 2.5),
             # wild, working and war animals: in no set (missions place them); the birds do not block the way
             elephant=(1.46, 4.08), elephant_work=(1.48, 4.08), elephant_war=(1.66, 4.08), elephant_young=(0.88, 2.18), chital=(0.36, 1.3), chital_doe=(0.26, 1.12), jackal=(0.16, 0.82), mongoose=(0.08, 0.8), donkey=(0.4, 1.68), vulture=(0.28, 0.78), crow=(0.1, 0.44))
for a, (w, l) in GUESS.items():
    lib['animals'].setdefault(a, dict(kind='animal', box=[-w / 2, -l / 2, w / 2, l / 2], blocks=a not in ('chicken', 'vulture', 'crow', 'mongoose'), lod_tris=[0, 0]))
for a in ('vulture', 'crow', 'mongoose'): lib['animals'][a]['blocks'] = False
L = dict(schema_version='1.0',
 about='Street life of towns and villages (doc 12): which props (pipeline/props.py) and animals (pipeline/animals.py) go where, in sets, with density and seeds, and what must be kept clear. pipeline/life_plan.py turns this and a settlement layout (tile_build.settlement_plan) into placements; tests/test_life.py checks both.',
 units=dict(spacing_m='metres between anchors along an edge or a row', fill='share of anchors that get a set (0..1), times the settlement density', band_m='metres from the block edge the set must stay in (house fronts: + into the street; courtyards: in from the edge)',
            at='[along, out] metres from the anchor: along its side axis, out towards its front', rot='degrees added to the anchor facing (counter-clockwise)', p='chance the member is there', density='multiplier of fill by settlement kind'),
 rotation='as tile_build.ROTATION_RULE: rot radians counter-clockwise, rot 0 = the front faces south; props and animals are made with the front towards local -Y',
 density=dict(capital=1.0, city=1.0, town=0.9, fort=0.6, hill_fort=0.6, village=1.0, ghat_village=1.0, forest_village=0.8, hamlet=1.0, ashrama=0.6, herders_camp=0.8, camp=0.0, war_camp=0.0),
 keep_clear=dict(road_margin_m=1.0, gate_half_m=8.0, gate_inside_m=100.0, gate_outside_m=75.0, street_lane_m=4.6,
                 note='nothing on a world road (half width + margin), in a gate passage, the street inside it or its approach, in the middle lane of a street between blocks, on walls, huts, tents or the palace, in river water, or on ground kept clear for a set piece (tile_build.clear_spots; the school of arms ring is its own zone)'),
 library=lib, sets=S, zones=Z,
 engine=dict(lod='each prop .glb has <id>_LOD0 and <id>_LOD1 (catalogue lod1_from_m); animals the same, skinned', instancing='place props by instancing one mesh per id per tile (GPU instancing / EXT_mesh_gpu_instancing)',
             animals='spawn animals at their placements with the given clip; wandering is the population system (game/world/population.json)', tile='a placement belongs to the tile that holds its pos (as tile_build.anchor)'))
json.dump(L, open(os.path.join(REPO, 'game', 'world', 'life.json'), 'w', encoding='utf-8'), indent=1)
print(len(S), 'sets', len(Z), 'zones', len(lib['props']), 'props', len(lib['animals']), 'animals')

# CARD_EXPORT mode: every per-card value becomes a marker so the built HTML can be turned into templates for the app.
for _t, _sp in FINAL_SPEC.items():
    _sp['name'] = '§NAME§'; _sp['session'] = '§SESSION§'; _sp['art'] = '§ART§'
    _sp['moves'] = [(c, f'§M{i}N§', f'§M{i}V§', l) for i, (c, n, v, l) in enumerate(_sp['moves'], 1)]
    _sp['nums'] = [(f'§N{i}K§', f'§N{i}V§') for i, (k, v) in enumerate(_sp['nums'], 1)]
for _t in FIN_SERIAL: FIN_SERIAL[_t] = '§SERIAL§'

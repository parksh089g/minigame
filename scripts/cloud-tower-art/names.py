"""구울 것의 이름. bake.py와 pack.py가 함께 쓴다."""

FOES = ['bunny', 'jelly', 'squirrel', 'chestnut', 'crow', 'mushroom', 'sheep', 'fox', 'penguin', 'turtle', 'bee', 'bear', 'owl',
        'jellyfish', 'cat', 'clock', 'whale']
ICONS = [f'node-{n}' for n in ('fight', 'elite', 'rest', 'shop', 'chest', 'event', 'boss')] + \
    [f'tr-{n}' for n in ('cushion', 'badge', 'ribbon', 'hourglass', 'candy', 'glove', 'piggy', 'clover', 'feather', 'honey', 'pouch', 'kettle', 'bigStar', 'sleepyMoon', 'marble')] + \
    [f're-{n}' for n in ('seed', 'scarf', 'acorn', 'shell', 'coupon', 'net')] + \
    [f'up-{n}' for n in ('hp', 'gold', 'rest', 'choice', 'relic', 'pack1', 'pack2')] + \
    [f'ty-{n}' for n in ('attack', 'skill', 'power')] + \
    [f'po-{n}' for n in ('berry', 'fire', 'cloud', 'toad', 'thunder', 'brave', 'star', 'wise')] + \
    [f'st-{n}' for n in ('strength', 'tough', 'vuln', 'weak', 'poison', 'thorns', 'guard', 'growth', 'busy', 'toxin', 'pump')] + \
    [f'it-{n}' for n in ('candy', 'shard', 'mana', 'heart', 'shield', 'sword', 'buff', 'debuff', 'deck', 'discard', 'spark')]
SCENES = ['sky-0', 'sky-1', 'sky-2', 'ground-0', 'ground-1', 'ground-2', 'pad', 'wall', 'ledge', 'roof', 'door', 'window', 'puff']
ALL = {'foes': FOES, 'icons': ICONS, 'scenes': SCENES}

"""Production features derived without changing stored occurrences or the native bores."""


def guide(p):
    return p['dim'][2] <= .1 and 'наполнение' in p['raw'].lower()


def technical(h):
    return h[3] <= .2 or h[4] <= .2


def centre(h):
    # A shallow feature encodes a location, not an instruction to pick a drill.
    return h[4] <= 1.001


def prepare(p):
    holes = [] if guide(p) else [h for h in p['holes'] if not technical(h)]
    return dict(p, holes=holes, technical=len(p['holes'])-len(holes))

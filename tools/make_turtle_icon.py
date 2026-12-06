# Draws the Meal Pond app icon: a pixel-art turtle seen from above, swimming
# diagonally toward the top-right corner, on a gridded light-green background
# (the same style as the Daily Hub's frog icon).
#
# The turtle is described in its own coordinates (nose pointing along +u), turned
# 45 degrees, then sampled onto a 21x21 grid. The largest size is picked that still
# leaves at least one background cell between the black outline and the edge.
#
#   python3 tools/make_turtle_icon.py turtleicon.png      (needs Pillow)
import math
import sys
from PIL import Image, ImageDraw

N = 21
ANGLE = math.radians(45)          # heading: up and to the right
COLORS = {
    'K': (8, 8, 8),               # outline and eyes
    'S': (20, 120, 50),           # dark shell lines
    's': (60, 175, 85),           # light shell plates
    'Y': (255, 250, 160),         # shell rim
    'G': (0, 155, 0),             # skin (same green as the frog)
}
BG_GREEN = (196, 238, 204)        # light mint, like the Meal Pond theme
BG_LINE = (228, 250, 232)


def ell(u, v, cu, cv, a, b):
    """<= 1 inside an axis-aligned ellipse centred at (cu, cv)."""
    return ((u - cu) / a) ** 2 + ((v - cv) / b) ** 2


def rell(u, v, cu, cv, a, b, deg):
    """Like ell, but the ellipse's long axis is turned by `deg` degrees."""
    t = math.radians(deg)
    du, dv = u - cu, v - cv
    return ell(du * math.cos(t) + dv * math.sin(t), -du * math.sin(t) + dv * math.cos(t), 0, 0, a, b)


def shade(u, v):
    """Colour of the turtle at design point (u, v), or None for background."""
    # Shell: an oval, longer than it is wide so the diagonal heading shows.
    # Its own black edge keeps the head and flippers separate from it;
    # inside, light plates around a dark-edged centre plate.
    r = ell(u, v, 0, 0, 5.0, 3.9)
    if r <= 1:
        if r >= 0.74:
            return 'K'
        c = ell(u, v, 0, 0, 2.0, 1.5)
        if r >= 0.50 or 0.45 <= c <= 1:
            return 'S'
        return 's'
    # Neck and a round head out in front of the shell.
    if ell(u, v, 7.0, 0, 2.0, 1.8) <= 1:
        return 'G'    # eyes are added afterwards as exactly two pixels
    if ell(u, v, 5.0, 0, 1.4, 0.9) <= 1:
        return 'G'
    # Flippers swept back: long front pair, short back pair, and a little tail.
    for cu, cv, a, b, deg in ((2.0, 4.3, 2.4, 1.1, -40), (2.0, -4.3, 2.4, 1.1, 40),
                              (-3.6, 3.4, 1.5, 1.0, 40), (-3.6, -3.4, 1.5, 1.0, -40)):
        if rell(u, v, cu, cv, a, b, deg) <= 1:
            return 'G'
    if ell(u, v, -5.4, 0, 1.2, 0.6) <= 1:
        return 'G'
    return None


EYES = ((7.5, 0.95), (7.5, -0.95))   # turtle-space spots for the two eye pixels


def to_cell(u, v, scale, size):
    """Grid cell (x, y) that turtle point (u, v) lands in."""
    c = (size - 1) / 2
    cos, sin = math.cos(ANGLE), math.sin(ANGLE)
    dx = (u * cos - v * sin) * scale
    dy = (u * sin + v * cos) * scale
    return round(c + dx), round(c - dy)


def draw(scale, size):
    """Sample the turned turtle onto a size x size grid at `scale` cells per unit."""
    c = (size - 1) / 2
    grid = [[None] * size for _ in range(size)]
    cos, sin = math.cos(ANGLE), math.sin(ANGLE)
    for y in range(size):
        for x in range(size):
            dx, dy = (x - c) / scale, (c - y) / scale    # grid y points down
            u = dx * cos + dy * sin
            v = -dx * sin + dy * cos
            grid[y][x] = shade(u, v)
    # Black outline around the whole turtle.
    filled = {(x, y) for y in range(size) for x in range(size) if grid[y][x]}
    for (x, y) in filled:
        for ddx, ddy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + ddx, y + ddy
            if 0 <= nx < size and 0 <= ny < size and (nx, ny) not in filled:
                grid[ny][nx] = 'K'
    return grid


def fit():
    """Biggest turtle whose outline leaves a 1-cell margin, centred on the 21x21 grid."""
    big = 61
    for i in range(200):
        scale = 1.6 - i * 0.01
        g = draw(scale, big)
        cells = [(x, y) for y in range(big) for x in range(big) if g[y][x]]
        xs = [p[0] for p in cells]; ys = [p[1] for p in cells]
        w, h = max(xs) - min(xs) + 1, max(ys) - min(ys) + 1
        if w <= N - 2 and h <= N - 2:
            ox = (N - w) // 2 - min(xs)
            oy = (N - h) // 2 - min(ys)
            out = [[None] * N for _ in range(N)]
            for (x, y) in cells:
                out[y + oy][x + ox] = g[y][x]
            # Two single black pixels for eyes: cuter than bigger dots.
            for u, v in EYES:
                ex, ey = to_cell(u, v, scale, big)
                out[ey + oy][ex + ox] = 'K'
            return out
    raise SystemExit('turtle does not fit')


def render(grid, path, size=1024):
    cell = size / N
    img = Image.new('RGB', (size, size), (0, 0, 0))
    d = ImageDraw.Draw(img)
    for y in range(N):
        for x in range(N):
            x0, y0 = round(x * cell), round(y * cell)
            x1, y1 = round((x + 1) * cell), round((y + 1) * cell)
            c = grid[y][x]
            d.rectangle([x0 + 2, y0 + 2, x1 - 3, y1 - 3], fill=BG_GREEN if c is None else COLORS[c])
            if c is None:  # soft inner line on background cells, as in the frog icon
                d.rectangle([x0 + 4, y0 + 4, x1 - 5, y1 - 5], outline=BG_LINE, width=1)
    img.save(path)


if __name__ == '__main__':
    grid = fit()
    if '--ascii' in sys.argv:
        print('\n'.join(''.join(c or '.' for c in row) for row in grid))
    render(grid, next((a for a in sys.argv[1:] if not a.startswith('--')), 'turtleicon.png'))
    print('saved')

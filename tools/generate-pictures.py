from pathlib import Path
from math import sin, cos, pi
import struct
import zlib

SIZE = 40
INK = '#15192e'
CREAM = '#fff1be'
PINK = '#ff879f'
ORANGE = '#f9a349'
GOLD = '#ffd36e'
CYAN = '#68e6ef'
GREEN = '#6fcb90'
VIOLET = '#a68af0'
BROWN = '#c78e69'
WHITE = '#faf4ff'

def pic(name, paint):
    data = [[(0, 0, 0, 0) for _ in range(SIZE)] for _ in range(SIZE)]
    def fill(test, hex_color):
        color = (*bytes.fromhex(hex_color[1:]), 255)
        for y in range(SIZE):
            for x in range(SIZE):
                if test(x, y): data[y][x] = color
    def box(x, y, w, h, color):
        fill(lambda a, b: x <= a < x+w and y <= b < y+h, color)
    def ellipse(x, y, rx, ry, color):
        fill(lambda a, b: ((a-x)/rx)**2+((b-y)/ry)**2 <= 1, color)
    def poly(points, color):
        edges = list(zip(points, points[1:] + points[:1]))
        fill(lambda x, y: sum((a[1] > y) != (b[1] > y) and x < a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a, b in edges) % 2, color)
    paint(box, ellipse, poly)
    def chunk(tag, value): return struct.pack('>I', len(value)) + tag + value + struct.pack('>I', zlib.crc32(tag+value))
    raw = b''.join(b'\0' + bytes(n for pixel in row for n in pixel) for row in data)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')
    target = Path('src/pictures')
    target.mkdir(parents=True, exist_ok=True)
    (target / f'{name}.png').write_bytes(png)

def cat(b,e,p):
    p([(6,23),(6,5),(16,13),(24,13),(34,5),(34,23),(32,30),(25,35),(15,35),(8,31)], INK)
    p([(8,24),(8,9),(16,15),(24,15),(32,9),(32,24),(29,30),(24,33),(15,33),(10,29)], ORANGE)
    p([(10,13),(15,17),(10,19)],PINK); p([(30,13),(25,17),(30,19)],PINK)
    e(20,28,8,4,CREAM); b(13,21,3,4,INK); b(25,21,3,4,INK); b(18,26,4,2,PINK); b(19,28,2,2,INK)

def sun(b,e,p):
    for i in range(8):
        a = i*pi/4
        pts = [(round(20+r*cos(a+off)),round(20+r*sin(a+off))) for r, off in [(8,-.25),(18,0),(8,.25)]]
        p(pts, ORANGE)
    e(20,20,12,12,INK); e(20,20,10,10,GOLD); b(15,18,2,3,INK); b(23,18,2,3,INK); b(18,23,4,2,ORANGE)

def book(b,e,p):
    p([(3,8),(14,7),(20,10),(25,7),(36,8),(36,31),(25,30),(20,34),(14,30),(3,31)],INK)
    p([(5,10),(14,9),(19,12),(19,30),(14,27),(5,28)],CREAM)
    p([(21,12),(26,9),(34,10),(34,28),(26,27),(21,30)],WHITE)
    for y in [14,18,22]: b(8,y,7,1,BROWN); b(25,y,6,1,BROWN)
    b(29,9,3,14,PINK)

def hat(b,e,p):
    e(20,27,17,7,INK); e(20,26,15,5,VIOLET); p([(10,25),(11,12),(15,8),(25,8),(29,13),(30,25)],INK)
    p([(12,23),(13,13),(16,10),(24,10),(27,14),(28,23)],VIOLET); b(12,21,16,4,PINK); b(18,21,4,3,GOLD)

def fish(b,e,p):
    p([(25,19),(36,11),(36,28),(25,23)],INK); p([(27,20),(34,14),(34,25)],CYAN)
    e(16,20,13,9,INK); e(16,20,11,7,CYAN); p([(14,15),(19,10),(23,16)],VIOLET); b(7,18,3,3,INK); b(15,22,6,2,VIOLET)
    b(18,18,5,1,WHITE)

def apple(b,e,p):
    b(19,5,4,9,BROWN); e(26,7,7,3,GREEN); e(14,22,10,12,INK); e(25,22,10,12,INK)
    e(14,21,8,10,PINK); e(25,21,8,10,PINK); b(9,17,3,6,CREAM)

def bear(b,e,p):
    for x in [9,31]: e(x,10,6,6,INK); e(x,10,4,4,BROWN); e(x,10,2,2,PINK)
    e(20,22,15,14,INK); e(20,22,13,12,BROWN); e(20,28,8,5,CREAM)
    b(12,20,3,3,INK); b(25,20,3,3,INK); b(18,25,4,3,INK); b(19,28,2,2,INK)

def rocket(b,e,p):
    p([(15,24),(10,31),(16,31),(19,28),(25,31),(30,31),(25,21)],INK); p([(14,23),(12,29),(18,28),(23,28),(28,29),(26,23)],PINK)
    p([(15,29),(13,13),(20,3),(27,13),(25,29)],INK); p([(17,27),(15,14),(20,6),(25,14),(23,27)],WHITE)
    e(20,17,4,4,INK); e(20,17,2,2,CYAN); p([(17,29),(23,29),(20,37)],ORANGE)

def moon(b,e,p):
    e(18,21,15,15,INK); e(18,21,13,13,GOLD); e(24,16,11,12,INK)
    e(27,14,11,12,'#201936'); b(32,23,2,6,WHITE); b(30,25,6,2,WHITE)

def tree(b,e,p):
    b(17,21,7,15,INK); b(19,22,4,13,BROWN)
    e(14,15,10,9,INK); e(25,17,11,10,INK); e(19,10,10,8,INK)
    e(14,15,8,7,GREEN); e(25,17,9,8,GREEN); e(19,10,8,6,GREEN); e(25,17,5,4,'#47a777')

def flower(b,e,p):
    b(18,17,4,19,GREEN); e(14,29,6,3,GREEN); e(25,27,6,3,GREEN)
    for i in range(6):
        a = i*pi/3
        e(round(20+8*cos(a)),round(14+8*sin(a)),6,6,PINK)
    e(20,14,6,6,INK); e(20,14,4,4,GOLD)

def rabbit(b,e,p):
    e(13,11,5,10,INK); e(26,11,5,10,INK); e(13,11,3,8,WHITE); e(26,11,3,8,WHITE); e(13,12,1,5,PINK); e(26,12,1,5,PINK)
    e(20,26,13,11,INK); e(20,26,11,9,WHITE); b(13,24,3,3,INK); b(25,24,3,3,INK); b(18,28,4,2,PINK); b(19,30,2,2,INK)

def alphabet_card(b,e,p):
    b(3,10,21,24,INK); b(5,12,17,20,VIOLET); b(6,13,15,2,WHITE)
    b(18,4,19,23,INK); b(20,6,15,19,CYAN); b(21,7,13,2,WHITE)
    b(9,19,3,11,INK); b(15,19,3,11,INK); b(11,17,5,3,INK); b(11,23,5,2,INK)
    b(23,11,3,11,INK); b(26,11,5,2,INK); b(26,16,5,2,INK); b(26,20,5,2,INK); b(30,12,2,4,INK); b(30,17,2,4,INK)

def number_card(b,e,p):
    for x, y, color in [(3,21,VIOLET),(16,19,CYAN),(12,6,GOLD)]:
        p([(x,y+3),(x+8,y),(x+16,y+3),(x+16,y+15),(x+8,y+18),(x,y+15)],INK)
        p([(x+2,y+4),(x+8,y+2),(x+14,y+4),(x+14,y+13),(x+8,y+16),(x+2,y+13)],color)
        p([(x+3,y+5),(x+8,y+7),(x+13,y+5),(x+8,y+3)],WHITE)
        b(x+7,y+8,2,6,INK)

for name, paint in [('cat', cat), ('sun', sun), ('book', book), ('hat', hat), ('fish', fish), ('apple', apple), ('bear', bear), ('rocket', rocket), ('moon', moon), ('apple-tree', tree), ('flower', flower), ('rabbit', rabbit), ('alphabet-card', alphabet_card), ('number-card', number_card)]:
    pic(name, paint)

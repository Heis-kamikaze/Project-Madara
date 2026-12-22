"""Offline, deterministic yarn atlas, using the project's Natural Earth outlines.
Run from any directory: python client/scripts/generate-yarn-texture.py
Requires numpy and Pillow. No network or credentials.
"""
import json
import re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
W, H = 2048, 1024
# Each region uses related yarn dyes; adjacency colouring separates neighbours.
REGIONS = {
    'North America': ('CA US MX GL BS HT DO PR JM CU TT BZ GT HN SV NI CR PA', ['D5B378','B08753','E3C99A','C59D64','E8D6AF']),
    'South America': ('AR CL BR UY BO PE CO VE GY SR EC PY FK', ['709176','9CB091','4C7662','B2C29C','65836B']),
    'Europe': ('NO FR GB IE IS SE FI DK EE LV LT BY UA PL AT HU MD RO DE BG GR AL HR CH LU BE NL PT ES IT SI SK CZ BA MK RS ME XK CY', ['EBDDC5','C5B69A','F5E9D3','D9C8A9','B6AA98']),
    'Africa': ('TZ EH CD SO KE SD TD ZA LS ZW BW NA SN ML MR BJ NE NG CM TG GH CI GN GW LR SL BF CF CG GA GQ ZM MW MZ SZ AO BI MG GM TN DZ MA EG LY ET DJ UG RW ER SS TF', ['C48160','E4A77E','A85D42','D59572','E7BD91']),
    'Asia': ('RU KZ UZ TL ID IL LB PS JO AE QA KW IQ OM KH TH LA MM VN KP KR MN IN BD BT NP PK AF TJ KG TM IR SY AM TR AZ GE PH MY BN LK CN TW YE SA JP', ['92576A','B17B88','733B50','C7979C','A3697B']),
    'Oceania': ('FJ PG VU NC SB NZ AU', ['83AEAA','578E91','A8C5B9','6B9C9D','B9D1C8']),
    'Antarctica': ('AQ', ['F0EDE4']),
}

def rgb(code):
    return [int(code[i:i+2], 16) for i in (0, 2, 4)]


def geographic_dyes():
    source = (ROOT / 'src/data/map/worldGeography.ts').read_text(encoding='utf-8')
    shapes = json.loads(re.search(r'countryShapes:.*? = (\[.*?\])\n', source).group(1))
    groups = {code: group for group, (codes, _) in REGIONS.items() for code in codes.split()}
    mask = Image.new('I', (W, H))
    draw = ImageDraw.Draw(mask)
    group_by_id = {}
    for i, shape in enumerate(shapes, 1):
        code = shape['code']
        if code is None:
            # The source has two unlabelled polygons (near Cyprus and Somalia).
            group_by_id[i] = 'Europe' if '150.' in shape['path'] or '151.' in shape['path'] else 'Africa'
        else:
            group_by_id[i] = groups[code]  # fail rather than silently colour a new country incorrectly
        for ring in shape['path'].split('Z'):
            points = [(float(x)*W/1000, float(y)*H/500) for x,y in re.findall(r'([\d.]+),([\d.]+)', ring)]
            if len(points) > 2:
                draw.polygon(points, fill=i)
    ids = np.asarray(mask)
    neighbours = {i: set() for i in group_by_id}
    for a,b in ((ids[:, :-1], ids[:, 1:]), (ids[:-1], ids[1:]), (ids[:, -1], ids[:, 0])):
        edge = (a != b) & (a > 0) & (b > 0)
        for i,j in np.unique(np.stack((a[edge], b[edge]), axis=-1), axis=0):
            neighbours[i].add(j); neighbours[j].add(i)
    # DSATUR-style greedy assignment. Maximise RGB separation at shared borders.
    assigned = {0: np.array(rgb('294957'), dtype=np.float32)}
    todo = set(group_by_id)
    while todo:
        i = max(todo, key=lambda k: (sum(j in assigned for j in neighbours[k]), len(neighbours[k]), -k))
        dyes = [np.array(rgb(c), dtype=np.float32) for c in REGIONS[group_by_id[i]][1]]
        adjacent = [assigned[j] for j in neighbours[i] if j in assigned]
        assigned[i] = max(dyes, key=lambda dye: min((np.linalg.norm(dye-n) for n in adjacent), default=0)) if adjacent else dyes[i % len(dyes)]
        todo.remove(i)
    palette = np.stack([assigned[i] for i in range(len(shapes)+1)])
    return palette[ids], len(shapes)


def generate():
    base, count = geographic_dyes()
    lon, lat = np.meshgrid(np.linspace(-np.pi,np.pi,W,endpoint=False,dtype=np.float32), np.linspace(np.pi/2,-np.pi/2,H,endpoint=False,dtype=np.float32))
    x, y, z = np.cos(lat)*np.sin(lon), np.sin(lat), np.cos(lat)*np.cos(lon)
    points = np.stack((x,y,z),axis=-1)
    rng = np.random.default_rng(73)
    # Large overlapping winding bundles, each with its own axis. The winding
    # coordinates are evaluated on the sphere, avoiding a flat striped map.
    axes = np.array([[.58,.78,.22],[-.46,.55,.69],[.88,.18,.44],[-.64,.73,.22],[.24,.54,-.81],[.72,-.58,.38]],dtype=np.float32)
    centers = np.array([[0,.1,1],[1,.15,.1],[-1,.05,.1],[.1,-1,.05],[-.1,.05,-1],[.1,1,-.2]],dtype=np.float32)
    axes /= np.linalg.norm(axes,axis=1)[:,None]; centers /= np.linalg.norm(centers,axis=1)[:,None]
    scores = points @ centers.T + .045*np.sin(11*x+7*y+5*z)[...,None]*np.arange(6,dtype=np.float32)/5
    bundle = scores.argmax(-1)
    theta = np.arcsin(np.clip((points*axes[bundle]).sum(-1),-.9999,.9999))
    tangent = np.cross(axes, np.array([0,0,1],dtype=np.float32)); tangent /= np.linalg.norm(tangent,axis=1)[:,None]
    along = (points*tangent[bundle]).sum(-1)
    # Thick cords, each composed of three twisted plies. Deep valleys,
    # asymmetric highlights and fine filaments make the strands read as wool.
    phase = theta*13.5 + .07*np.sin(17*along + 4*theta) + bundle*.19
    across = (phase+.5)%1-.5
    cord = np.maximum(0,1-(across/.5)**2)**.62
    twist = 2*np.pi*(3.0*phase - 34*along + .11*np.sin(19*along))
    ply = (.5+.5*np.cos(twist))**.65
    ply_highlight = np.sin(twist+.72)
    filament = np.sin(2*np.pi*(15*phase-113*along))*.028 + np.sin(2*np.pi*(21*phase-162*along))*.018
    fuzz = rng.normal(0,.025,across.shape).astype(np.float32)
    # Contact shadows at the edge of overlapping bundles.
    top_two = np.partition(scores,-2,axis=-1)[...,-2:]
    seam = np.minimum(1,(top_two[...,1]-top_two[...,0])*115)
    shade = (.42+.54*cord + .14*ply*cord + .07*ply_highlight*cord - .13*across + filament+fuzz) * (.78+.22*seam)
    # Soft speckled fibre highlights without erasing country colours.
    out = np.clip(base*shade[...,None]+(3+5*ply*cord)[...,None],0,255).astype(np.uint8)
    target = ROOT / 'public/yarn-earth.jpg'
    target.parent.mkdir(parents=True,exist_ok=True)
    Image.fromarray(out).save(target, quality=94, subsampling=0, optimize=True)
    print(f'Wrote {target} ({W}×{H}; {count} geographic polygons)')

if __name__ == '__main__':
    generate()

"""
Gera o e-book "Nefesh na Cozinha" (edições Brasil e Portugal) em HTML e PDF.
Uso (na raiz do projeto):  python3 docs/ebook/build.py
Precisa de: node/npx (conversão pt-BR com o conversor da app) e Playwright (PDF).
"""
import json, os, re, subprocess, sys, html, math
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
sys.path.insert(0, HERE)
from receitas import R, SECTIONS  # noqa: E402

FONT = 'file://' + os.path.join(ROOT, 'node_modules', '@fontsource')
LOGO = 'file://' + os.path.join(ROOT, 'public', 'brand', 'logo-header.png')
MARK = 'file://' + os.path.join(ROOT, 'public', 'brand', 'mark.png')
FOTOS = os.path.join(HERE, 'fotos')
FONTS = 'file://' + os.path.join(HERE, 'fonts')

# ícones de traço fino, dourados, para a faixa da capa
ICONS = {
    'leaf': '<path d="M5 19c0-8 6-14 14-14 0 8-6 14-14 14z"/><path d="M5 19l8-8"/>',
    'clock': '<circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/>',
    'bowl': '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
    'snow': '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
}
SWASH = '<svg class="swash" viewBox="0 0 300 20" preserveAspectRatio="none"><path d="M2 16 C 80 2, 200 2, 298 10" fill="none" stroke="#b18127" stroke-width="2.2" stroke-linecap="round"/></svg>'

def foto(name):
    """Fotografia em docs/ebook/fotos/<nome>.jpg, se existir (sem ela, usa a ilustração)."""
    f = os.path.join(FOTOS, name + '.jpg')
    return 'file://' + f if os.path.exists(f) else None

# ───────────── textos fixos (português de Portugal; o Brasil é convertido) ─────────────
TXT = {
    'title': 'Nefesh na Cozinha',
    'subtitle': 'Receitas práticas com Spirulina em pó',
    'cover_strip': [('leaf', '40 receitas'), ('clock', 'Prontas em minutos'), ('bowl', 'Bebidas, refeições e doces'), ('snow', 'Spirulina sem ir ao lume')],
    'chapter': 'Capítulo',
    'in_chapter': 'Neste capítulo',
    'edition': 'Edição Portugal',
    'intro_h': 'Bem-vindo à cozinha verde',
    'intro': [
        'A Spirulina é uma microalga cultivada em água doce, de um verde-azulado profundo. Em pó, é das formas mais práticas de a juntar ao dia a dia: num copo, numa taça, num molho.',
        'Estas 40 receitas foram pensadas para quem está a começar e para quem já a usa todos os dias. São rápidas, com ingredientes fáceis de encontrar, e em nenhuma a Spirulina vai ao lume.',
        'Comece pelas bebidas com fruta: são as que melhor equilibram o sabor. Depois, experimente os molhos e os doces sem forno.',
    ],
    'guide_h': 'Como usar a Spirulina em pó',
    'guide': [
        ('🥄', 'A medida', '1 colher de chá rasa tem cerca de 3 g. Nas receitas, a quantidade vem sempre em gramas e em colheres. Siga a dose diária indicada no rótulo.'),
        ('🌱', 'Comece devagar', 'Nos primeiros dias, use 1 g (⅓ de colher de chá) e vá aumentando. O paladar habitua-se depressa.'),
        ('🔥', 'Sem calor', 'Junte a Spirulina no fim, fora do lume, quando a comida já não fumega. O calor tira-lhe a cor viva e muda o sabor.'),
        ('🍋', 'Sabores amigos', 'Citrinos, ananás, manga, cacau, hortelã, gengibre e baunilha equilibram o sabor a mar da Spirulina.'),
        ('🥣', 'Sem grumos', 'Dissolva primeiro num pouco de líquido ou de mel e só depois junte ao resto. Na liquidificadora, ponha-a no fim.'),
        ('🫙', 'Como guardar', 'Frasco bem fechado, em local seco, fresco e longe da luz. Use sempre uma colher seca.'),
    ],
    'index_h': 'Receitas',
    'care_h': 'Cuidados',
    'care': [
        'A Spirulina NEFESH é um suplemento alimentar. Não substitui uma alimentação variada e equilibrada nem um modo de vida saudável.',
        'Não exceda a dose diária indicada no rótulo. Mantenha fora do alcance das crianças.',
        'Se está grávida ou a amamentar, toma anticoagulantes, tem uma doença autoimune ou fenilcetonúria, fale com o seu médico antes de tomar.',
        'As receitas são sugestões de culinária. Se tem alergias ou intolerâncias, confirme todos os ingredientes.',
    ],
    'app_h': 'Leve as receitas consigo',
    'app': 'Na app NEFESH Life tem estas e outras receitas, o registo do seu ritual de Spirulina, lembretes, a sua evolução e muito mais.',
    'contact': 'contato@nefeshglobal.com · Cuiabá – MT',
    'photo_note': 'Imagens geradas por IA, meramente ilustrativas.',
    'lbl_ing': 'Ingredientes',
    'lbl_steps': 'Preparação',
    'lbl_tip': 'Dica',
    'lbl_min': 'min',
    'lbl_spi': 'de Spirulina',
    'lbl_in_pesto': 'Spirulina no pesto',
    'lbl_page': 'pág.',
    'lbl_serves': 'Rende',
}

# ───────────── ilustrações (o mesmo estilo da app: src/components/RecipeArt.tsx) ─────────────
NIBS = [(22, 18, 20), (34, 24, -30), (48, 16, 60), (60, 26, 10), (74, 20, -50), (86, 28, 35), (98, 18, -15), (110, 25, 70)]

def g(x, y, s=1):
    return f'<g transform="translate({x} {y}) scale({s})">'

def glass(a):
    out = ['<ellipse cx="100" cy="112" rx="34" ry="5" fill="rgba(0,0,0,.25)"/>',
           '<path d="M112 14 L104 50" stroke="#f3f0e6" stroke-width="5" stroke-linecap="round"/>',
           f'<path d="M112 14 L104 50" stroke="{a["accent"]}" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 5"/>',
           '<path d="M70 34 H130 L124 108 a6 6 0 0 1 -6 5 H82 a6 6 0 0 1 -6 -5 Z" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>',
           f'<path d="M73 46 H127 L122 106 a5 5 0 0 1 -5 4 H83 a5 5 0 0 1 -5 -4 Z" fill="{a["main"]}"/>',
           f'<path d="M73 46 H127 L126 56 H74 Z" fill="{a.get("top", a["main"])}" opacity=".9"/>',
           '<path d="M80 52 L84 100" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/>']
    gar = a.get('garnish')
    if gar == 'lime':
        out.append('<g transform="translate(128 34)"><circle r="13" fill="#9ccc4a" stroke="#e8f5c8" stroke-width="2.5"/>' + ''.join(f'<path d="M0 0 L0 -10" stroke="#e8f5c8" stroke-width="1.5" transform="rotate({r})"/>' for r in range(0, 360, 60)) + '</g>')
    elif gar == 'mint':
        out.append('<g transform="translate(86 38)"><path d="M0 0 C-14 -6 -14 -20 0 -22 C4 -12 4 -6 0 0Z" fill="#3fbf6a"/><path d="M2 -2 C14 -10 22 -4 18 6 C10 6 6 4 2 -2Z" fill="#2fa35a"/></g>')
    elif gar == 'fruit':
        out.append(f'<circle cx="128" cy="36" r="10" fill="{a["accent"]}" stroke="rgba(255,255,255,.4)" stroke-width="2"/>')
    return ''.join(out)

def bowl(a):
    tops = a.get('toppings', [])
    out = ['<ellipse cx="100" cy="112" rx="56" ry="6" fill="rgba(0,0,0,.25)"/>',
           f'<ellipse cx="100" cy="56" rx="60" ry="16" fill="{a["main"]}"/>',
           f'<path d="M40 56 a60 52 0 0 0 120 0 Z" fill="{a.get("bowl", "#efe9dc")}"/>',
           '<path d="M40 56 a60 16 0 0 0 120 0" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="2"/>']
    for i, c in enumerate(tops):
        x = 62 + (i * 37) % 76
        y = 48 + (i * 13) % 14
        out.append(f'<circle cx="{x}" cy="{y}" r="{6 if i % 3 == 0 else 4.5}" fill="{c}" stroke="rgba(0,0,0,.15)"/>')
    if a.get('chips'):
        out.append('<path d="M150 30 l22 6 l-14 18 Z" fill="#e8c46a" stroke="#c99b3a"/><path d="M28 34 l22 -4 l-6 22 Z" fill="#e8c46a" stroke="#c99b3a"/>')
    return ''.join(out)

def jar(a):
    dots = ''.join(f'<circle cx="{x}" cy="{84 + (x % 3) * 6}" r="2" fill="#2b2b2b" opacity=".6"/>' for x in (80, 92, 104, 116))
    return ('<ellipse cx="100" cy="113" rx="34" ry="5" fill="rgba(0,0,0,.25)"/>'
            '<rect x="72" y="18" width="56" height="12" rx="3" fill="#c9a85c"/>'
            '<path d="M70 30 H130 V104 a8 8 0 0 1 -8 8 H78 a8 8 0 0 1 -8 -8 Z" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>'
            '<path d="M73 70 H127 V103 a6 6 0 0 1 -6 6 H79 a6 6 0 0 1 -6 -6 Z" fill="#e6d6b3"/>'
            f'<path d="M73 52 H127 V70 H73 Z" fill="{a["main"]}"/><path d="M73 42 H127 V52 H73 Z" fill="{a["accent"]}"/>' + dots)

def plate(a):
    tops = a.get('toppings', [])
    out = ['<ellipse cx="100" cy="66" rx="78" ry="44" fill="rgba(0,0,0,.2)" transform="translate(0 4)"/>',
           '<ellipse cx="100" cy="64" rx="78" ry="44" fill="#f3efe6"/>',
           f'<ellipse cx="100" cy="64" rx="60" ry="32" fill="{a["main"]}"/>']
    n = max(1, len(tops))
    for i, c in enumerate(tops):
        ang = i / n * math.pi * 2
        out.append(f'<circle cx="{100 + math.cos(ang) * 36:.1f}" cy="{64 + math.sin(ang) * 18:.1f}" r="{7 if i % 2 else 5.5}" fill="{c}" stroke="rgba(0,0,0,.12)"/>')
    return ''.join(out)

def toast(a):
    dots = ''.join(f'<circle cx="{x}" cy="{62 + (i % 2) * 14}" r="1.8" fill="#f6f1e2"/>' for i, x in enumerate((66, 82, 102, 120, 134)))
    return ('<ellipse cx="100" cy="110" rx="62" ry="6" fill="rgba(0,0,0,.25)"/>'
            '<path d="M44 104 V52 C44 26 70 16 100 16 C130 16 156 26 156 52 V104 Z" fill="#c98a45"/>'
            '<path d="M52 98 V54 C52 32 74 24 100 24 C126 24 148 32 148 54 V98 Z" fill="#e9c58f"/>'
            f'<path d="M56 60 C70 46 84 54 98 46 C114 40 128 52 144 48 V90 C128 96 112 88 98 94 C84 98 70 90 56 94 Z" fill="{a["main"]}"/>'
            '<ellipse cx="100" cy="70" rx="14" ry="11" fill="#fbf7ee"/><circle cx="102" cy="70" r="6" fill="#f2b33d"/>' + dots)

def balls(a):
    pos = [(64, 78), (100, 82), (136, 78), (82, 50), (118, 50)]
    out = ['<ellipse cx="100" cy="104" rx="70" ry="6" fill="rgba(0,0,0,.25)"/>']
    for x, y in pos:
        out.append(f'<circle cx="{x}" cy="{y}" r="19" fill="{a["main"]}"/><circle cx="{x - 6}" cy="{y - 7}" r="5" fill="rgba(255,255,255,.18)"/>')
        for k in range(6):
            out.append(f'<rect x="{x - 12 + (k * 7) % 22}" y="{y - 10 + (k * 11) % 20}" width="4" height="1.6" rx=".8" fill="{a["accent"]}" transform="rotate({k * 37} {x} {y})"/>')
    return ''.join(out)

def stack(a):  # panquecas com creme e fruta
    out = ['<ellipse cx="100" cy="110" rx="60" ry="6" fill="rgba(0,0,0,.25)"/>', '<ellipse cx="100" cy="104" rx="62" ry="10" fill="#f3efe6"/>']
    for i in range(4):
        y = 96 - i * 12
        out.append(f'<ellipse cx="100" cy="{y + 4}" rx="44" ry="9" fill="#b8803d"/><ellipse cx="100" cy="{y}" rx="44" ry="9" fill="{a["main"]}"/>')
    out.append(f'<path d="M64 50 C70 40 130 40 136 50 C130 58 120 52 112 60 C104 54 96 62 88 56 C80 60 70 56 64 50Z" fill="{a["top"]}"/>')
    out.append(f'<circle cx="92" cy="40" r="7" fill="{a["accent"]}"/><circle cx="108" cy="38" r="6" fill="{a["accent"]}"/><path d="M100 30 C96 24 104 22 102 30" stroke="#2fa35a" stroke-width="3" fill="none"/>')
    return ''.join(out)

def pop(a):  # gelados de duas cores
    out = ['<ellipse cx="100" cy="112" rx="50" ry="5" fill="rgba(0,0,0,.25)"/>']
    for dx, rot in ((-26, -10), (26, 10)):
        out.append(f'<g transform="translate({100 + dx} 64) rotate({rot})">'
                   f'<rect x="-4" y="22" width="8" height="30" rx="3" fill="#e3c99a"/>'
                   f'<path d="M-20 -40 a20 20 0 0 1 40 0 V26 a6 6 0 0 1 -6 6 H-14 a6 6 0 0 1 -6 -6 Z" fill="{a["main"]}"/>'
                   f'<path d="M-20 -6 H20 V26 a6 6 0 0 1 -6 6 H-14 a6 6 0 0 1 -6 -6 Z" fill="{a["top"]}"/>'
                   f'<path d="M-12 -34 V18" stroke="rgba(255,255,255,.35)" stroke-width="4" stroke-linecap="round"/></g>')
    return ''.join(out)

def mug(a):  # copo de latte com espuma
    return ('<ellipse cx="100" cy="112" rx="40" ry="5" fill="rgba(0,0,0,.25)"/>'
            '<path d="M66 30 H134 L128 106 a6 6 0 0 1 -6 6 H78 a6 6 0 0 1 -6 -6 Z" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>'
            f'<path d="M69 52 H131 L126 104 a5 5 0 0 1 -5 4 H79 a5 5 0 0 1 -5 -4 Z" fill="{a["main"]}"/>'
            f'<path d="M69 36 H131 L130 52 H70 Z" fill="{a["top"]}"/>'
            f'<circle cx="86" cy="42" r="2" fill="{a["accent"]}"/><circle cx="104" cy="40" r="2" fill="{a["accent"]}"/><circle cx="118" cy="44" r="2" fill="{a["accent"]}"/>'
            '<rect x="88" y="66" width="10" height="10" rx="2" fill="rgba(255,255,255,.5)"/><rect x="104" y="74" width="10" height="10" rx="2" fill="rgba(255,255,255,.5)"/>')

def slice_(a):  # barrinhas
    out = ['<ellipse cx="100" cy="108" rx="66" ry="6" fill="rgba(0,0,0,.25)"/>']
    for i, (x, y) in enumerate(((40, 70), (86, 62), (132, 70))):
        out.append(f'<g transform="translate({x} {y}) rotate({(-8, 4, 10)[i]})"><rect x="0" y="0" width="38" height="26" rx="4" fill="{a["main"]}"/>'
                   f'<rect x="0" y="0" width="38" height="7" rx="3" fill="{a["accent"]}"/>'
                   + ''.join(f'<circle cx="{6 + k * 8}" cy="{14 + (k % 2) * 6}" r="2.2" fill="{a["top"]}"/>' for k in range(4)) + '</g>')
    return ''.join(out)

def cup(a):  # sobremesa / pudim / molho em copo baixo
    return ('<ellipse cx="100" cy="112" rx="40" ry="5" fill="rgba(0,0,0,.25)"/>'
            '<path d="M62 44 H138 L130 104 a8 8 0 0 1 -8 7 H78 a8 8 0 0 1 -8 -7 Z" fill="rgba(255,255,255,.14)" stroke="rgba(255,255,255,.55)" stroke-width="2"/>'
            f'<path d="M65 60 H135 L129 102 a6 6 0 0 1 -6 6 H77 a6 6 0 0 1 -6 -6 Z" fill="{a["main"]}"/>'
            f'<path d="M65 52 H135 L134 62 H66 Z" fill="{a["top"]}"/>'
            f'<circle cx="92" cy="46" r="7" fill="{a["accent"]}"/><circle cx="108" cy="44" r="6" fill="{a["accent"]}"/><path d="M100 36 C96 30 106 28 102 36" stroke="#2fa35a" stroke-width="3" fill="none"/>')

def roll(a):  # rolinhos em espiral
    out = ['<ellipse cx="100" cy="108" rx="70" ry="6" fill="rgba(0,0,0,.25)"/>']
    for x, y in ((58, 74), (100, 68), (142, 74), (80, 44), (122, 44)):
        out.append(f'<circle cx="{x}" cy="{y}" r="18" fill="{a["main"]}"/><circle cx="{x}" cy="{y}" r="13" fill="{a["top"]}"/>'
                   f'<path d="M{x} {y} m-9 0 a9 9 0 1 0 9 -9 a6 6 0 1 1 -6 6" stroke="{a["main"]}" stroke-width="2.4" fill="none"/>'
                   f'<circle cx="{x + 5}" cy="{y + 5}" r="2.5" fill="{a["accent"]}"/>')
    return ''.join(out)

DRAW = dict(glass=glass, bowl=bowl, jar=jar, plate=plate, toast=toast, balls=balls, stack=stack, pop=pop, mug=mug, slice=slice_, cup=cup, roll=roll)

def art(r, w=200, h=120, deco=True):
    gid = f'g-{r["id"]}'
    a = r['art']
    deco_svg = ('<circle cx="170" cy="18" r="40" fill="rgba(255,255,255,.06)"/><circle cx="20" cy="110" r="30" fill="rgba(0,0,0,.08)"/>'
                '<circle cx="30" cy="22" r="3" fill="rgba(255,255,255,.18)"/><circle cx="44" cy="12" r="2" fill="rgba(255,255,255,.14)"/><circle cx="176" cy="96" r="2.5" fill="rgba(255,255,255,.14)"/>') if deco else ''
    return (f'<svg viewBox="0 0 200 120" width="{w}" height="{h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">'
            f'<defs><linearGradient id="{gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{r["hue"][0]}"/><stop offset="1" stop-color="{r["hue"][1]}"/></linearGradient></defs>'
            f'<rect width="200" height="120" fill="url(#{gid})"/>{deco_svg}{DRAW[a["type"]](a)}</svg>')

# ───────────── páginas ─────────────
E = html.escape

def spi_total(r, T):
    for i in r['ing']:
        m = re.search(r'(\d+(?:,\d+)?)\s*g de Spirulina', i)
        if m:
            return f'{m.group(1)} g {T["lbl_spi"]}'
    return T['lbl_in_pesto']

def recipe_page(r, n, T, sec_title, page):
    diet = ''.join(f'<span class="tag">{E(d)}</span>' for d in r.get('diet', []))
    ing = ''.join(f'<li>{fmt(i)}</li>' for i in r['ing'])
    steps = ''.join(f'<li><span class="n">{k}</span><p>{fmt(s)}</p></li>' for k, s in enumerate(r['steps'], 1))
    tip = f'<div class="tip"><b>💡 {E(T["lbl_tip"])}</b><p>{E(r["tip"])}</p></div>' if r.get('tip') else ''
    return f'''
<section class="page recipe" id="r-{r['id']}">
  <div class="hero{' ph' if foto(r['id']) else ''}">{f'<img src="{foto(r["id"])}" alt="">' if foto(r['id']) else art(r, 1000, 600)}<span class="num">{n:02d}</span><span class="sec">{E(sec_title)}</span></div>
  <h2>{E(r['t'])}</h2>
  <div class="meta"><span>⏱ {r['min']} {E(T['lbl_min'])}</span>{f'<span class="rest">⏳ + {E(r["rest"])}</span>' if r.get('rest') else ''}<span>🍽 {E(T['lbl_serves'])} {E(r['serves'])}</span><span class="spi">🌿 {E(spi_total(r, T))}</span>{diet}</div>
  <div class="cols">
    <div class="ing"><h3>{E(T['lbl_ing'])}</h3><ul>{ing}</ul></div>
    <div class="steps"><h3>{E(T['lbl_steps'])}</h3><ol>{steps}</ol>{tip}</div>
  </div>
  <footer><span>{E(T['title'])}</span><span>{page}</span></footer>
</section>'''

def fmt(s):
    # realça a Spirulina nos ingredientes e nos passos
    return re.sub(r'(\d+(?:,\d+)?\s*g de Spirulina em pó|Spirulina)', r'<b class="sp">\1</b>', E(s), count=1)

PAGE_OFFSET = 0

def build(T, recipes, sections, edition_file):
    global PAGE_OFFSET
    # páginas: 1 capa, 2 boas-vindas, 3 guia, 4 índice, depois para cada secção: abertura + receitas, e no fim cuidados
    order = []
    p = 5
    sec_pages = {}
    for sid, stitle, sdesc in sections:
        sec_pages[sid] = p
        p += 1
        for r in [x for x in recipes if x['s'] == sid]:
            order.append((r, p, stitle))
            p += 1
    PAGE_OFFSET = 0
    by_sec = {sid: [x for x in recipes if x['s'] == sid] for sid, _, _ in sections}
    num = {r['id']: i + 1 for i, (r, _, _) in enumerate(order)}
    pg = {r['id']: pp for r, pp, _ in order}

    cover_photo = foto('capa')
    book_cover = foto('capa-livro')
    strip = ''.join(f'<div><svg viewBox="0 0 24 24">{ICONS[ic]}</svg><span>{E(t)}</span></div>' for ic, t in T['cover_strip'])
    cover_arts = ''.join(f'<div class="ca">{art(r, 400, 240)}</div>' for r in [recipes[0], recipes[10], recipes[33], recipes[35]])
    guide = ''.join(f'<div class="gcard"><div class="gi">{ic}</div><h4>{E(h)}</h4><p>{E(t)}</p></div>' for ic, h, t in T['guide'])
    idx = ''
    for sid, stitle, sdesc in sections:
        items = ''.join(f'<li><a href="#r-{r["id"]}"><span class="in">{num[r["id"]]:02d}</span><span class="it">{E(r["t"])}</span><span class="dots"></span><span class="ip">{pg[r["id"]]}</span></a></li>' for r in by_sec[sid])
        idx += f'<div class="isec"><h3><a href="#s-{sid}">{E(stitle)}</a></h3><ul>{items}</ul></div>'
    pages = []
    for sid, stitle, sdesc in sections:
        first = by_sec[sid][0]
        ci = [x[0] for x in sections].index(sid) + 1
        photo = foto('sec-' + sid)
        top = f'<img src="{photo}" alt="">' if photo else ''.join(f'<div class="st">{art(r, 220, 132, deco=False)}</div>' for r in by_sec[sid][:4])
        lst = ''.join(f'<li><a href="#r-{r["id"]}"><span class="in">{num[r["id"]]:02d}</span><span class="it">{E(r["t"])}</span><span class="ip">{pg[r["id"]]}</span></a></li>' for r in by_sec[sid])
        pages.append(f'''
<section class="page divider" id="s-{sid}">
  <div class="{'dphoto' if photo else 'thumbs'}">{top}</div>
  <div class="dtext">
    <p class="kick"><span class="cn">{E(T['chapter'])} {ci:02d}</span> · {len(by_sec[sid])} receitas</p>
    <h1>{E(stitle)}</h1>{SWASH}
    <p class="lead">{E(sdesc)}</p>
    <p class="inch">{E(T['in_chapter'])}</p>
    <ul class="dlist">{lst}</ul>
  </div>
  <footer><span>{E(T['title'])}</span><span>{sec_pages[sid]}</span></footer>
</section>''')
        for r in by_sec[sid]:
            pages.append(recipe_page(r, num[r['id']], T, stitle, pg[r['id']]))
    care = ''.join(f'<li>{E(c)}</li>' for c in T['care'])
    doc = f'''<!doctype html><html lang="{'pt-BR' if 'Brasil' in T['edition'] else 'pt-PT'}"><head><meta charset="utf-8"><title>{E(T['title'])} · NEFESH</title>
<style>
@font-face {{ font-family: Sora; font-weight: 400; src: url('{FONT}/sora/files/sora-latin-400-normal.woff2'); }}
@font-face {{ font-family: Sora; font-weight: 600; src: url('{FONT}/sora/files/sora-latin-600-normal.woff2'); }}
@font-face {{ font-family: Sora; font-weight: 700; src: url('{FONT}/sora/files/sora-latin-700-normal.woff2'); }}
@font-face {{ font-family: Sora; font-weight: 800; src: url('{FONT}/sora/files/sora-latin-800-normal.woff2'); }}
@font-face {{ font-family: Manrope; font-weight: 400; src: url('{FONT}/manrope/files/manrope-latin-400-normal.woff2'); }}
@font-face {{ font-family: Manrope; font-weight: 500; src: url('{FONT}/manrope/files/manrope-latin-500-normal.woff2'); }}
@font-face {{ font-family: Manrope; font-weight: 600; src: url('{FONT}/manrope/files/manrope-latin-600-normal.woff2'); }}
@font-face {{ font-family: Manrope; font-weight: 700; src: url('{FONT}/manrope/files/manrope-latin-700-normal.woff2'); }}
@font-face {{ font-family: Manrope; font-weight: 800; src: url('{FONT}/manrope/files/manrope-latin-800-normal.woff2'); }}
@font-face {{ font-family: Playfair; font-weight: 500; src: url('{FONTS}/playfair-display-latin-500-normal.woff2'); }}
@font-face {{ font-family: Playfair; font-weight: 600; src: url('{FONTS}/playfair-display-latin-600-normal.woff2'); }}
@font-face {{ font-family: Playfair; font-weight: 700; src: url('{FONTS}/playfair-display-latin-700-normal.woff2'); }}
@font-face {{ font-family: Playfair; font-weight: 400; font-style: italic; src: url('{FONTS}/playfair-display-latin-400-italic.woff2'); }}
@font-face {{ font-family: Playfair; font-weight: 500; font-style: italic; src: url('{FONTS}/playfair-display-latin-500-italic.woff2'); }}
@page {{ size: 210mm 297mm; margin: 0; }}
:root {{ --teal:#17301f; --deep:#0c1b11; --neon:#6f9a4a; --neon2:#dcb86c; --gold:#b18127; --gold2:#d7b88c; --sage:#5e7550; --ink:#1d241c; --mute:#7a6e5e; --cream:#faf3e9; --line:#eadbc6; }}
* {{ box-sizing: border-box; }}
html, body {{ margin:0; padding:0; }}
body {{ font: 11pt/1.55 Manrope, 'Segoe UI', sans-serif; color: var(--ink); background: var(--cream); -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
h1, h2, h3, h4 {{ font-family: Sora, sans-serif; margin: 0; letter-spacing: -.01em; }}
h1, h2, .gcard h4 {{ font-family: Playfair, Georgia, serif; font-weight: 600; letter-spacing: 0; }}
.swash {{ display: block; width: 62mm; height: 4.5mm; margin: 3mm 0 0; }}
/* capa do livro (imagem) */
.bcover {{ background: #ecd9c4; }}
.bcover .bimg {{ position: absolute; left: 0; top: -9mm; width: 210mm; height: 315mm; object-fit: cover; }}
.bcover .bed {{ position: absolute; right: 11mm; top: 6.2mm; min-width: 41mm; height: 9.6mm; display: grid; place-items: center; padding: 0 4mm; border: 1.3px solid #b18127; border-radius: 99px; background: #fbefe4; font: 600 9pt Manrope; letter-spacing: .1em; text-transform: uppercase; color: #3a3320; box-shadow: 0 0 0 1.6mm #fbefe4; }}
.bcover .bstrip {{ position: absolute; left: 10mm; right: 10mm; top: 254mm; height: 29mm; display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; background: #fbf1e6; border: 1px solid rgba(177,129,39,.35); border-radius: 5mm; box-shadow: 0 2mm 6mm rgba(70,50,20,.12); }}
.bcover .bstrip div {{ display: flex; flex-direction: column; align-items: center; gap: 1.6mm; text-align: center; padding: 0 2mm; border-left: 1px solid rgba(177,129,39,.45); height: 19mm; justify-content: center; }}
.bcover .bstrip div:first-child {{ border-left: 0; }}
.bcover .bstrip svg {{ width: 8mm; height: 8mm; fill: none; stroke: #b18127; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }}
.bcover .bstrip span {{ font: 600 9.4pt/1.2 Manrope; color: #2a2a1e; }}
a {{ color: inherit; text-decoration: none; }}
.page {{ width: 210mm; height: 297mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; background: var(--cream); }}
footer {{ position: absolute; left: 18mm; right: 18mm; bottom: 10mm; display: flex; justify-content: space-between; font-size: 8pt; color: var(--mute); letter-spacing: .08em; text-transform: uppercase; }}
/* capa */
.cover {{ background: radial-gradient(circle at 70% 18%, #0b5560, var(--teal) 45%, var(--deep)); color: #fff; padding: 22mm 18mm; }}
.cover .logo {{ height: 11mm; }}
.cover .ed {{ position: absolute; top: 24mm; right: 18mm; font: 600 8.5pt Sora; letter-spacing: .14em; text-transform: uppercase; color: var(--gold); }}
.cover h1 {{ font-size: 46pt; line-height: 1.02; margin-top: 30mm; font-weight: 800; }}
.cover h1 em {{ font-style: normal; color: var(--neon2); }}
.cover .sub {{ font: 500 15pt Manrope; margin-top: 6mm; opacity: .9; }}
.cover .grid {{ position: absolute; left: 18mm; right: 18mm; bottom: 36mm; display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; }}
.cover .ca svg {{ width: 100%; height: auto; border-radius: 6mm; display: block; box-shadow: 0 6mm 14mm rgba(0,0,0,.35); }}
.cover .cphoto {{ position: absolute; left: 0; right: 0; bottom: 0; height: 160mm; }}
.cover .cphoto img {{ width: 100%; height: 100%; object-fit: cover; object-position: center 60%; display: block; }}
.cover .cphoto img {{ -webkit-mask-image: linear-gradient(transparent, #000 45mm); mask-image: linear-gradient(transparent, #000 45mm); }}
.cover .cphoto::after {{ content: ''; position: absolute; inset: auto 0 0 0; height: 35mm; background: linear-gradient(transparent, rgba(0,20,22,.75)); }}
.cover .foot {{ z-index: 2;  position: absolute; left: 18mm; right: 18mm; bottom: 16mm; display:flex; justify-content: space-between; align-items: center; font-size: 9pt; opacity: .8; }}
.cover .badge {{ display:inline-block; border: 1px solid rgba(255,255,255,.35); border-radius: 99px; padding: 1.5mm 4mm; font: 600 8.5pt Sora; letter-spacing:.06em; }}
/* texto */
.text {{ padding: 24mm 20mm; }}
.text .kick {{ font: 700 9pt Sora; letter-spacing: .16em; text-transform: uppercase; color: var(--gold); margin: 0 0 3mm; }}
.text h1 {{ font-size: 28pt; color: var(--teal); margin-bottom: 8mm; line-height: 1.1; }}
.text p.big {{ font-size: 13pt; line-height: 1.7; margin: 0 0 5mm; }}
.welcome .art {{ margin-top: 12mm; border-radius: 6mm; overflow: hidden; }}
.welcome .art img {{ width: 100%; height: auto; display: block; }}
.welcome .art svg {{ width: 100%; height: auto; display: block; }}
.gcards {{ display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }}
.gcard {{ background: #fffaf2; border: 1px solid var(--line); border-radius: 5mm; padding: 6mm; }}
.gcard .gi {{ font-size: 20pt; }}
.gcard h4 {{ font-size: 12.5pt; color: var(--teal); margin: 2mm 0 2mm; }}
.gcard p {{ margin: 0; font-size: 10.5pt; color: #2b3a36; }}
.measure {{ margin-top: 7mm; display: flex; gap: 4mm; align-items: stretch; }}
.measure div {{ flex: 1; background: var(--teal); color: #fff; border-radius: 4mm; padding: 4mm 5mm; }}
.measure b {{ display:block; font: 800 18pt Sora; color: var(--neon2); }}
.measure span {{ font-size: 9pt; opacity: .85; }}
/* índice */
.index {{ padding: 20mm 18mm; }}
.index h1 {{ font-size: 28pt; color: var(--teal); margin-bottom: 6mm; }}
.icols {{ column-count: 2; column-gap: 10mm; }}
.isec {{ break-inside: avoid; margin-bottom: 6mm; }}
.isec h3 {{ font-size: 11pt; color: var(--gold); text-transform: uppercase; letter-spacing: .1em; margin-bottom: 2mm; }}
.isec ul {{ list-style: none; margin: 0; padding: 0; }}
.isec li a {{ display: flex; align-items: baseline; gap: 2mm; font-size: 9.6pt; padding: 1.1mm 0; }}
.isec .in {{ font: 700 8.5pt Sora; color: var(--gold); width: 6mm; }}
.isec .it {{ flex: 0 1 auto; }}
.isec .dots {{ flex: 1; border-bottom: 1px dotted #c8c1b0; transform: translateY(-1mm); }}
.isec .ip {{ font: 600 8.5pt Sora; color: var(--mute); }}
/* abertura de capítulo */
.divider {{ background: var(--cream); color: var(--ink); }}
.divider .dphoto {{ position: absolute; left: 0; right: 0; top: 0; height: 122mm; }}
.divider .dphoto::after {{ content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 1.4mm; background: linear-gradient(90deg, #b18127, #d7b88c, #b18127); }}
.divider .dphoto img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.divider .thumbs {{ position: absolute; left: 20mm; right: 20mm; top: 20mm; display: grid; grid-template-columns: repeat(2, 1fr); gap: 5mm; }}
.divider .st svg {{ width: 100%; height: auto; border-radius: 5mm; display: block; }}
.divider .dtext {{ position: absolute; left: 20mm; right: 20mm; top: 136mm; }}
.divider .kick {{ font: 600 9pt Manrope; letter-spacing: .2em; text-transform: uppercase; color: var(--mute); margin: 0 0 3mm; }}
.divider .kick .cn {{ color: var(--gold); font-weight: 800; }}
.divider h1 {{ font-size: 40pt; line-height: 1.05; color: var(--teal); max-width: 170mm; }}
.divider .lead {{ font: italic 400 14pt/1.45 Playfair, Georgia, serif; color: #4a4a3c; max-width: 150mm; margin: 5mm 0 0; }}
.divider .inch {{ font: 700 8.5pt Manrope; letter-spacing: .18em; text-transform: uppercase; color: var(--gold); margin: 9mm 0 2mm; padding-top: 4mm; border-top: 1px solid var(--line); }}
.divider .dlist {{ list-style: none; margin: 0; padding: 0; column-count: 2; column-gap: 10mm; }}
.divider .dlist a {{ display: flex; gap: 2.5mm; align-items: baseline; font-size: 10.6pt; padding: 1.6mm 0; break-inside: avoid; }}
.divider .dlist .in {{ font: 700 8.5pt Manrope; color: var(--gold); width: 6mm; }}
.divider .dlist .it {{ flex: 1; }}
.divider .dlist .ip {{ font: 600 8.5pt Manrope; color: var(--mute); }}
/* receita */
.recipe .hero {{ height: 128mm; position: relative; overflow: hidden; }}
.recipe .hero.ph {{ height: 106mm; }}
.recipe .hero img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
.recipe .hero.ph::before {{ content: ''; position: absolute; inset: 0 0 auto 0; height: 40mm; background: linear-gradient(rgba(16,37,19,.5), transparent); }}
.recipe .hero.ph::after {{ content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 1.2mm; background: linear-gradient(90deg, #b18127, #d7b88c, #b18127); }}
.recipe .hero .num, .recipe .hero .sec {{ z-index: 1; }}
.recipe .hero.ph .sec {{ background: rgba(23,48,31,.55); }}
.recipe .hero svg {{ width: 100%; height: 100%; display:block; }}
.recipe .num {{ position: absolute; left: 18mm; top: 10mm; font: 600 32pt Playfair, Georgia, serif; color: rgba(255,255,255,.92); }}
.recipe .sec {{ position: absolute; right: 18mm; top: 15mm; font: 700 8pt Sora; letter-spacing: .14em; text-transform: uppercase; color: rgba(255,255,255,.85); border: 1px solid rgba(255,255,255,.45); border-radius: 99px; padding: 1.5mm 3.5mm; }}
.recipe h2 {{ font-size: 26pt; line-height: 1.15; color: var(--teal); margin: 10mm 18mm 4mm; }}
.recipe .meta {{ margin: 0 18mm; display: flex; flex-wrap: wrap; gap: 2mm; }}
.recipe .meta span {{ font: 600 9.6pt Manrope; background: #fff; border: 1px solid var(--line); border-radius: 99px; padding: 1.5mm 3.4mm; }}
.recipe .meta .spi {{ background: #edf2e4; border-color: #cddbbd; color: #2f5a2a; }}
.recipe .meta .rest {{ background: #eef1f4; border-color: #d3dbe2; color: #34495a; }}
.recipe .meta .tag {{ background: #f6ead8; border-color: #e6d2b0; color: #6b5420; }}
.recipe .cols {{ display: grid; grid-template-columns: 72mm 1fr; gap: 10mm; margin: 9mm 18mm 0; }}
.recipe h3 {{ font-size: 11pt; text-transform: uppercase; letter-spacing: .12em; color: var(--gold); margin-bottom: 3mm; }}
.recipe .ing ul {{ margin: 0; padding: 0; list-style: none; }}
.recipe .ing li {{ font-size: 11.4pt; line-height: 1.45; padding: 2.2mm 0 2.2mm 5mm; border-bottom: 1px solid var(--line); position: relative; }}
.recipe .ing li::before {{ content: ''; position: absolute; left: 0; top: 4.3mm; width: 2mm; height: 2mm; border-radius: 50%; background: var(--neon); }}
.recipe .steps ol {{ margin: 0; padding: 0; list-style: none; }}
.recipe .steps li {{ display: flex; gap: 3.5mm; margin-bottom: 4.2mm; }}
.recipe .steps .n {{ flex: 0 0 7.5mm; height: 7.5mm; border-radius: 50%; background: var(--teal); color: #f3dfb2; font: 700 9pt Sora; display: grid; place-items: center; }}
.recipe .steps p {{ margin: 0; font-size: 11.6pt; line-height: 1.55; }}
.recipe .tip {{ margin-top: 7mm; background: #fbf0df; border: 1px solid #e9d3ad; border-radius: 4mm; padding: 4mm 5mm; }}
.recipe .tip b {{ font: 700 10.5pt Sora; color: #6b5420; }}
.recipe .tip p {{ margin: 1.5mm 0 0; font-size: 11pt; line-height: 1.5; }}
b.sp {{ color: #2f6b34; font-weight: 700; }}
/* fim */
.back {{ background: radial-gradient(circle at 30% 20%, #2c4a32, var(--teal) 45%, var(--deep)); color: #fff; padding: 26mm 20mm; }}
.back h1 {{ font-size: 24pt; margin-bottom: 5mm; }}
.back ul {{ padding-left: 5mm; margin: 0 0 12mm; }}
.back li {{ margin-bottom: 2.5mm; font-size: 11pt; opacity: .92; }}
.back .app {{ background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.2); border-radius: 6mm; padding: 8mm; }}
.back .app h2 {{ font-size: 18pt; color: var(--neon2); margin-bottom: 3mm; }}
.back .logo {{ height: 10mm; margin-top: 14mm; }}
.back .contact {{ margin-top: 4mm; font-size: 9.5pt; opacity: .75; }}
</style></head><body>

{f'''<section class="page bcover">
  <img class="bimg" src="{book_cover}" alt="">
  <span class="bed">{E(T['edition'])}</span>
  <div class="bstrip">{strip}</div>
</section>''' if book_cover else ''}
<section class="page cover" style="{'display:none' if book_cover else ''}">
  <img class="logo" src="{LOGO}" alt="NEFESH">
  <span class="ed">{E(T['edition'])}</span>
  <h1>{E(T['title']).replace('Cozinha', '<em>Cozinha</em>')}</h1>
  <p class="sub">{E(T['subtitle'])}</p>
  {f'<div class="cphoto"><img src="{cover_photo}" alt=""></div>' if cover_photo else f'<div class="grid">{cover_arts}</div>'}
  <div class="foot"><span class="badge">40 receitas · sem forno para a Spirulina</span><span>nefeshglobal.com</span></div>
</section>

<section class="page text welcome">
  <p class="kick">Antes de começar</p>
  <h1>{E(T['intro_h'])}</h1>
  {''.join(f'<p class="big">{E(x)}</p>' for x in T['intro'])}
  <div class="art">{f'<img src="{foto(recipes[10]["id"])}" alt="">' if foto(recipes[10]['id']) else art(recipes[3], 1000, 420)}</div>
  <footer><span>{E(T['title'])}</span><span>2</span></footer>
</section>

<section class="page text">
  <p class="kick">Guia rápido</p>
  <h1>{E(T['guide_h'])}</h1>
  <div class="gcards">{guide}</div>
  <div class="measure"><div><b>1 g</b><span>⅓ de colher de chá: para começar</span></div><div><b>1,5 g</b><span>½ colher de chá</span></div><div><b>3 g</b><span>1 colher de chá rasa</span></div></div>
  <footer><span>{E(T['title'])}</span><span>3</span></footer>
</section>

<section class="page index">
  <h1>{E(T['index_h'])}</h1>
  <div class="icols">{idx}</div>
  <footer><span>{E(T['title'])}</span><span>4</span></footer>
</section>

{''.join(pages)}

<section class="page back">
  <h1>{E(T['care_h'])}</h1>
  <ul>{care}</ul>
  <div class="app"><h2>{E(T['app_h'])}</h2><p>{E(T['app'])}</p></div>
  <img class="logo" src="{LOGO}" alt="NEFESH"><p class="contact">{E(T['contact'])}</p>
  {f'<p class="contact">{E(T["photo_note"])}</p>' if cover_photo else ''}
</section>
</body></html>'''
    with open(edition_file, 'w', encoding='utf-8') as f:
        f.write(doc)

def main():
    out = os.path.join(ROOT, 'docs', 'ebook')
    tmp = os.environ.get('EBOOK_TMP', out)
    data = {'T': TXT, 'R': R, 'S': [list(s) for s in SECTIONS]}
    src = os.path.join(tmp, 'pt.json')
    br = os.path.join(tmp, 'br.json')
    with open(src, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)
    subprocess.run(['npx', '-y', 'tsx', os.path.join(HERE, 'convert.ts'), src, br], check=True, cwd=ROOT)
    with open(br, encoding='utf-8') as f:
        dbr = json.load(f)
    dbr['T']['edition'] = 'Edição Brasil'
    dbr['T']['contact'] = TXT['contact']
    pt_html = os.path.join(tmp, 'nefesh-na-cozinha-pt.html')
    br_html = os.path.join(tmp, 'nefesh-na-cozinha-br.html')
    build(TXT, R, SECTIONS, pt_html)
    build(dbr['T'], dbr['R'], [tuple(s) for s in dbr['S']], br_html)
    export_app(data, dbr)
    print(pt_html)
    print(br_html)

APP_KEYS = ('id', 's', 't', 'g', 'serves', 'min', 'rest', 'diet', 'ing', 'steps', 'tip', 'hue', 'art')

def export_app(pt, br):
    """Receitas para a app (src/domain/recipeBook.json), com o texto das duas edições, e as fotos em public/receitas."""
    from PIL import Image
    pick = lambda rs: [{k: r[k] for k in APP_KEYS if k in r} for r in rs]
    book = {'sections': {'pt': [s[:2] for s in pt['S']], 'br': [s[:2] for s in br['S']]}, 'pt': pick(pt['R']), 'br': pick(br['R'])}
    with open(os.path.join(ROOT, 'src', 'domain', 'recipeBook.json'), 'w', encoding='utf-8') as f:
        json.dump(book, f, ensure_ascii=False, indent=1)
    out = os.path.join(ROOT, 'public', 'receitas')
    os.makedirs(out, exist_ok=True)
    for r in pt['R']:
        src = os.path.join(FOTOS, r['id'] + '.jpg')
        dst = os.path.join(out, r['id'] + '.jpg')
        if os.path.exists(src) and not os.path.exists(dst):
            im = Image.open(src).convert('RGB')
            im.thumbnail((900, 900))
            im.save(dst, quality=76, optimize=True, progressive=True)

if __name__ == '__main__':
    main()

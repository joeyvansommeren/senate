"""Reduce, print and lay out the trial sheets. Run through turn.sh, outside art/out."""
import sys
import os
import subprocess
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps

import reduce
from coin_marks import MARKS

HERE = Path(__file__).resolve().parent
OUT = Path(sys.argv[1]).resolve()
if OUT.is_relative_to(HERE.parent):
    raise ValueError('Use a folder outside the game')


# The empty plot is three tiles wide, next to the stone road on Arretium.
STREET = """
game.open('arretium',true);
game.setSpeed(0);
const {view,town:t}=game;
t.map={...t.map,height:t.map.height.slice(),terrain:t.map.terrain.slice()};
const {height,terrain,size}=t.map;
const at=(x,y)=>x+y*size;
const line=(x,y,n,dx=1,dy=0)=>Array.from({length:n},(_,i)=>at(x+i*dx,y+i*dy));
for(let y=14;y<=32;y++)for(let x=14;x<=35;x++){
  height[at(x,y)]=0; terrain[at(x,y)]=0;
}
t.revision++;
t.state.money=100000;
for(let x=0;x<=35;x++) terrain[at(x,24)]=0;
t.pave(line(3,24,33));
t.pave(line(22,16,8,0,1));
t.pave(line(21,25,5,0,1));
const put=(kind,x,y,q=2,floors=1)=>{
  const b=t.place(kind,x,y);
  if(b) Object.assign(b,{site:0,staffed:true,live:true,q,floors});
};
for(const x of [17,19,22,25,28,30])put('plot',x,25,1+x%3,x===19?2:1);
for(const x of [17,19,28,31])put('plot',x,22,2,2);
put('plot',23,18,3,2); put('plot',20,19,2,1);
put('food',21,23); put('bakery',26,22); put('well',24,25);
for (const tile of line(9,24,23)) if(t.state.roads[tile]) t.state.roads[tile]=2;
for(const [x,y] of [[21,21],[25,19],[27,20],[23,20],[20,21],[26,18],[26,19],[23,27],[24,27]]) {
  terrain[at(x,y)]=2;
}
t.state.money=2900;
view.reset(); view.isPhoto=true; view.turn=side; view.world.scale.set(1);
view.centre(t,24.5,22.5);
const style=document.createElement('style');
style.textContent='body *:not(:has(canvas)):not(canvas){visibility:hidden!important} canvas{visibility:visible!important}';
document.head.append(style);
await new Promise(r=>setTimeout(r,350));
return {bar:document.querySelector('#bar').innerHTML, zoom:view.world.scale.x};
"""


def land():
    for side in (0,3):
        js = OUT/'street.js'
        js.write_text(f'const side={side};\n'+STREET)
        data = subprocess.check_output(['bun','tools/shot.ts', OUT/f'land-{side}.png',
                                        js, '--size=960x640','--wait=500'], text=True)
        result = json.loads(data)
        assert result['zoom'] == 1
        (OUT/'bar.html').write_text(result['bar'])


def neighbours(im, side):
    # A couple of residents at the crossing. Their shadows come with them.
    atlas = json.loads((HERE/'out/sprites.json').read_text())
    colours = np.array(json.loads((HERE/'out/palette.json').read_text()),np.uint8)
    for name, f, dx, dy, direction in [('womanA',2,-1.7,2,3),('boy',5,-1.29,2.1,3),
                                       ('manC',4,-2.14,.28,0)]:
        n,x,y,w,h,ax,ay = atlas[f'P{name}_{f}_{(direction+side)%4}']
        grey = Image.open(HERE/f'out/sheet{n}.webp').crop((x,y,x+w,y+h))
        figure = Image.fromarray(colours[np.asarray(grey)[...,0]])
        u,v = (dx,dy) if side == 0 else (dy,-dx)
        im.alpha_composite(figure,(round(240+40*(u-v))-ax,round(153+20*(u+v))-ay))


def mint(proof):
    subprocess.run([sys.executable,HERE/'reduce.py',OUT/'r',OUT/'s','--changed'],check=True,
                   env={**os.environ,'PARTS':'1'})
    frames = [2,4] if proof else list(range(1,13))
    # Ground pins for the yard, shadow and work strips are (128,106), (160,106) and (104,86).
    base = Image.new('RGBA',(4*256,2*172))
    shadow = Image.new('RGBA',(4*320,2*172))
    work = Image.new('RGBA',(4*208,len(frames)*116))
    review = Image.new('RGB',(4*256,3*172),'#f1efe6')
    for side in range(4):
        for state in (1,2):
            key = OUT/f's/coinyard_{state}_0_{side}'
            street = side in (0,3)
            if street:
                bg = Image.open(OUT/f'land-{side}.png').convert('RGBA').crop((240,167,720,443))
            for layer,suffix,width in [(shadow,'_s',320),(base,'',256)]:
                im = Image.open(str(key)+suffix+'.png')
                x,y = im.width//2-width//2,im.height-80-106
                assert im.getbbox()[0]>=x and im.getbbox()[2]<=x+width
                assert im.getbbox()[1]>=y and im.getbbox()[3]<=y+172
                part = im.crop((x,y,x+width,y+172))
                layer.paste(part,(side*width,(state-1)*172))
                if street:
                    bg.alpha_composite(part,(240-width//2,47))
            for j,f in enumerate(frames if state==1 else [0]):
                result = part.copy()
                if f:
                    im = Image.open(OUT/f's/mint_work_{f}_0_{side}.png')
                    x,y = 160-104,230-86
                    left,top,right,bottom = im.getbbox()
                    assert x<=left and right<=x+208 and y<=top and bottom<=y+116, im.getbbox()
                    worker = im.crop((x,y,x+208,y+116))
                    work.paste(worker,(side*208,j*116))
                    result.alpha_composite(worker,(24,20))
                if f in (2,4,0):
                    review.paste(result,(side*256,(2,4,0).index(f)*172),result)
            if street:
                neighbours(bg,side)
                bg.convert('RGB').save(OUT/f'street-{side}-{state}.png')
    review.save(OUT/'mint.png')
    if not proof:
        for name,im in [('mint-yard',base),('mint-shade',shadow),('mint-work',work)]:
            sheet(name,np.asarray(im))


def coin(name):
    # Use only the warm metal, earth and very dark wood of the town palette.
    rgb, alpha = reduce.shrink(Image.open(OUT/(name+'.png')),4)
    on = alpha>.49
    metal = [45,46,47,86,87,49,88,20,21,22,105,15]
    ramp = reduce.PAL[np.array(metal)-1]
    light = rgb @ [.27,.60,.13]
    level = np.searchsorted([45,63,79,96,112,123,141,161,185,208,226],light)
    a = np.zeros((*on.shape,4),np.uint8)
    a[on,:3] = ramp[level[on]]
    a[on,3] = 255
    return Image.fromarray(a)


def states():
    back = coin('back')
    sheet('back',np.asarray(back))
    street = Image.new('RGBA',(72,24))
    strip = Image.new('RGBA',(288,96))
    for j,key in enumerate(('blank','between','half')):
        im = Image.fromarray(reduce.sprite(OUT/'between.png')) if j==1 else coin(key)
        strip.paste(im,(j*96,0))
        key += '-street'
        tiny = Image.fromarray(reduce.sprite(OUT/(key+'.png'))) if j==1 else coin(key)
        street.paste(tiny,(j*24,0))
    sheet('street-states',np.asarray(street))
    sheet('states',np.asarray(strip))
    test = Image.new('RGB',(420,142),'white')
    test.paste(back,(0,7),back)
    test.paste(strip,(110,7),strip)
    test.paste(street,(266,112),street)
    test.save(OUT/'state-check.png')


def faces():
    large = Image.new('RGBA',(384,384))
    ink = Image.new('RGBA',(160,160))
    paper = Image.new('RGB',(8*118,2*165),'white')
    for i,name in enumerate(MARKS):
        im = coin(name)
        large.paste(im,(i%4*96,i//4*96))
        alpha = Image.open(OUT/(name+'-ink.png')).getchannel('A')
        on = alpha.resize((40,40),Image.Resampling.BOX).point(lambda x: 255 if x>100 else 0)
        seal = Image.new('RGBA',(40,40),tuple(map(int,reduce.PAL[45])))
        seal.putalpha(on)
        ink.paste(seal,(i%4*40,i//4*40))
        x,y = i%8*118,i//8*165
        paper.paste(im,(x+11,y+4),im)
        paper.paste(seal,(x+39,y+108),seal)
    for name,im in [('faces',large),('print',ink)]:
        sheet(name,np.asarray(im))
    paper.save(OUT/'test.png')


def sheet(name, pixels):
    im = Image.fromarray(pixels)
    path = OUT/(name+'.webp')
    im.save(path, lossless=True, method=6)
    back = np.asarray(Image.open(path).convert('RGBA'))
    visible = pixels[...,3]>0
    assert np.array_equal(back[...,3],pixels[...,3])
    assert np.array_equal(back[visible],pixels[visible])
    return im


def small():
    proof = Image.new('RGB',(16*40, 464),'white')
    for row, size in enumerate((18,24)):
        im = sheet(f'money-{size}', reduce.sprite(OUT/f'{size}.png'))
        for i in range(len(MARKS)):
            x,y = i%4*size,i//4*size
            mark = im.crop((x,y,x+size,y+size))
            for k, grey in enumerate((False,True)):
                ink = ImageOps.grayscale(mark) if grey else mark
                proof.paste(ink,(i*40+20-size//2, 8+row*34+k*70),mark)
            enlarged = mark.resize((size*3,)*2,Image.Resampling.NEAREST)
            proof.paste(enlarged,((i%8)*80+40-size*3//2,144+row*160+i//8*80),enlarged)
    proof.save(OUT/'read.png')


def catalogue():
    # Fixed cells for the showcase. These are colour WebPs, not palette indices.
    layout = {key: (n,n,4,0,0,list(MARKS)) for key,n in
              [('faces',96),('money-18',18),('money-24',24),('print',40)]}
    states = ['blank','between','half']
    layout['back'] = (96,96,1,0,0,['back'])
    layout['states'] = (96,96,3,0,0,states)
    layout['street-states'] = (24,24,3,0,0,states)
    for key,width in [('mint-yard',256),('mint-shade',320)]:
        layout[key] = (width,172,4,width//2,106,
                       [f'coinyard_{s}_0_{r}' for s in (1,2) for r in range(4)])
    layout['mint-work'] = (208,116,4,104,86,
                           [f'mint_work_{f}_0_{r}' for f in range(1,13) for r in range(4)])
    allowed = {tuple(c) for c in json.loads((HERE/'out/palette.json').read_text())}
    result = {}
    for key,(w,h,cols,x,y,names) in layout.items():
        path = OUT/(key+'.webp')
        im = Image.open(path).convert('RGBA')
        assert im.size == (cols*w,len(names)//cols*h)
        colours = {c for _,c in im.getcolors(128) if c[3]}
        assert colours <= allowed, (key, colours-allowed)
        if key=='print':
            assert len(colours)==1
        cells = []
        for i in range(len(names)):
            a,b = i%cols*w,i//cols*h
            cell = im.crop((a,b,a+w,b+h))
            assert cell.getbbox(), (key,names[i])
            cells.append(cell.convert('LA').tobytes())
        if key in ('faces','money-18','money-24','print'):
            assert len(set(cells))==16
        result[path.name] = dict(bytes=path.stat().st_size, cell=[w,h], columns=cols,
                                 anchor=[x,y], rowMajor=names)
    (OUT/'catalogue.json').write_text(json.dumps(result,indent=2)+'\n')


def gallery():
    catalogue()
    # Keep the words, bar markup and type sizes tied to this build of the game.
    data = json.loads(subprocess.check_output(['bun','-e',"""
        import {COIN_NAMES, COIN_REASONS} from './src/data/text/coin';
        console.log(JSON.stringify(Object.keys(COIN_NAMES).map(key =>
            [key, COIN_NAMES[key].name, COIN_REASONS[key]])));
    """],text=True))
    assert [row[0] for row in data] == list(MARKS)
    css = (HERE.parent/'index.html').read_text().split('<style>')[1].split('/* ---------- boxes on the map')[0]
    bar_css = (HERE.parent/'index.html').read_text().split('#bar{left:',1)[1]
    css += '#bar{left:'+bar_css.split('@media(hover:hover)')[0]
    bar = (OUT/'bar.html').read_text()
    assert '<small>Money</small><b>2,900</b>' in bar
    # The street is staged on the starting map. Show the later date and size
    # of the town that gets the question in this copy of the bar.
    bar = bar.replace('March, 30 BCE','March, 25 BCE')
    bar = bar.replace('<small>People</small><b>210</b>','<small>People</small><b>1,000</b>')
    bar = bar.replace('<div class="stats">','<div class="stats"><i id="chosen"></i>')
    html = PAGE.replace('GAME_CSS',css).replace('GAME_BAR',bar).replace('GAME_COINS',json.dumps(data))
    (OUT/'index.html').write_text(html)


PAGE = r"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>The town’s bronze · Arretium</title>
<style>
GAME_CSS
html,body{height:auto;overflow:visible;background:white;user-select:text;scroll-padding-top:18px}
main{width:min(1060px,94%);margin:0 auto 80px}
header,.head,nav,.switch,.money,.real,.prints,.pick{display:flex;align-items:center}
header,.head{justify-content:space-between;gap:12px;flex-wrap:wrap}
header{padding:36px 0 25px;border-bottom:1px solid var(--ink)}
nav{gap:20px;flex-wrap:wrap}
a{color:inherit;text-underline-offset:5px;text-decoration-color:#c5b9aa}
a:hover{color:#8f4d2d}
h1,h2,.name,blockquote,.letter{font-family:Georgia,"Times New Roman",serif;font-weight:400}
h1{font-size:clamp(34px,4.4vw,52px);letter-spacing:-.043em}
h2{font-size:30px;letter-spacing:-.03em}
h3{font-size:16px;margin:0 0 10px}
section{padding:38px 0;border-bottom:1px solid #d5d6cf}
.head{margin-bottom:20px}
.head p,figcaption,.note{font-size:15px;color:var(--dim)}
.coins{display:grid;grid-template-columns:58% 1fr;gap:3%}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px 0}
i{display:block;flex:none;background-repeat:no-repeat;image-rendering:pixelated}
.pick{flex-direction:column;justify-content:center;gap:5px;padding:8px 0;font-size:15px;
  font-weight:400;background:white!important;color:var(--ink)!important;border:0;border-radius:4px}
.pick:hover,.pick[aria-pressed=true]{background:#faf6ee!important}
.pick[aria-pressed=true]{box-shadow:inset 0 0 0 1px #aa8158}
.pick[aria-pressed=true] span{font-weight:700}
.inspect{text-align:center;border-left:1px solid var(--line);display:flex;flex-direction:column;justify-content:center;align-items:center;padding:0 12px 0 32px}
.name{font-size:30px;letter-spacing:-.02em;margin-top:16px}
blockquote{max-width:320px;font-size:19px;line-height:1.45;font-style:italic;min-height:84px;margin:10px 0 4px}
.inspect .note{font-size:14px}
#bar{max-width:100%;margin:12px 1px 24px;border:1px solid #d4d7d2;border-radius:10px;overflow:auto;pointer-events:none}
#bar .stats{align-items:center}
#bar .stat{min-width:76px}
.switch{gap:3px}
.switch button,.pause{font-size:14px;min-height:34px;padding:0 11px}
.rows{display:grid;grid-template-columns:repeat(2,1fr);gap:0 32px}
.money{min-height:90px;justify-content:space-evenly;border-top:1px solid var(--line);gap:4px}
.real{gap:4px}
.real .stat{min-width:65px;padding-left:4px}
.zoom{display:flex;align-items:center;gap:16px;padding:0 10px}
.grey{filter:grayscale(1)}
.mute .pick span,.mute .money .label{visibility:hidden}
.mute :is(.name,blockquote,.inspect .note){visibility:hidden}
.label{width:102px;font-size:14px}
.reverse{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;text-align:center}
.reverse i{margin:0 auto 10px}
.reverse figcaption{display:flex;align-items:center;justify-content:center;gap:8px;min-height:24px}
.reverse .little{background-image:url(street-states.webp);width:24px;height:24px;margin:0}
.post{display:grid;grid-template-columns:1fr 1fr;align-items:center;gap:5%}
.letter{max-width:490px;padding:28px 36px;background:#faf7f0;font-size:19px;line-height:1.52}
.letter p{margin-bottom:14px}
.letter i{margin-top:8px}
.prints{display:grid;grid-template-columns:repeat(4,1fr);gap:18px 4px;justify-items:center}
.prints button{padding:5px 10px;border:0}
.prints button:hover,.prints button[aria-pressed=true]{background:#f5eee2}
.streets{display:grid;grid-template-columns:repeat(2,480px);gap:20px 10px;justify-content:space-between}
.street{position:relative;width:480px;height:276px}
.street img{display:block;image-rendering:pixelated}
.street i{position:absolute;top:67px;left:136px;width:208px;height:116px;background:url(mint-work.webp) var(--x) var(--y,-116px)}
.streets figcaption{margin-top:7px}
.streets figure{overflow:auto}
details{margin-top:18px;color:var(--dim);overflow:auto}
summary{cursor:pointer}
details img{margin:10px 0}
@media(max-width:1030px){.streets{grid-template-columns:1fr;justify-items:center}.streets figure{max-width:100%}
.rows{grid-template-columns:1fr}.inspect{padding:0 0 0 12px}.money{justify-content:space-around}}
@media(max-width:800px){.coins{grid-template-columns:1fr;gap:24px}.inspect{border:0}.post{grid-template-columns:1fr;gap:24px}.letter{margin:auto}}
@media(max-width:550px){.grid,.reverse{grid-template-columns:repeat(2,1fr)}.money{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:0;padding:10px 0}
.label{grid-column:1/-1;width:100%;margin:0 0 6px}.zoom{padding:0;gap:5px}.real .stat{padding-right:0;min-width:52px}
nav{gap:12px}.head p{width:100%}.letter{padding:24px}header{padding:22px 0}.streets figure{width:100%}
.street{margin-left:calc(min(0px,47vw - 240px))}}
</style></head>
<body><main>
<header><h1>The town’s bronze</h1>
<nav><a href="#faces">Faces</a><a href="#money">Money</a><a href="#letter">Letter</a><a href="#mint">Mint</a></nav></header>
<section id="faces">
<div class="head"><h2>What shall stand on it?</h2>
<div class="switch"><button id="names">Hide names</button><button id="tone">Show grey</button></div></div>
<div class="coins"><div class="grid" id="grid"></div>
<div class="inspect" aria-live="polite"><div id="large"></div>
<div class="name" id="name"></div><blockquote id="reason"></blockquote><div class="note">Petronius</div></div></div>
</section>
<section>
<div class="reverse">
<figure><i style="background-image:url(back.webp);width:96px;height:96px"></i><figcaption>The back</figcaption></figure>
<figure><i style="background-image:url(states.webp);width:96px;height:96px"></i><figcaption><i class="little"></i>A blank</figcaption></figure>
<figure><i style="background-image:url(states.webp);background-position:-96px 0;width:96px;height:96px"></i><figcaption><i class="little" style="background-position:-24px 0"></i>Between the dies</figcaption></figure>
<figure><i style="background-image:url(states.webp);background-position:-192px 0;width:96px;height:96px"></i><figcaption><i class="little" style="background-position:-48px 0"></i>Cut them in half</figcaption></figure>
</div></section>
<section id="money">
<div class="head"><h2>Beside Money</h2>
<p>Actual size, then 3×</p>
<div class="switch" id="sizes" aria-label="Size in the top bar"><button aria-pressed="true">18 px</button><button aria-pressed="false">24 px</button></div>
<div class="switch" id="tones"><button aria-pressed="true">Colour</button><button aria-pressed="false">Grey</button></div>
</div>
<div id="bar" inert>GAME_BAR</div>
<div class="rows" id="rows"></div></section>
<section id="letter">
<div class="head"><h2>The town’s seal</h2><p>40 pixels · One ink</p></div>
<div class="post">
<div class="letter"><p>To the potters at Pisae,</p>
<p>The cart brought all twelve bowls. One has a chip in the rim. Keep the money for that one, too.</p>
<p>I dropped it.</p><div id="stamp"></div></div>
<div class="prints" id="prints"></div>
</div></section>
<section id="mint"><div class="head"><h2>Two months at the mint</h2>
<button class="pause" id="pause">Pause</button></div>
<div class="streets">
<figure><div class="street"><img width="480" height="276" src="street-0-1.png" alt="The hammer rises above the lower die."><i style="--x:0px"></i></div><figcaption>At work · From the right</figcaption></figure>
<figure><div class="street"><img width="480" height="276" src="street-0-2.png" alt="A cat sits where the die stood."></div><figcaption>Cold · From the right</figcaption></figure>
<figure><div class="street"><img width="480" height="276" src="street-3-1.png" alt="The same workshop from the other end of the street."><i style="--x:-624px"></i></div><figcaption>At work · From the left</figcaption></figure>
<figure><div class="street"><img width="480" height="276" src="street-3-2.png" alt="The hearth has gone dark."></div><figcaption>Cold · From the left</figcaption></figure>
</div>
<details><summary>All four sides</summary><img src="mint.png" width="1024" height="516" alt="Hammer high, striking, and cold."></details>
</section></main>
<script>
const data=GAME_COINS;
const $=id=>document.getElementById(id);
function piece(kind,i,size,zoom=1){
  const n=size*zoom;
  return '<i aria-hidden="true" style="width:'+n+'px;height:'+n+'px;background-image:url('+kind+'.webp);background-size:'+4*n+'px;background-position:'+(-n*(i%4))+'px '+(-n*Math.floor(i/4))+'px"></i>';
}
let selected=10, size=18;
function choose(i){
  selected=i;
  $('large').innerHTML=piece('faces',i,96,3);
  $('name').textContent=data[i][1];
  $('reason').textContent='“'+data[i][2]+'”';
  $('stamp').innerHTML=piece('print',i,40);
  $('chosen').innerHTML=piece('money-'+size,i,size);
  for(const id of ['grid','prints']) [...$(id).children].forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
}
data.forEach(([key,name],i)=>{
  for (const id of ['grid','prints']){
    const b=document.createElement('button');
    b.setAttribute('aria-label',name);
    b.onclick=()=>choose(i);
    if(id==='grid'){
      b.className='pick';
      b.innerHTML=piece('faces',i,96)+'<span>'+name+'</span>';
    }else b.innerHTML=piece('print',i,40);
    $(id).append(b);
  }
  const stat='<div class="stat">'+document.querySelector('#bar [data-page="money"]').innerHTML+'</div>';
  $('rows').insertAdjacentHTML('beforeend','<div class="money"><span class="label">'+name+'</span>'+
    [18,24].map(n=>'<div class="real">'+piece('money-'+n,i,n)+stat+'</div>').join('')+
    '<div class="zoom">'+piece('money-18',i,18,3)+piece('money-24',i,24,3)+'</div></div>');
});
choose(selected);
[...$('sizes').children].forEach((el,j)=>el.onclick=()=>{
  size=[18,24][j];
  [...$('sizes').children].forEach(b=>b.setAttribute('aria-pressed',el===b));
  choose(selected);
});
function grey(on){
  for(const el of document.querySelectorAll('.coins,#money .rows,#bar,.reverse')) el.classList.toggle('grey',on);
  $('tone').textContent=on?'Show colour':'Show grey';
  [...$('tones').children].forEach((b,j)=>b.setAttribute('aria-pressed',j===Number(on)));
}
$('tone').onclick=()=>grey(!$('grid').parentElement.classList.contains('grey'));
[...$('tones').children].forEach((b,j)=>b.onclick=()=>grey(!!j));
$('names').onclick=()=>$('names').textContent=document.body.classList.toggle('mute')?'Show names':'Hide names';
let play=!matchMedia('(prefers-reduced-motion: reduce)').matches, frame=2;
function caption(){$('pause').textContent=play?'Pause':'Play'}
$('pause').onclick=()=>{play=!play;caption()};
caption();
setInterval(()=>{
  if(!play || document.hidden || $('mint').getBoundingClientRect().top>innerHeight) return;
  frame=frame%12+1;
  $('mint').style.setProperty('--y',-116*(frame-1)+'px');
},205);
</script></body></html>"""


if __name__ == '__main__':
    action = sys.argv[2] if len(sys.argv)>2 else 'all'
    if action in ('land','all'):
        land()
    if action in ('mint','proof','all'):
        mint(action=='proof')
    if action in ('small','all'):
        small()
    if action in ('faces','all'):
        faces()
    if action in ('states','all'):
        states()
    if action in ('gallery','all'):
        gallery()

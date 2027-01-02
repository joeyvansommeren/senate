"""Public jobs for make.sh. Ground draws the flat squares and pools separately."""
from nature_finish import GARDENS


STREET = """
well wellfine fountain fountainfine shrine shrinefine crossroads offering godfigure trophy
gate gatepier gatearch poolrim poolcorner
baths baths_burns largeBaths bathdry bathfire bathers largeBaths_burns
domus domus_open domussite walk
clerks clerks_work clerks_burns
""".split()
WORKS = """
site1 site2 site3 conduit temple templew templebay
hallcentre
thseats thshade thmoss thsite tharches thstage thscreen thwall thstatue thplank thchair propdoor
ruin1 ruin2 ruin3 ruin4 ruin5 ruin1_weeds ruin2_weeds ruin3_weeds ruin4_weeds ruin5_weeds ash1 ash2 ash3 ash4 ash5
""".split()
WATER = """
aqtop aqlow aqpier aqfoot aqbend aqground aqgroundbend aqtwin aqtwinbend aqwater aqwaterbend
aqleak aqrubble aqpeg aqscaf aqcrane aqyard aqspring aqtower aqbasin aqlink
saqtop saqlow saqpier saqfoot saqbend
decklow deckhigh raillow railhigh pierlow pierhigh pierhead pierfoam plank plankrail ferrystage
ramp deckworn bank bankrail bar stonelow stonehigh stonepier stonepierlow stonedeck stonewall
stoneramp stonerampwall centrehigh
""".split()
IRON = """
ironrock ironearth ironseep ironbeach oldslag oldslagsod ironcut ironcutsod ironadit ironadit_out irondrain
ironyard ironyard_work ironslag ironore ironstack
""".split()
# The port, the slip, the gate inn and the works of the shore, see water.py. They have the sun of the workshops: street_light.py.
SHORE = ('slip slip_boat slip_barge slip_coaster port portcrane pier breakwater gateinn pans oysterbed weir shorehut sauceyard '
         'portwet portcorner portfoam slipfoot slipfoam wharf wharfstage wharflow wharfsteps wharfcrane').split()
# Walls, shops and yards of war, and the shed of the warships, see war_things.py and warships.py. They keep the plain sun of the figures who stand on them.
WAR = """
wall wallcorner wallstep wallend wallmark wallhole towngate gatewing towntower towerguard palisade palisade_burns palisadesod palisadesite palisadesitesod fencegate fencegatesod fencewing fencegatesite fencegatesitesod siegeladder ladderfall signaltower_burns
surgeon surgeon_work warsmithy warsmithy_work shieldshop shieldshop_work armoury armoury_stock armoury_work
drillfield drillfield_work horseyard horseyard_work signaltower signaltower_work engineyard yardwork
wallsite gatesite towersite surgeonsite smithysite shieldsite armourysite drillsite horsesite signalsite enginesite
shipshed shedship shedsite slip_trireme slip_liburna slip_guardboat
shieldshop_burns warsmithy_burns armoury_burns surgeon_burns drillfield_burns horseyard_burns engineyard_burns towntower_burns towngate_burns shipshed_burns
""".split()
WAR_LAYERS = 'wallmark palisadesod palisadesitesod fencegatesod fencegatesitesod fencewing gatewing towerguard armoury_stock yardwork shedship slip_trireme slip_liburna slip_guardboat'.split() + [name for name in WAR if name.endswith('_work')]
BUILDERS = 'brickyard brickyard_fire brickyard_work brickyard_cover brickyard_burns camp camp_fire camp_work camp_sleep'.split() # see bricks.py. They have the sun of the workshops too
SHORE += BUILDERS
GOD = 'jupiter minerva venus mercury vulcan diana hercules portunus'.split()
TEMPLES = ([f'god_{name}' for name in GOD] + [f'godaltar_{name}' for name in GOD] +
           [f'godfeast_{name}' for name in GOD] + ['godsite2', 'godsite3', 'godsite4', 'godsite5'])
ELITE_LAYERS = 'elite_open elite_shut elite_water elite_bloom elite_lamps elite_birds elite_litter'.split()
NAMES = tuple(STREET + WORKS + TEMPLES + IRON + WATER + SHORE + WAR + ['elite'] + ELITE_LAYERS)
LAYERS = set('portfoam slipfoam clerks_work bathdry bathfire bathers templebay domus_open thmoss aqleak pierfoam deckworn slip_boat slip_barge slip_coaster portcrane wharfcrane '
             'brickyard_fire brickyard_work brickyard_cover camp_fire camp_work camp_sleep ironearth ironseep ironbeach oldslagsod ironcutsod ironadit_out irondrain ironyard_work'.split()) | {f'godfeast_{name}' for name in GOD} | set(ELITE_LAYERS) | set(WAR_LAYERS)
SHADE_ONLY = {'thshade'}
FIGURES = ('raft',)

# Some assemblies span more than one finishing pipeline. Keep their original
# owners (and light masks), but give every part the same roof and sky.
FROM_WORKS = frozenset("""
hall hallsite hallcourt hallyard hallwing hallupper hallround hallsign hallraw hallstall hallcloth
watch watch_top watchfine watchfine_top watch_burns troupecart
""".split())
GARDEN = frozenset(GARDENS) | {'garden', 'bench'}
DEPTH = (frozenset(NAMES) - {'domus', 'domus_open', 'elite', *ELITE_LAYERS} - set(SHORE) - set(WAR)) | FROM_WORKS | GARDEN | {'fieldplanks'}


def body(name):
    return (name in NAMES and name not in LAYERS | SHADE_ONLY
            and not name.endswith(('_burns', '_weeds')))


def prepare(m):
    # The roof has its own stream. A sign, a flame and a door must see
    # exactly the same clay, even when their animation seeds differ.
    from detail_street import prepare_tiles
    from kit import S
    prepare_tiles(m, 0)
    # Keep the new lip out of the sunlight sample for the timber doors.
    m.gutter = ('woodGutterD', 'woodGutterL')
    S['woodGutterD'], S['woodGutterL'] = S['woodD'], S['woodL']
    m.public = True


if __name__ == '__main__':
    print(*NAMES, *FIGURES, sep='\n')

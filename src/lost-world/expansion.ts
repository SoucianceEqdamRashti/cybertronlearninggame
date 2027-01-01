import { encounter, type Species } from './encounters';
import { formations } from './formations';
import type { Entity, Level, Power, Surface } from './levels';

export type Theme = 'wild' | 'cave' | 'workshop' | 'ice' | 'sky' | 'heat' | 'relay' | 'ruin' | 'launch';
type Strip = readonly [end: number, height?: number | 'gap', kind?: Surface['kind']];
type Feature = readonly [x: number, kind: 'lookout' | 'alcove' | 'key' | 'switch' | 'tunnel' | 'flight' | 'lift' | 'vault' | 'vent'];
type Guest = readonly [x: number, species: Species, patrol?: number];
type AreaDesign = {
  title: readonly [string, string]; theme: Theme; terrain: readonly Strip[];
  features: readonly Feature[]; guests: readonly Guest[]; kit?: Power;
};
export type RouteAction = { x: number; kind: 'jump' | 'duck' | 'tower' | 'door' | 'flight' | 'lift'; end: number; y?: number; link?: string };
export type Area = {
  x: number; end: number; title: AreaDesign['title']; theme: Theme; route: RouteAction[];
};

const sector = (en: string, sv: string, theme: Theme, terrain: AreaDesign['terrain'], features: AreaDesign['features'],
                guests: AreaDesign['guests'], kit?: Power): AreaDesign =>
  ({ title: [en, sv], theme, terrain, features, guests, kit });

const chapters: Record<string, AreaDesign[]> = {
  crash: [
    sector('Debris Trail', 'Vrakspåret', 'wild', [[350], [420, 'gap'], [860, 375], [1130, 400], [1470, 425], [1840]],
      [[520, 'lookout'], [1215, 'alcove']], [[680, 'beetle', 45], [1020, 'beetle', 32], [1610, 'beetle', 40]]),
    sector('Antenna Grove', 'Antennlunden', 'ruin', [[480], [820, 440], [1140, 420], [1220, 'gap'], [1620, 390], [1930]],
      [[540, 'tunnel'], [1340, 'switch']], [[310, 'beetle', 36], [925, 'beetle', 38], [1720, 'beetle', 35]]),
    sector('Red Mesa', 'Röda mesan', 'wild', [[300], [720, 355], [1060, 317], [1420, 356], [1500, 'gap'], [1880]],
      [[445, 'lookout'], [1160, 'alcove']], [[208, 'beetle', 30], [857, 'beetle', 37], [1650, 'beetle', 48]]),
    sector('Signal River', 'Signalfloden', 'cave', [[390], [470, 'gap'], [930, 430], [1230, 400], [1320, 'gap'], [1820]],
      [[620, 'vault'], [1470, 'lookout']], [[260, 'beetle', 30], [1070, 'beetle', 40], [1720, 'beetle', 38]]),
    sector('Beacon Plateau', 'Fyrplatån', 'relay', [[420], [760, 363], [1130, 330], [1440, 365], [1520, 'gap'], [1940]],
      [[520, 'key'], [1660, 'lookout']], [[295, 'beetle', 25], [920, 'beetle', 48], [1280, 'beetle', 35]]),
  ],
  cavern: [
    sector('Lantern Grotto', 'Lyktsalen', 'cave', [[310], [685, 441], [1075, 419], [1150, 'gap'], [1540, 390], [2050]],
      [[405, 'tunnel'], [1290, 'lookout']], [[220, 'beetle', 27], [810, 'vine'], [1740, 'vine']]),
    sector('Glass Organ', 'Glasorgeln', 'ice', [[395], [790, 360], [1120, 324], [1200, 'gap'], [1640, 368], [2040]],
      [[545, 'vault'], [1360, 'lookout']], [[250, 'vine'], [928, 'beetle', 36], [1795, 'vine']]),
    sector('Mushroom Sump', 'Svampsänkan', 'wild', [[325], [790, 447], [1250, 420], [1320, 'gap'], [1780, 385], [2100]],
      [[435, 'tunnel'], [1460, 'switch']], [[250, 'beetle', 26], [932, 'vine'], [1900, 'vine']]),
    sector('Mirror Wells', 'Spegelbrunnarna', 'cave', [[375], [450, 'gap'], [880, 425], [1310, 392], [1730, 354], [2070]],
      [[595, 'lookout'], [1450, 'alcove']], [[245, 'vine'], [1030, 'beetle', 38], [1870, 'vine']]),
    sector('Crystal Crown', 'Kristallkronan', 'relay', [[430], [790, 365], [1240, 330], [1325, 'gap'], [1740, 372], [2060]],
      [[535, 'key'], [1450, 'lookout']], [[300, 'vine'], [935, 'vine'], [1890, 'beetle', 37]]),
  ],
  outpost: [
    sector('Lost Cargo', 'Lastdepån', 'workshop', [[420], [500, 'gap'], [925, 374], [1375, 399], [1770, 425], [2180]],
      [[625, 'switch'], [1560, 'alcove']], [[260, 'crawler', 56], [1040, 'crawler', 64], [1970, 'beetle', 34]], 'blaster'),
    sector('Transmitter Hill', 'Sändarhöjden', 'relay', [[380], [800, 361], [1200, 327], [1280, 'gap'], [1800, 370], [2210]],
      [[505, 'lookout'], [1415, 'vault']], [[240, 'blob', 18], [990, 'blob', 24], [1960, 'crawler', 49]], 'blaster'),
    sector('Maintenance Tunnels', 'Servicetunnlarna', 'cave', [[320], [775, 443], [1200, 421], [1640, 384], [1720, 'gap'], [2200]],
      [[425, 'tunnel'], [1325, 'key']], [[245, 'crawler', 28], [960, 'vine'], [1910, 'blob', 20]], 'shield'),
    sector('Cargo Crane', 'Lastkranen', 'workshop', [[430], [600, 'gap'], [1020, 395], [1450, 365], [1530, 'gap'], [2180]],
      [[430, 'lift'], [1170, 'lookout']], [[310, 'beetle', 30], [775, 'blob'], [1790, 'crawler', 58]], 'blaster'),
    sector('Listening Post', 'Lyssnarposten', 'ruin', [[580], [985, 430], [1400, 392], [1810, 349], [2220]],
      [[675, 'tunnel'], [1495, 'switch']], [[300, 'crawler', 56], [1135, 'blob', 23], [1965, 'blob', 22]]),
  ],
  scrap: [
    sector('Sorting Line', 'Sorteringslinjen', 'workshop', [[410], [800, 400, 'belt'], [1000], [1200, 'gap'], [1680, 392], [2310]],
      [[1000, 'lift'], [1400, 'lookout']], [[300, 'crawler', 60], [660, 'hover', 58], [1490, 'crawler', 51], [2050, 'guard', 60]], 'blaster'),
    sector('Compactor Pit', 'Pressgropen', 'cave', [[420], [880, 446], [1310, 420], [1400, 'gap'], [1870, 390], [2340]],
      [[535, 'tunnel'], [1500, 'vault']], [[320, 'burrow'], [1080, 'vine'], [1760, 'hover', 47], [2085, 'turret']], 'shield'),
    sector('Freight Towers', 'Godstornen', 'ruin', [[437], [892, 362], [1210, 321], [1290, 'gap'], [1830, 370], [2320]],
      [[540, 'key'], [1450, 'lookout']], [[260, 'guard', 44], [1025, 'hover', 55], [1560, 'crawler', 55], [2110, 'burrow']], 'blaster'),
    sector('Magnet Run', 'Magnetbanan', 'relay', [[390], [770, 399, 'belt'], [920], [1120, 'gap'], [1520, 365], [1850, 385], [2390]],
      [[920, 'lift'], [1630, 'switch']], [[290, 'crawler', 44], [610, 'guard', 52], [1355, 'hover', 44], [2140, 'turret']], 'shield'),
    sector('Salvage Garden', 'Skrotträdgården', 'wild', [[480], [820, 432], [1300, 400], [1380, 'gap'], [1880, 368], [2350]],
      [[535, 'alcove'], [1135, 'vent'], [1560, 'lookout']], [[320, 'blob', 30], [1050, 'vine'], [1700, 'beetle', 55], [2110, 'guard', 54]], 'boost'),
  ],
  sky: [
    sector('Windward Ruins', 'Vindruinerna', 'sky', [[510], [780, 'gap'], [1260, 336], [1630, 370], [1720, 'gap'], [2450]],
      [[510, 'flight'], [1370, 'lookout']], [[350, 'hover', 60], [1100, 'hover', 54], [1910, 'blob', 27], [2220, 'guard', 53]]),
    sector('Cloud Cistern', 'Molnmagasinet', 'cave', [[440], [900, 446], [1320, 410], [1410, 'gap'], [1880, 377], [2420]],
      [[530, 'tunnel'], [1530, 'vault']], [[340, 'beetle', 37], [1060, 'burrow'], [1750, 'hover', 48], [2170, 'turret']], 'shield'),
    sector('Updraft Gardens', 'Vindträdgårdarna', 'wild', [[410], [760, 357], [1140, 320], [1450, 357], [1530, 'gap'], [2480]],
      [[525, 'lookout'], [1710, 'alcove'], [1880, 'vent']], [[280, 'vine'], [970, 'hover', 51], [1300, 'blob'], [2040, 'guard', 53]], 'boost'),
    sector('Bridge of Kites', 'Drakbron', 'sky', [[390], [700, 378], [920, 'gap'], [1410, 350], [1840, 398], [2480]],
      [[700, 'lift'], [1520, 'switch']], [[275, 'hover', 58], [1230, 'guard', 54], [1740, 'hover', 53], [2180, 'turret']], 'blaster'),
    sector('Weather Station', 'Väderstationen', 'relay', [[535], [800, 'gap'], [1290, 350], [1720, 388], [1810, 'gap'], [2460]],
      [[535, 'flight'], [1415, 'key']], [[400, 'hover', 55], [1110, 'hover', 52], [2050, 'guard', 58], [2280, 'turret']]),
  ],
  frozen: [
    sector('Permafrost Road', 'Tjälvägen', 'ice', [[355], [715, 400, 'ice'], [995, 378], [1080, 'gap'], [1650, 403], [2410]],
      [[405, 'lookout'], [1245, 'switch'], [1830, 'vent']], [[280, 'crawler', 43], [875, 'burrow'], [1450, 'turret'], [2090, 'guard', 61]], 'shield'),
    sector('Whale Fossil', 'Valfossilet', 'cave', [[475], [980, 443], [1400, 419], [1480, 'gap'], [1990, 382], [2440]],
      [[570, 'tunnel'], [1640, 'vault']], [[360, 'vine'], [1100, 'burrow'], [1835, 'hover', 63], [2205, 'guard', 48]], 'blaster'),
    sector('Reactor Galleries', 'Reaktorhallarna', 'workshop', [[430], [650, 'gap'], [1160, 381], [1650, 353], [2060, 400], [2430]],
      [[430, 'lift'], [1320, 'key']], [[278, 'guard', 38], [930, 'turret'], [1530, 'crawler', 32], [2200, 'hover', 55]], 'shield'),
    sector('Cold Storage', 'Kyllagret', 'ice', [[390], [820, 416, 'ice'], [1270, 383], [1340, 'gap'], [1850, 349], [2500]],
      [[885, 'switch'], [1510, 'lookout']], [[240, 'burrow'], [640, 'crawler', 39], [1650, 'hover', 58], [2225, 'turret']], 'blaster'),
    sector('Aurora Lab', 'Norrljuslabbet', 'relay', [[510], [905, 364], [1310, 321], [1660, 356], [1750, 'gap'], [2480]],
      [[620, 'alcove'], [1950, 'lookout']], [[359, 'hover', 65], [1060, 'guard', 38], [1470, 'turret'], [2250, 'burrow']], 'shield'),
  ],
  foundry: [
    sector('Obsidian Ramp', 'Obsidianrampen', 'heat', [[480], [560, 'gap'], [1080, 372], [1500, 333], [1900, 365], [1980, 'gap'], [2760]],
      [[710, 'lookout'], [1430, 'vent'], [1635, 'alcove']], [[325, 'crawler', 54], [965, 'burrow'], [1320, 'turret'], [1800, 'hover', 42], [2220, 'shield', 53], [2540, 'guard', 43]], 'boost'),
    sector('Smelter Cut', 'Smältverksschaktet', 'workshop', [[480], [930, 441], [1370, 412], [1470, 'gap'], [1950, 375], [2350, 402], [2780]],
      [[590, 'tunnel'], [1630, 'key']], [[290, 'burrow'], [800, 'vine'], [1160, 'guard', 54], [1780, 'crawler', 36], [2130, 'turret'], [2540, 'hover', 60]], 'shield'),
    sector('Magma Aqueduct', 'Magmaakvedukten', 'heat', [[500], [720, 'gap'], [1220, 385], [1690, 355], [2070, 390], [2160, 'gap'], [2860]],
      [[500, 'lift'], [1380, 'vault']], [[335, 'turret'], [1000, 'hover', 58], [1510, 'shield', 35], [1850, 'vine'], [2390, 'burrow'], [2620, 'crawler', 55]], 'blaster'),
    sector('Bellows Tower', 'Bälgtornet', 'relay', [[475], [940, 356], [1390, 312], [1830, 355], [1910, 'gap'], [2400, 380], [2810]],
      [[590, 'switch'], [2060, 'lookout']], [[320, 'guard', 52], [825, 'crawler', 32], [1160, 'hover', 63], [1625, 'turret'], [2220, 'shield', 28], [2580, 'blob', 25]], 'shield'),
    sector('Cooling Yard', 'Kylgården', 'ruin', [[560], [945, 429], [1360, 396], [1750, 355], [1830, 'gap'], [2310, 380], [2780]],
      [[665, 'alcove'], [1970, 'lookout']], [[400, 'crawler', 42], [820, 'burrow'], [1160, 'turret'], [1560, 'hover', 58], [2210, 'guard', 48], [2520, 'shield', 48]], 'blaster'),
  ],
  neon: [
    sector('Prism Concourse', 'Prismagången', 'relay', [[500], [860, 420], [1320, 379], [1800, 348], [1880, 'gap'], [2360, 380], [2880]],
      [[575, 'tunnel'], [1490, 'vault']], [[350, 'shield', 60], [1070, 'turret'], [1650, 'hover', 50], [2110, 'crawler', 50], [2540, 'guard', 42]], 'shield'),
    sector('Backlight Tunnels', 'Ljustunnlarna', 'cave', [[470], [900, 442], [1340, 415], [1430, 'gap'], [1930, 384], [2370, 362], [2900]],
      [[580, 'tunnel'], [1020, 'vent'], [1575, 'switch']], [[325, 'burrow'], [785, 'vine'], [1150, 'shield', 49], [1740, 'guard', 36], [2200, 'turret'], [2640, 'blob', 24]], 'blaster'),
    sector('Memory Stacks', 'Minnesarkivet', 'workshop', [[530], [950, 358], [1430, 317], [1515, 'gap'], [2000, 352], [2460, 395], [2910]],
      [[655, 'key'], [1680, 'lookout']], [[372, 'guard', 50], [815, 'hover', 42], [1280, 'shield', 45], [1860, 'turret'], [2220, 'crawler', 53], [2700, 'burrow']], 'shield'),
    sector('Switchback Circuit', 'Slingkretsen', 'ruin', [[540], [755, 'gap'], [1290, 377], [1650, 413], [2040, 381], [2130, 'gap'], [2910]],
      [[540, 'lift'], [1390, 'switch']], [[420, 'turret'], [1020, 'hover', 59], [1540, 'burrow'], [1880, 'crawler', 52], [2435, 'shield', 54], [2700, 'guard', 41]], 'blaster'),
    sector('Phosphor Garden', 'Fosforträdgården', 'wild', [[520], [975, 428], [1490, 397], [2010, 356], [2095, 'gap'], [2580, 390], [2920]],
      [[620, 'alcove'], [2230, 'lookout']], [[365, 'blob', 25], [875, 'vine'], [1290, 'turret'], [1800, 'hover', 49], [2420, 'guard', 48], [2720, 'shield', 33]], 'boost'),
  ],
  storm: [
    sector('Thunder Shelves', 'Åskhyllorna', 'sky', [[540], [825, 'gap'], [1340, 342], [1790, 380], [1880, 'gap'], [2420, 400], [3040]],
      [[540, 'flight'], [1480, 'lookout']], [[410, 'hover', 62], [1160, 'turret'], [1710, 'guard', 36], [2170, 'hover', 60], [2670, 'shield', 44], [2870, 'burrow']]),
    sector('Grounding Vault', 'Jordningsvalvet', 'cave', [[540], [1000, 446], [1440, 420], [1860, 386], [1950, 'gap'], [2460, 364], [3080]],
      [[655, 'tunnel'], [2080, 'vault']], [[400, 'burrow'], [883, 'vine'], [1250, 'shield', 43], [1670, 'turret'], [2320, 'guard', 54], [2725, 'hover', 52]], 'shield'),
    sector('Lightning Conduits', 'Blixtledningarna', 'relay', [[520], [745, 'gap'], [1250, 361], [1670, 322], [2100, 361], [2520, 397], [3060]],
      [[520, 'lift'], [1750, 'switch']], [[380, 'turret'], [1010, 'hover', 46], [1510, 'shield', 46], [1950, 'guard', 44], [2310, 'hover', 51], [2770, 'turret']], 'blaster'),
    sector('Wind Engine', 'Vindmotorn', 'workshop', [[550], [970, 400, 'belt'], [1105], [1370, 'gap'], [1870, 348], [2280, 385], [3110]],
      [[1105, 'flight'], [2000, 'key']], [[380, 'crawler', 65], [805, 'turret'], [1590, 'hover', 50], [2140, 'guard', 53], [2500, 'shield', 55], [2820, 'burrow']], 'shield'),
    sector('The Eye', 'Stormögat', 'ruin', [[470], [880, 359], [1330, 319], [1420, 'gap'], [1920, 363], [2390, 400], [3080]],
      [[590, 'alcove'], [2040, 'lookout'], [2505, 'vent']], [[320, 'turret'], [785, 'hover', 39], [1110, 'shield', 60], [1690, 'guard', 51], [2270, 'hover', 42], [2690, 'mech', 63]], 'blaster'),
  ],
  fortress: [
    sector('Outer Rampart', 'Yttre muren', 'ruin', [[500], [960, 359], [1400, 315], [1485, 'gap'], [1990, 363], [2430, 391], [3110]],
      [[645, 'key'], [1640, 'lookout']], [[340, 'guard', 64], [820, 'shield', 30], [1190, 'turret'], [1810, 'hover', 42], [2180, 'crawler', 53], [2750, 'shield', 51]], 'blaster'),
    sector('Siege Tunnels', 'Belägringstunnlarna', 'cave', [[520], [1000, 445], [1480, 414], [1560, 'gap'], [2040, 376], [2530, 403], [3160]],
      [[640, 'tunnel'], [1690, 'vault'], [1950, 'vent']], [[350, 'burrow'], [840, 'vine'], [1290, 'guard', 56], [1860, 'shield', 54], [2260, 'turret'], [2780, 'crawler', 54]], 'shield'),
    sector('Founders’ Court', 'Grundarnas gård', 'wild', [[530], [990, 430], [1460, 397], [1900, 356], [1980, 'gap'], [2480, 385], [3190]],
      [[635, 'alcove'], [2120, 'switch']], [[390, 'blob', 38], [870, 'shield', 35], [1245, 'hover', 52], [1760, 'turret'], [2350, 'guard', 40], [2820, 'mech', 68]], 'boost'),
    sector('Watchtower Array', 'Vakttornen', 'relay', [[530], [745, 'gap'], [1290, 380], [1720, 340], [2210, 302], [2600, 350], [3170]],
      [[530, 'lift'], [1810, 'lookout']], [[388, 'turret'], [1000, 'guard', 62], [1560, 'hover', 56], [2040, 'shield', 51], [2440, 'hover', 45], [2900, 'guard', 55]], 'blaster'),
    sector('Mech Hangar', 'Mechhangaren', 'workshop', [[550], [990, 400, 'belt'], [1270, 402], [1360, 'gap'], [1860, 370], [2380, 401], [3200]],
      [[1440, 'key'], [2465, 'lookout']], [[365, 'crawler', 51], [847, 'turret'], [1150, 'shield', 39], [1700, 'guard', 38], [2180, 'hover', 60], [2820, 'mech', 79]], 'shield'),
  ],
  escape: [
    sector('Burning Horizon', 'Brinnande horisonten', 'heat', [[570], [650, 'gap'], [1150, 374], [1590, 333], [2060, 369], [2140, 'gap'], [2740, 399], [3340]],
      [[800, 'lookout'], [1710, 'alcove'], [2280, 'vent']], [[400, 'crawler', 63], [1040, 'turret'], [1390, 'hover', 57], [1900, 'shield', 42], [2470, 'burrow'], [3050, 'guard', 55]], 'blaster'),
    sector('Emergency Causeway', 'Reservbron', 'sky', [[590], [860, 'gap'], [1390, 335], [1840, 372], [1930, 'gap'], [2500, 404], [2850, 380], [3360]],
      [[590, 'flight'], [1510, 'switch']], [[440, 'hover', 65], [1115, 'turret'], [1710, 'shield', 41], [2240, 'hover', 67], [2700, 'guard', 42], [3110, 'mech', 57]], 'shield'),
    sector('Buried Transit', 'Den begravda stationen', 'cave', [[620], [1080, 446], [1550, 420], [1980, 385], [2060, 'gap'], [2570, 357], [3350]],
      [[740, 'tunnel'], [2190, 'vault']], [[470, 'burrow'], [950, 'vine'], [1310, 'shield', 71], [1785, 'turret'], [2400, 'guard', 42], [2920, 'crawler', 70]], 'blaster'),
    sector('Secondary Gate', 'Reservporten', 'relay', [[620], [842, 'gap'], [1400, 378], [1840, 333], [2290, 378], [2750, 405], [3390]],
      [[620, 'lift'], [1530, 'key'], [2660, 'vent']], [[455, 'turret'], [1120, 'shield', 48], [1740, 'hover', 49], [2090, 'guard', 48], [2540, 'burrow'], [3000, 'mech', 75]], 'shield'),
    sector('Launch Valley', 'Uppskjutningsdalen', 'launch', [[590], [1030, 360], [1500, 318], [1960, 352], [2050, 'gap'], [2610, 393], [3375]],
      [[740, 'lookout'], [2220, 'switch']], [[420, 'guard', 44], [930, 'hover', 41], [1220, 'turret'], [1770, 'shield', 51], [2460, 'crawler', 46], [2920, 'mech', 71]], 'blaster'),
  ],
};

const seconds: Record<string, number> = {
  crash: 310, cavern: 335, outpost: 320, scrap: 295, sky: 320, frozen: 300,
  foundry: 280, neon: 300, storm: 275, fortress: 295, escape: 320,
};

function object(kind: Entity['kind'], id: string, x: number, floor: number, extra: Partial<Entity> = {}): Entity {
  return { kind, id, x, y: floor - 25, w: 24, h: 25, ...extra };
}

function addArea(level: Level, offset: number, area: AreaDesign, areaIndex: number): Area {
  const local = (x: number) => offset + x;
  const id = (kind: string, x: number) => `area-${areaIndex}-${kind}-${x}`;
  const route: RouteAction[] = [];
  const floorAt = (x: number) => {
    const strip = area.terrain.find(([end]) => x < end);
    if (!strip || strip[1] === 'gap') throw new Error(`No floor in ${area.title[0]} at ${x}`);
    return typeof strip[1] === 'number' ? strip[1] : 400;
  };
  let start = 0;
  let previousFloor = 400;
  let gap = 0;
  const gem = (x: number, floor: number) => object('gem', id('gem', x), local(x), floor - 4);
  for (const [end, height = 400, kind] of area.terrain) {
    if (height === 'gap') {
      gap = end - start;
    } else {
      level.surfaces.push({ x: local(start), y: height, w: end - start, h: 96, kind });
      if (gap || height < previousFloor) {
        const feature = area.features.find(([x, kind]) => x === start - gap && (kind === 'lift' || kind === 'flight'));
        const takeoff = start - gap - (gap ? 16 : 27);
        if (!feature && start > 0) route.push({ x: local(takeoff), end: local(start + 42), kind: 'jump', y: height });
      }
      const first = start + (start ? 85 : 130);
      for (const x of [first, first + 34, first + 76]) {
        if (x + 25 < end) level.entities.push(gem(x, height));
      }
      previousFloor = height;
      gap = 0;
    }
    start = end;
  }

  level.entities.push(
    object('checkpoint', id('flag', 48), local(48), floorAt(48)),
    object('repair', id('repair', 88), local(88), floorAt(88)),
  );
  if (area.kit) level.entities.push(object('capsule', id('kit', 172), local(172), floorAt(172), { power: area.kit }));
  const ledge = (x: number, y: number, w: number, travel?: { x: number; y: number }) =>
    level.surfaces.push({ x: local(x), y, w, h: 10, kind: 'ledge', ...(travel && { travel, period: 4.2 }) });
  const placeFoe = (x: number, kind: Species, range?: number) => encounter(id(kind, x), kind, local(x),
    floorAt(x) - (kind === 'hover' || kind === 'kite' ? 46 : 0), range);
  const foes = area.guests.map(([x, kind, range]) => placeFoe(x, kind, range));
  for (const [district, x, ...wingmates] of formations[level.id] ?? []) {
    if (district !== areaIndex) continue;
    const squad = id('squad', x);
    const lead = foes.find(foe => foe.x === local(x));
    if (!lead) throw new Error(`Missing encounter lead ${squad} in ${level.id}`);
    lead.squad = squad;
    for (const wingmate of wingmates) {
      if (!wingmate) continue;
      const [shift, species, range] = wingmate;
      foes.push({ ...placeFoe(x + shift, species, range), squad });
    }
  }
  const clearCheckpoint = (center: number) => foes.every(foe =>
    local(center) < foe.x - (foe.range ?? 0) - 25 || local(center) > foe.x + foe.w + (foe.range ?? 0) + 25);

  for (const [x, feature] of area.features) {
    if (feature === 'flight' || feature === 'lift') {
      const land = area.terrain[area.terrain.findIndex(([end]) => end === x) + 1][0];
      const y = floorAt(land);
      const left = floorAt(x - 1);
      const flag = [155, 205, 255, 305, 355].map(distance => x - distance)
        .find(point => point > 112 && clearCheckpoint(point + 12));
      if (flag !== undefined) level.entities.push(object('checkpoint', id('crossing-flag', x), local(flag), floorAt(flag + 12)));
      if (feature === 'flight') {
        // The pad stays available after an interrupted crossing, and the checkpoint sits out of patrol reach.
        level.entities.push(object('capsule', id('wings', x), local(x - 105), left, { power: 'flight' }));
        level.entities.push(object('capsule', id('landing-shield', x), local(land + 44), y, { power: 'shield' }));
        ledge(x + 85, left - 22, 76);
        route.push({ x: local(x - 91), end: local(land + 52), y, kind: 'flight' });
      } else {
        ledge(x - 28, left - 13, 90, { x: land - x - 37, y: y - left + 6 });
        route.push({ x: local(x - 25), end: local(land + 53), y, kind: 'lift' });
      }
      continue;
    }

    const floor = floorAt(x);
    if (feature === 'vent') {
      level.entities.push(object('hazard', id('vent', x), local(x), floor, { y: floor - 12, w: 30, h: 12, range: 8 }));
      route.push({ x: local(x - 43), end: local(x + 75), kind: 'jump', y: floor });
      continue;
    }
    if (feature === 'tunnel') {
      level.surfaces.push({ x: local(x + 15), y: floor - 76, w: 125, h: 55 });
      level.entities.push(gem(x + 54, floor), gem(x + 105, floor));
      route.push({ x: local(x - 11), end: local(x + 164), y: floor, kind: 'duck' });
      continue;
    }

    if (feature === 'vault') {
      const roomY = 103;
      const link = id('vault', x);
      ledge(x + 39, roomY, 177);
      level.entities.push(
        object('secret', link, local(x), floor, { target: { x: local(x + 60), y: roomY } }),
        object('bonus', id('bonus', x), local(x + 106), roomY),
        object('return', id('return', x), local(x + 178), roomY, { target: { x: local(x + 28), y: floor } }),
        gem(x + 81, roomY), gem(x + 146, roomY),
      );
      route.push({ x: local(x + 12), end: local(x + 190), kind: 'door', link });
      continue;
    }

    const top = floor - (feature === 'alcove' ? 77 : 105);
    const topId = id(feature, x);
    ledge(x - 17, top, 153);
    level.entities.push(
      object('ladder', id('ladder', x), local(x), floor, { y: top, h: floor - top }),
      gem(x + 50, top),
      object(feature === 'alcove' ? 'bonus' : feature === 'lookout' ? 'rescue' : feature, topId, local(x + 94), top),
    );
    if (feature === 'alcove') {
      ledge(x + 138, top + 39, 104);
      level.entities.push(gem(x + 167, top + 39), gem(x + 204, top + 39));
      continue;
    }
    if (feature === 'key' || feature === 'switch') {
      const anchor = x + 191;
      const levelY = floorAt(anchor);
      level.entities.push(object('lock', id('lock', x), local(anchor), levelY, {
        link: topId, y: 44, h: levelY - 44,
      }));
    }
    route.push({ x: local(x + 12), end: local(x + 107), y: top, kind: 'tower', link: topId });
  }

  level.entities.push(...foes);
  return { x: offset, end: offset + start, title: area.title, theme: area.theme, route: route.sort((a, b) => a.x - b.x) };
}

export function expand(opening: Level): Level {
  const originalGate = opening.entities.find(item => item.kind === 'exit')!;
  const oldStart = opening.width;
  const level: Level = {
    ...opening, seconds: seconds[opening.id],
    surfaces: [...opening.surfaces],
    entities: opening.entities.filter(item => item !== originalGate).map(item =>
      item.kind === 'lock' ? { ...item, y: 44, h: item.y + item.h - 44 } : item),
    areas: [],
  };
  let next = oldStart;
  for (const [index, layout] of chapters[level.id].entries()) {
    const area = addArea(level, next, layout, index + 1);
    level.areas!.push(area);
    next = area.end;
  }
  level.width = next;
  level.entities.push({ ...originalGate, x: next - 94 });
  return level;
}

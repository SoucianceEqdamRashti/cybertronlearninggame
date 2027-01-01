import { expand, type Area } from './expansion';
import type { Species } from './encounters';

export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Power = 'blaster' | 'shield' | 'boost' | 'flight';
export type Surface = Box & { kind?: 'ledge' | 'ice' | 'belt' | 'spring'; travel?: Point; period?: number };
export type EntityKind = 'rescue' | 'bonus' | 'gem' | 'capsule' | 'enemy' | 'drone' | 'guardian' | 'creature' | 'repair' |
  'hazard' | 'ladder' | 'checkpoint' | 'key' | 'switch' | 'lock' | 'barrier' | 'secret' | 'return' | 'exit';
export type Entity = Box & { id: string; kind: EntityKind; power?: Power; link?: string; target?: Point; range?: number;
  species?: Species; squad?: string };
export type Level = {
  id: string; name: [string, string]; briefing: [string, string]; width: number; seconds: number;
  palette: readonly string[]; spawn: Point; surfaces: Surface[]; entities: Entity[]; areas?: Area[];
};

const ground = (x: number, w: number, y = 400, kind?: Surface['kind']): Surface => ({ x, y, w, h: 96, kind });
const ledge = (x: number, y: number, w: number, travel?: Point, period?: number): Surface =>
  ({ x, y, w, h: 10, kind: 'ledge', travel, period });
const entity = (kind: EntityKind, id: string, x: number, y = 400, extra: Partial<Entity> = {}): Entity =>
  ({ kind, id, x, y: y - 25, w: 24, h: 25, ...extra });
const gems = (y: number, ...xs: number[]) => xs.map(x => entity('gem', 'gem-' + x + '-' + y, x, y - 3));
const rescue = (id: string, x: number, y?: number) => entity('rescue', id, x, y);
const capsule = (power: Power, x: number, y?: number) => entity('capsule', power + '-' + x, x, y, { power });
const exit = (x: number, y?: number, link?: string) => entity('exit', 'exit', x, y, { link, w: 34 });
const ladder = (id: string, x: number, top: number, bottom = 400) =>
  entity('ladder', id, x, bottom, { y: top, h: bottom - top, w: 24 });
const block = (kind: 'lock' | 'barrier' | 'guardian', id: string, x: number, link?: string) =>
  entity(kind, id, x, 400, { y: 272, h: 128, link });
const enemy = (id: string, x: number, range: number, y = 400, flying = false) =>
  entity(flying ? 'drone' : 'enemy', id, x, y, { range });
const hazard = (id: string, x: number, w: number, range = 0, y = 400) =>
  entity('hazard', id, x, y, { y: y - 13, w, h: 13, range });
const point = (x: number, y: number): Point => ({ x, y });
const room = (id: string, x: number, y: number, roomX: number) => ({
  platform: ledge(roomX - 28, 110, 178),
  entities: [
    entity('secret', id, x, y, { target: point(roomX + 9, 110) }),
    entity('bonus', id + '-robot', roomX + 62, 110),
    entity('return', id + '-return', roomX + 116, 110, { target: point(x + 13, y) }),
    ...gems(110, roomX + 38, roomX + 94),
  ],
});

const crystal = room('crystal-door', 575, 308, 480);
const sky = room('cloud-door', 683, 286, 570);
const neon = room('prism-door', 166, 301, 145);
const archive = room('archive-door', 1018, 320, 890);

const openings: Level[] = [
  {
    id: 'crash', name: ['Crash Landing', 'Kraschlandningen'],
    briefing: ['Follow the crystals. Find the stranded robot and open the gate!', 'Följ kristallerna. Hitta roboten och öppna porten!'],
    width: 1160, seconds: 150, spawn: point(57, 400),
    palette: ['#201750', '#623aa0', '#9d4bad', '#392b70', '#533d89', '#ffc077', '#54f1d9'],
    surfaces: [ground(0, 343), ground(405, 299), ground(786, 374), ledge(185, 345, 90), ledge(530, 343, 93), ledge(857, 335, 83)],
    entities: [...gems(400, 126, 181, 240, 475, 512), ...gems(343, 569), rescue('navigator', 575),
      ...gems(400, 854, 905), exit(1062)],
  },
  {
    id: 'cavern', name: ['Crystal Caverns', 'Kristallgrottorna'],
    briefing: ['Duck under the rock. Climb to the glowing doorway.', 'Huka under klippan. Klättra upp till den lysande dörren.'],
    width: 1280, seconds: 175, spawn: point(54, 400),
    palette: ['#112348', '#265584', '#297c9d', '#192d65', '#324b87', '#69f8f2', '#f9aefe'],
    surfaces: [ground(0, 830), ground(904, 376), { x: 186, y: 347, w: 103, h: 34 },
      ledge(481, 308, 216), ledge(727, 345, 79), crystal.platform],
    entities: [ladder('crystal-ladder', 491, 308), ...crystal.entities, ...gems(400, 115, 319, 377, 428),
      ...gems(308, 542, 641), rescue('geologist', 659, 308), rescue('mapper', 1066), exit(1192)],
  },
  {
    id: 'outpost', name: ['Robot Outpost', 'Robotutposten'],
    briefing: ['Pick up the blaster. Use S to give the patrol a surprise and ↑ at the switch.', 'Ta pulsvapnet. Tryck S för att överraska patrullen och ↑ vid brytaren.'],
    width: 1370, seconds: 155, spawn: point(57, 400),
    palette: ['#13345a', '#366989', '#e48871', '#273c64', '#475d7b', '#fca95f', '#68eaca'],
    surfaces: [ground(0, 935), ground(1015, 355), ledge(339, 342, 125), ledge(704, 331, 110)],
    entities: [...gems(400, 94, 135, 174), capsule('blaster', 240), block('barrier', 'bolts', 435),
      enemy('patrol', 559, 56), rescue('radio', 681), entity('switch', 'outpost-switch', 795),
      block('lock', 'outpost-lock', 876, 'outpost-switch'), rescue('scout', 1127), exit(1280)],
  },
  {
    id: 'scrap', name: ['Scrapyard Express', 'Skrotexpressen'],
    briefing: ['Ride the yellow lift across the gap. Arrow markings show conveyor direction.', 'Åk den gula liften över stupet. Pilarna visar rullbandets riktning.'],
    width: 1550, seconds: 105, spawn: point(48, 400),
    palette: ['#342344', '#855266', '#e6985d', '#47344b', '#68515c', '#ffc258', '#77ffd5'],
    surfaces: [ground(0, 160), ground(160, 150, 400, 'belt'), ground(310, 53), ledge(345, 386, 91, point(226, 0), 4.4),
      ground(605, 236), ground(920, 212, 400, 'belt'), ground(1132, 75, 400, 'spring'),
      ground(1207, 343), ledge(1220, 290, 135)],
    entities: [...gems(400, 96, 178, 246, 309), rescue('driver', 701), entity('checkpoint', 'yard-flag', 781),
      ...gems(400, 987, 1040), ...gems(290, 1260), rescue('sorter', 1350), exit(1450)],
  },
  {
    id: 'sky', name: ['Sky Islands', 'Himmelsöarna'],
    briefing: ['The wing capsule starts flight. Use the arrows to steer and land on an island before the fuel runs out.', 'Vingkapseln startar flyget. Styr med pilarna och landa på en ö innan bränslet tar slut.'],
    width: 1670, seconds: 110, spawn: point(61, 400),
    palette: ['#1b4179', '#547dc5', '#93cedb', '#334b88', '#597caf', '#ffe8bd', '#ff97d2'],
    surfaces: [ground(0, 290), ground(510, 255, 286), ground(875, 238, 363), ground(1240, 430, 400),
      ledge(356, 361, 75), ledge(1123, 372, 94), sky.platform],
    entities: [...gems(400, 108, 147, 184), capsule('flight', 229), rescue('pilot', 570, 286),
      ...sky.entities, entity('checkpoint', 'sky-flag', 706, 286), capsule('flight', 910, 363),
      ...gems(363, 975, 1044), rescue('weather', 1345), exit(1550)],
  },
  {
    id: 'frozen', name: ['Frozen Research Base', 'Den frusna forskningsbasen'],
    briefing: ['Find the keycard above the ice. The shield helps you through the frost vents.', 'Hitta nyckelkortet ovanför isen. Skölden hjälper dig förbi frostventilerna.'],
    width: 1610, seconds: 100, spawn: point(48, 400),
    palette: ['#19345d', '#416c9d', '#89c3d5', '#2c5386', '#5482b0', '#b9fff8', '#ffaad7'],
    surfaces: [ground(0, 171), ground(171, 374, 400, 'ice'), ground(545, 1065),
      ledge(357, 302, 169), ledge(1092, 302, 167)],
    entities: [...gems(400, 111, 208, 267, 327), ladder('ice-ladder', 376, 302),
      entity('key', 'frost-key', 459, 302), block('lock', 'cold-lock', 572, 'frost-key'), capsule('shield', 670),
      hazard('frost-vent', 771, 74, 22), entity('checkpoint', 'frost-flag', 895), rescue('chemist', 934),
      ladder('lab-ladder', 1107, 302), entity('switch', 'lab-switch', 1191, 302),
      block('lock', 'lab-lock', 1285, 'lab-switch'), rescue('biologist', 1432), exit(1525)],
  },
  {
    id: 'foundry', name: ['Volcanic Foundry', 'Vulkangjuteriet'],
    briefing: ['Use the jump capsule to reach the catwalk. Watch the moving heat vents.', 'Använd hoppkapseln för att nå gångbron. Se upp för de rörliga värmeventilerna.'],
    width: 1660, seconds: 68, spawn: point(50, 400),
    palette: ['#361a37', '#8e3845', '#e78250', '#422644', '#773b59', '#ffcb52', '#7ef9da'],
    surfaces: [ground(0, 407), ground(489, 308), ground(898, 293), ground(1275, 385),
      ledge(256, 265, 132), ledge(627, 323, 99), ledge(1030, 301, 135)],
    entities: [...gems(400, 97, 138, 179), capsule('boost', 231), rescue('welder', 318, 265),
      hazard('heat-left', 569, 35, 29), entity('checkpoint', 'forge-flag', 730),
      ladder('forge-ladder', 1048, 301), rescue('mechanic', 1115, 301),
      hazard('heat-right', 1354, 38, 27), rescue('engineer', 1482), exit(1575)],
  },
  {
    id: 'neon', name: ['Neon Labyrinth', 'Neonlabyrinten'],
    briefing: ['Take the lower tunnel or climb to the prism chamber. Find both switches to link the route.', 'Ta den nedre tunneln eller klättra till prismakammaren. Hitta båda brytarna för att öppna vägen.'],
    width: 1750, seconds: 78, spawn: point(54, 400),
    palette: ['#1d194f', '#552987', '#a647a7', '#2b225f', '#51338b', '#fb83ea', '#69ffe1'],
    surfaces: [ground(0, 1030), ground(1126, 624), ledge(124, 301, 516), ledge(738, 317, 190),
      { x: 355, y: 350, w: 115, h: 31 }, ledge(1240, 321, 199), neon.platform],
    entities: [ladder('prism-ladder', 139, 301), ...neon.entities, ...gems(301, 221, 280, 330, 511),
      ...gems(400, 242, 491), rescue('cartographer', 566, 301), ladder('junction-ladder', 592, 301),
      entity('switch', 'neon-switch', 687), block('lock', 'neon-lock', 995, 'neon-switch'),
      entity('checkpoint', 'neon-flag', 1160), ladder('relay-ladder', 1256, 321), rescue('coder', 1352, 321),
      entity('switch', 'relay-switch', 1404, 321), exit(1650, 400, 'relay-switch')],
  },
  {
    id: 'storm', name: ['Storm Citadel', 'Stormcitadellet'],
    briefing: ['Fly to the weather tower, then use pulses to quiet the drones. Time the moving bridge.', 'Flyg till vädertornet och tysta drönarna med pulser. Vänta in den rörliga bron.'],
    width: 1860, seconds: 65, spawn: point(53, 400),
    palette: ['#20284e', '#455579', '#6570a1', '#332e60', '#665785', '#d2bfff', '#a3fdd4'],
    surfaces: [ground(0, 252), ledge(337, 367, 88), ground(503, 302, 308), ground(888, 164, 366), ledge(1021, 356, 92, point(185, 0), 4),
      ground(1264, 596), ledge(1438, 318, 149)],
    entities: [...gems(400, 101, 144, 178), capsule('flight', 197), rescue('observer', 591, 308),
      capsule('blaster', 742, 308), enemy('storm-drone', 948, 40, 363, true),
      entity('checkpoint', 'storm-flag', 980, 366), enemy('tower-sentry', 1396, 54),
      rescue('forecaster', 1530), hazard('lightning', 1624, 38, 18), exit(1766)],
  },
  {
    id: 'fortress', name: ['The Robot Fortress', 'Robotfästningen'],
    briefing: ['Recover the keycard. The guardian will open the way once the team is safe.', 'Hämta nyckelkortet. Väktaren öppnar vägen när laget är i säkerhet.'],
    width: 1920, seconds: 82, spawn: point(51, 400),
    palette: ['#332652', '#6a416b', '#bb6b78', '#482c56', '#77517b', '#ffd18b', '#8effc0'],
    surfaces: [ground(0, 827), ground(918, 1002), ledge(305, 307, 218), ledge(959, 320, 239),
      ledge(1360, 304, 155), archive.platform],
    entities: [...gems(400, 105, 154, 198), capsule('blaster', 238), ladder('fort-ladder', 323, 307),
      entity('key', 'fort-key', 466, 307), rescue('historian', 535), block('lock', 'fort-lock', 653, 'fort-key'),
      enemy('fort-patrol', 747, 30), entity('checkpoint', 'fort-flag', 943), ladder('archive-ladder', 975, 320),
      ...archive.entities, rescue('archivist', 1135, 320), enemy('fort-drone', 1267, 52, 382, true),
      ladder('guard-ladder', 1374, 304), rescue('medic', 1463, 304), block('guardian', 'guardian', 1578),
      exit(1815)],
  },
  {
    id: 'escape', name: ['Escape from Lost World', 'Flykten från den förlorade världen'],
    briefing: ['Bring the last robots aboard and power the gateway at the launch switch.', 'Rädda de sista robotarna och starta porten med uppskjutningsbrytaren.'],
    width: 2190, seconds: 80, spawn: point(56, 400),
    palette: ['#211a52', '#68398f', '#d0608d', '#392d70', '#654987', '#ffce8c', '#73fae3'],
    surfaces: [ground(0, 223), ground(223, 195, 400, 'belt'), ground(500, 273),
      ground(773, 133, 400, 'ice'), ledge(981, 366, 88), ground(1133, 228, 312), ground(1448, 173, 375),
      ground(1621, 569, 400), ledge(589, 309, 125), ledge(1838, 302, 199)],
    entities: [...gems(400, 106, 157, 212), capsule('blaster', 267), block('barrier', 'escape-barrier', 364),
      ladder('escape-ladder', 599, 309), rescue('captain', 671, 309), entity('checkpoint', 'launch-flag', 751),
      capsule('flight', 843), rescue('astrogator', 1201, 312), capsule('shield', 1487, 375),
      enemy('escape-drone', 1565, 19, 356, true), hazard('launch-vent', 1664, 61, 17),
      entity('checkpoint', 'gateway-flag', 1760), rescue('signal', 1807),
      ladder('gateway-ladder', 1857, 302), entity('switch', 'gateway-switch', 1953, 302),
      exit(2092, 400, 'gateway-switch')],
  },
];

export const levels = openings.map(expand);

export function requiredRescues(level: Level) {
  return level.entities.filter(item => item.kind === 'rescue');
}

import type { Language } from '../locale';
import type { CafeResult } from './shift';
import type { Ingredient, RecipeId, Station } from './recipes';

type ArtWord = Ingredient | RecipeId | Station | 'juice' | 'pass' | 'fridge' | 'pantry' | 'cube';
const words: Record<Language, Record<ArtWord, string>> = {
  'en-GB': {
    bun: 'Bun', patty: 'Patty', lettuce: 'Lettuce', tomato: 'Tomato', dough: 'Dough', sauce: 'Tomato sauce',
    cheese: 'Cheese', bread: 'Bread', cucumber: 'Cucumber', apple: 'Apple', banana: 'Banana',
    berries: 'Berries', orange: 'Orange', water: 'Water', burger: 'Robo Burger', pizza: 'Galactic Pizza',
    sandwich: 'Energon Sandwich', salad: 'Cosmic Fruit Salad', garden: 'Garden Salad', toast: 'Solar Cheese Toast',
    rice: 'Rice', nori: 'Nori', salmon: 'Salmon', avocado: 'Avocado', shrimp: 'Shrimp', tofu: 'Tofu',
    carrot: 'Carrot', peas: 'Peas', corn: 'Corn', onion: 'Onion', pepper: 'Bell pepper', mushroom: 'Mushroom',
    spinach: 'Spinach', potato: 'Potato', sweetPotato: 'Sweet potato', pumpkin: 'Pumpkin', broccoli: 'Broccoli',
    beans: 'Beans', chickpeas: 'Chickpeas', lentils: 'Lentils', pasta: 'Pasta', noodles: 'Noodles', tortilla: 'Tortilla',
    oats: 'Oats', yogurt: 'Yogurt', milk: 'Milk', egg: 'Egg', lemon: 'Lemon', lime: 'Lime', strawberry: 'Strawberry',
    blueberry: 'Blueberry', kiwi: 'Kiwi', pineapple: 'Pineapple', mango: 'Mango', grape: 'Grapes', honey: 'Honey',
    sushi: 'Sushi', shrimpWrap: 'Shrimp Wrap', tofuNoodles: 'Tofu Noodles', mushroomPasta: 'Mushroom Pasta',
    potatoBoat: 'Potato Boat', pumpkinTray: 'Roast Pumpkin Tray', lentilBowl: 'Lentil Stew', overnightOats: 'Overnight Oats',
    rainbowYogurt: 'Rainbow Yogurt', tropicalSkewer: 'Tropical Skewer', eggToast: 'Egg Toast',
    berryBowl: 'Berry Bowl', lemonRice: 'Lemon Rice',
    juice: 'Orange drink', chop: 'Chop', grill: 'Grill', assemble: 'Assemble', oven: 'Bake', mix: 'Mix drink',
    pass: 'Take tray', fridge: 'Fridge', pantry: 'Pantry', cube: 'Energon cubes',
  },
  'sv-SE': {
    bun: 'Bröd', patty: 'Biff', lettuce: 'Sallad', tomato: 'Tomat', dough: 'Deg', sauce: 'Tomatsås',
    cheese: 'Ost', bread: 'Brödskiva', cucumber: 'Gurka', apple: 'Äpple', banana: 'Banan',
    berries: 'Bär', orange: 'Apelsin', water: 'Vatten', burger: 'Roboburgare', pizza: 'Galaktisk pizza',
    sandwich: 'Energonsmörgås', salad: 'Kosmisk fruktsallad', garden: 'Trädgårdssallad', toast: 'Solrostad ostmacka',
    rice: 'Ris', nori: 'Noriblad', salmon: 'Lax', avocado: 'Avokado', shrimp: 'Räkor', tofu: 'Tofu',
    carrot: 'Morot', peas: 'Ärtor', corn: 'Majs', onion: 'Lök', pepper: 'Paprika', mushroom: 'Svamp',
    spinach: 'Spenat', potato: 'Potatis', sweetPotato: 'Sötpotatis', pumpkin: 'Pumpa', broccoli: 'Broccoli',
    beans: 'Bönor', chickpeas: 'Kikärtor', lentils: 'Linser', pasta: 'Pasta', noodles: 'Nudlar', tortilla: 'Tortillabröd',
    oats: 'Havregryn', yogurt: 'Yoghurt', milk: 'Mjölk', egg: 'Ägg', lemon: 'Citron', lime: 'Lime', strawberry: 'Jordgubbe',
    blueberry: 'Blåbär', kiwi: 'Kiwi', pineapple: 'Ananas', mango: 'Mango', grape: 'Vindruvor', honey: 'Honung',
    sushi: 'Sushi', shrimpWrap: 'Räkwrap', tofuNoodles: 'Tofunudlar', mushroomPasta: 'Svamppasta',
    potatoBoat: 'Potatisbåt', pumpkinTray: 'Ugnsrostad pumpa', lentilBowl: 'Linsgryta', overnightOats: 'Kall havregröt',
    rainbowYogurt: 'Regnbågsyoghurt', tropicalSkewer: 'Tropiskt fruktspett', eggToast: 'Äggmacka',
    berryBowl: 'Bärskål', lemonRice: 'Citronris',
    juice: 'Apelsindryck', chop: 'Hacka', grill: 'Grilla', assemble: 'Lägg på tallrik', oven: 'Grädda', mix: 'Blanda dryck',
    pass: 'Ta brickan', fridge: 'Kylskåp', pantry: 'Skafferi', cube: 'Energonkuber',
  },
};

type Feedback = Exclude<CafeResult, 'blocked' | 'tray' | 'served' | 'picked' | 'working'>;
type Copy = {
  title: string; menu: string; pause: string; resume: string; restart: string; sound: string; help: string;
  skip: string; tutorial: string; meals: string; orders: string; stations: string; chef: string; waiter: string;
  serve: string; cancelTray: string; ready: string; cooking: string; waiting: string; seat: string; energy: string;
  bonus: string; patient: string; done: string; again: string; thisShift: string; orderFor: string;
  ticket: string; choose: string; pick: string; prep: string; carry: string; deliver: string; more: string;
  great: string; paused: string; helpSteps: readonly string[]; progress: string; decor: readonly string[];
  newUnlock: string; nextUnlock: string; pickAny: string; wait: string; tutorialDone: string;
  feedback: Record<Feedback, string>;
};

const ui: Record<Language, Copy> = {
  'en-GB': {
    title: 'Robo Café', menu: 'Games', pause: 'Pause', resume: 'Resume', restart: 'Restart', sound: 'Sound',
    help: 'How to play', skip: 'Skip tutorial', tutorial: 'First order', meals: 'Meals served', orders: 'Orders',
    stations: 'Kitchen', chef: 'Chef', waiter: 'Waiter', serve: 'Serve', cancelTray: 'Put tray back',
    ready: 'Ready!', cooking: 'In progress', waiting: 'Waiting for food', seat: 'Seat', energy: 'Robot energy',
    bonus: 'Bonus cube', patient: 'Happy to wait', done: 'Great shift!', again: 'Play again',
    thisShift: 'Cubes earned this shift', orderFor: 'Order for', ticket: 'Order ticket', choose: 'Choose an order.',
    pick: 'Pick', prep: 'Use', carry: 'Take your tray.', deliver: 'Serve seat', more: 'More orders →',
    great: 'Yum! Robot recharged!', paused: 'The kitchen is paused.',
    helpSteps: ['Tap an order. Match its pictures and count each ingredient.', 'Use the kitchen stations shown on the ticket.', 'Take the tray and tap Serve at the matching seat.'],
    progress: 'Collection', decor: ['Moon lamp', 'Neon star'],
    newUnlock: 'New unlock', nextUnlock: 'Next unlock at', pickAny: 'Match the ingredients on your ticket.',
    wait: 'Watch the station bars fill.', tutorialDone: 'You served your first order!',
    feedback: {
      wrongIngredient: 'Try a picture from this ticket.', enough: 'You already have enough of that ingredient.',
      wrongStation: 'Look at the next step on the ticket.', busy: 'This station is busy. Try another task.',
      notReady: 'Finish the steps on the ticket first.', wrongCustomer: 'Look for the seat marked on your tray.',
    },
  },
  'sv-SE': {
    title: 'Robotkaféet', menu: 'Spel', pause: 'Pausa', resume: 'Fortsätt', restart: 'Börja om', sound: 'Ljud',
    help: 'Så spelar du', skip: 'Hoppa över guiden', tutorial: 'Första beställningen', meals: 'Serverade rätter',
    orders: 'Beställningar', stations: 'Kök', chef: 'Kock', waiter: 'Servitör', serve: 'Servera',
    cancelTray: 'Ställ tillbaka brickan', ready: 'Klart!', cooking: 'På gång', waiting: 'Väntar på mat',
    seat: 'Plats', energy: 'Robotens energi', bonus: 'Bonuskub', patient: 'Väntar gärna', done: 'Bra jobbat!',
    again: 'Spela igen', thisShift: 'Kuber under det här passet', orderFor: 'Beställning till', ticket: 'Beställningskort',
    choose: 'Välj en beställning.', pick: 'Välj', prep: 'Använd', carry: 'Ta din bricka.', deliver: 'Servera plats', more: 'Fler beställningar →',
    great: 'Mums! Roboten är laddad!', paused: 'Köket är pausat.',
    helpSteps: ['Tryck på en beställning. Matcha bilderna och räkna ingredienserna.', 'Använd stationerna som visas på kortet.', 'Ta brickan och tryck på Servera vid rätt plats.'],
    progress: 'Samling', decor: ['Månlampa', 'Neonstjärna'],
    newUnlock: 'Nytt i samlingen', nextUnlock: 'Nästa vid', pickAny: 'Matcha ingredienserna på kortet.',
    wait: 'Se hur mätarna fylls.', tutorialDone: 'Du serverade din första beställning!',
    feedback: {
      wrongIngredient: 'Prova en bild från beställningskortet.', enough: 'Du har redan tillräckligt av den ingrediensen.',
      wrongStation: 'Titta på nästa steg på kortet.', busy: 'Stationen är upptagen. Prova något annat så länge.',
      notReady: 'Gör klart stegen på kortet först.', wrongCustomer: 'Leta efter platsen som är märkt på brickan.',
    },
  },
};

export function cafeCopy(language: Language) { return { ...ui[language], words: words[language] }; }

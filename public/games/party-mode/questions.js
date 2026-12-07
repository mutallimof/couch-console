// Quiz Rush's built-in questions: [question, [right answer, wrong, wrong, wrong]]. The right answer comes FIRST here; the game shuffles the
// four answers for every round. Your own questions: put them in `public/games/party-mode/my-questions.json` (see that file).
export const QUESTIONS = [
  ['How many legs does a spider have?', ['Eight', 'Six', 'Ten', 'Twelve']],
  ['Which planet is closest to the Sun?', ['Mercury', 'Venus', 'Mars', 'Earth']],
  ['What do bees make?', ['Honey', 'Milk', 'Silk', 'Sugar']],
  ['How many days are in a leap year?', ['366', '365', '364', '367']],
  ['Which animal is the tallest in the world?', ['Giraffe', 'Elephant', 'Camel', 'Ostrich']],
  ['What colour do you get by mixing blue and yellow?', ['Green', 'Purple', 'Orange', 'Brown']],
  ['What is the capital of France?', ['Paris', 'Lyon', 'Nice', 'Rome']],
  ['How many players are on a football (soccer) team on the pitch?', ['11', '9', '10', '12']],
  ['Which ocean is the biggest?', ['Pacific', 'Atlantic', 'Indian', 'Arctic']],
  ['What do caterpillars turn into?', ['Butterflies', 'Beetles', 'Spiders', 'Birds']],
  ['Which gas do plants take in from the air?', ['Carbon dioxide', 'Oxygen', 'Helium', 'Nitrogen']],
  ['How many strings does a standard guitar have?', ['Six', 'Four', 'Five', 'Eight']],
  ['What is frozen water called?', ['Ice', 'Steam', 'Fog', 'Dew']],
  ['What is the largest mammal in the world?', ['Blue whale', 'Elephant', 'Hippo', 'Great white shark']],
  ['Which continent is Egypt in?', ['Africa', 'Asia', 'Europe', 'South America']],
  ['How many sides does a hexagon have?', ['Six', 'Five', 'Seven', 'Eight']],
  ['What is the hardest natural material?', ['Diamond', 'Gold', 'Iron', 'Quartz']],
  ['Which planet is known as the Red Planet?', ['Mars', 'Jupiter', 'Venus', 'Saturn']],
  ['What is the capital of Japan?', ['Tokyo', 'Kyoto', 'Osaka', 'Seoul']],
  ['How many minutes are in two hours?', ['120', '100', '90', '150']],
  ['Which bird cannot fly and lives in Antarctica?', ['Penguin', 'Eagle', 'Parrot', 'Owl']],
  ['What do you call a baby dog?', ['Puppy', 'Kitten', 'Cub', 'Calf']],
  ['Which fruit is traditionally used to make guacamole?', ['Avocado', 'Mango', 'Pear', 'Banana']],
  ['What is 7 times 8?', ['56', '54', '48', '64']],
  ['What is the capital of Italy?', ['Rome', 'Milan', 'Venice', 'Naples']],
  ['Which planet has famous rings?', ['Saturn', 'Mars', 'Mercury', 'Earth']],
  ['How many colours are in a rainbow?', ['Seven', 'Five', 'Six', 'Eight']],
  ['What is the opposite of "north"?', ['South', 'East', 'West', 'Up']],
  ['What is the main language spoken in Brazil?', ['Portuguese', 'Spanish', 'French', 'English']],
  ['Which sport uses a racket and a shuttlecock?', ['Badminton', 'Squash', 'Golf', 'Rugby']],
  ['What is the largest country in the world by area?', ['Russia', 'Canada', 'China', 'Brazil']],
  ['How many hours are in a day?', ['24', '12', '48', '36']],
  ['Which animal is known as the "king of the jungle"?', ['Lion', 'Tiger', 'Gorilla', 'Leopard']],
  ['What is H2O more commonly called?', ['Water', 'Salt', 'Air', 'Oil']],
  ['Which month comes right after March?', ['April', 'February', 'May', 'June']],
  ['What do we call a triangle with three equal sides?', ['Equilateral', 'Scalene', 'Right-angled', 'Obtuse']],
  ['Which instrument has black and white keys?', ['Piano', 'Drum', 'Flute', 'Trumpet']],
  ['What is the capital of Spain?', ['Madrid', 'Barcelona', 'Seville', 'Lisbon']],
  ['Which is the smallest prime number?', ['2', '1', '3', '0']],
  ['What is the freezing point of water in Celsius?', ['0', '10', '-10', '32']],
  ['Which animal lays the biggest eggs?', ['Ostrich', 'Eagle', 'Crocodile', 'Turkey']],
  ['What shape is a stop sign?', ['Octagon', 'Hexagon', 'Circle', 'Square']],
  ['What is the capital of Australia?', ['Canberra', 'Sydney', 'Melbourne', 'Perth']],
  ['How many continents are there?', ['Seven', 'Five', 'Six', 'Eight']],
  ['What do you call a group of fish?', ['School', 'Herd', 'Pack', 'Flock']],
  ['Which vitamin do we get from sunlight?', ['D', 'C', 'A', 'B12']],
  ['What is the currency of the United Kingdom?', ['Pound', 'Euro', 'Dollar', 'Franc']],
  ['Which planet do we live on?', ['Earth', 'Venus', 'Neptune', 'Mars']],
  ['What is 100 divided by 4?', ['25', '20', '40', '4']],
  ['Which animal can change its colour to hide?', ['Chameleon', 'Zebra', 'Camel', 'Hedgehog']],
  ['In which sport do you score a "touchdown"?', ['American football', 'Tennis', 'Cricket', 'Hockey']],
  ['What is the capital of Germany?', ['Berlin', 'Munich', 'Hamburg', 'Vienna']],
  ['Which body part pumps blood around the body?', ['Heart', 'Lungs', 'Liver', 'Stomach']],
  ['Which is the longest river in Africa?', ['Nile', 'Congo', 'Niger', 'Zambezi']],
  ['How many zeros are in one million?', ['Six', 'Five', 'Seven', 'Four']],
  ['What do you call animals that only eat plants?', ['Herbivores', 'Carnivores', 'Omnivores', 'Insectivores']],
  ['Who wrote the play "Romeo and Juliet"?', ['William Shakespeare', 'Charles Dickens', 'Jane Austen', 'Mark Twain']],
  ['What is the biggest planet in our solar system?', ['Jupiter', 'Saturn', 'Neptune', 'Earth']],
  ['Which fruit is yellow and curved?', ['Banana', 'Lemon', 'Pear', 'Corn']],
];

// Turn the table into questions with a shuffled answer order: { q, answers: [..4], correct: index }
export function buildQuestions(rng, extra = [], count = 10) {
  const bag = [...extra.map((e) => [e.q || e.question, [e.a || e.answer, ...(e.wrong || [])]]).filter(([q, a]) => q && a.length >= 2 && a.every(Boolean)), ...QUESTIONS];
  // custom questions first (so your own are always seen), then random built-in ones
  const customCount = Math.min(extra.length, 4);
  const custom = bag.slice(0, extra.length).sort(() => rng() - 0.5).slice(0, customCount);
  const builtIn = bag.slice(extra.length).sort(() => rng() - 0.5);
  return [...custom, ...builtIn].slice(0, count).sort(() => rng() - 0.5).map(([q, a]) => {
    const order = a.map((_, i) => i).sort(() => rng() - 0.5);
    return { q, answers: order.map((i) => a[i]), correct: order.indexOf(0) };
  });
}

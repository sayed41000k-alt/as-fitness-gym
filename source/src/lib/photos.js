import cardio from '../assets/photos/cardio-area.webp';
import river from '../assets/photos/pose-river.webp';
import field from '../assets/photos/pose-front.webp';
import leaves from '../assets/photos/pose-forest.webp';
import desk from '../assets/photos/front-desk.webp';
import floor from '../assets/photos/training-floor.webp';
import stage from '../assets/photos/competition-stage.webp';

export const ROOM = { src: cardio, w: 960, h: 720, alt: 'The cardio area at AS Fitness Gym: bikes, a cross trainer and treadmills beside tall windows' };

// Only equipment that can be seen in the gym's own photo. x and y are its place in the photo, 0 to 1.
export const KIT = [
  { name: 'Exercise bikes', x: 0.2, y: 0.7 },
  { name: 'Incline bench', x: 0.44, y: 0.7 },
  { name: 'Cross trainer', x: 0.55, y: 0.66 },
  { name: 'Treadmills', x: 0.72, y: 0.64 },
  { name: 'Curved treadmill', x: 0.88, y: 0.6 },
];

// These people are deliberately not named.
export const POSES = [
  { src: field, w: 1160, h: 2048, name: 'Open field', alt: 'A man standing shirtless in an open field, facing the camera' },
  { src: river, w: 1400, h: 1867, name: 'Riverside', alt: 'A man posing on a rock in a river, holding a camera, with hills behind' },
  { src: leaves, w: 1300, h: 1754, name: 'Greenery', alt: 'A man posing among leaves, looking down' },
];
export const PEOPLE = [
  { src: floor, w: 1200, h: 1855, name: 'Training floor', alt: 'Two men posing on the training floor between benches and a barbell rack' },
  { src: desk, w: 1320, h: 1162, name: 'Front desk', alt: 'Three men at the front desk, two of them flexing in front of the yellow AS Fitness Gym wall' },
  { src: stage, w: 1200, h: 1549, name: 'Competition', alt: 'Bodybuilders holding a front double biceps pose on a competition stage' },
];
export const COACH_PHOTOS = { 'pose-front.webp': POSES[0], 'pose-river.webp': POSES[1], 'pose-forest.webp': POSES[2] };

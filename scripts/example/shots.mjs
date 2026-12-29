// From where the photos of the example were taken, on which visit and in which
// light. In metres of the building; degrees clockwise from the y of the plan.
// Three of them are of the same corner. ./photos draws them; ./make-pack says
// where they are to the program.

const pose = (eye, look, tilt, field = 66) => ({ eye, look, tilt, roll: 0, field, shape: 4 / 3 })
export const DAY_1 = -12, DAY_2 = -2
export const SHOTS = [
  { name: 'IMG_0412.jpg', visit: 1, hour: '09:42', floor: 1, light: 'morning', pose: pose([-6.4, -8.2, 1.65], 42, 14, 68) },
  { name: 'IMG_0415.jpg', visit: 1, hour: '09:51', floor: 1, light: 'morning', pose: pose([5.6, 0.9, 1.6], 38, 2, 72) },
  { name: 'IMG_0419.jpg', visit: 1, hour: '10:08', floor: 2, light: 'morning', pose: pose([14.2, 6.3, 5.5], 292, -2, 72) },
  { name: 'IMG_0488.jpg', visit: 2, hour: '11:16', floor: 1, light: 'grey', pose: pose([-6.7, -7.9, 1.65], 42.5, 14, 68) },
  { name: 'IMG_0489.jpg', visit: 2, hour: '11:18', floor: 1, light: 'grey', pose: pose([-6.1, -8.4, 1.6], 36, 22, 50) },
  { name: 'IMG_0492.jpg', visit: 2, hour: '11:30', floor: 1, light: 'grey', pose: pose([14, 1.1, 1.6], 318, 1, 72) },
  { name: 'IMG_0497.jpg', visit: 2, hour: '11:47', floor: 2, light: 'grey', pose: pose([13.9, 6.2, 5.5], 296, 8, 72) },
  { name: 'IMG_0501.jpg', visit: 2, hour: '12:02', floor: 1, light: 'grey', pose: pose([0.7, 0.8, 1.6], 40, 16, 74) },
]

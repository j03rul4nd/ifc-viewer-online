import { describe, expect, it } from 'vitest'
import { drivesOnLeft } from './driving-side'

const LEFT: Record<string, [number, number]> = {
  Tokyo: [35.68, 139.76], Naha: [26.21, 127.68], Sapporo: [43.06, 141.35], London: [51.5, -0.12], Dover: [51.13, 1.31],
  Dublin: [53.35, -6.26], 'St Helier': [49.18, -2.1], Valletta: [35.9, 14.51], Nicosia: [35.17, 33.36],
  'Hong Kong': [22.3, 114.17], Macau: [22.19, 113.54], Bangkok: [13.75, 100.5], Phuket: [7.88, 98.39],
  Singapore: [1.35, 103.82], Jakarta: [-6.2, 106.8], Delhi: [28.6, 77.2], Kathmandu: [27.7, 85.3], Dhaka: [23.8, 90.4],
  Karachi: [24.86, 67.0], Lahore: [31.55, 74.34], Colombo: [6.93, 79.85], Sydney: [-33.87, 151.2], Perth: [-31.95, 115.86],
  Auckland: [-36.85, 174.76], 'Cape Town': [-33.92, 18.42], Windhoek: [-22.56, 17.08], Harare: [-17.83, 31.05],
  Lusaka: [-15.39, 28.32], Maputo: [-25.97, 32.57], Nairobi: [-1.29, 36.82], Kampala: [0.35, 32.58], Kingston: [18.0, -76.79],
}
const RIGHT: Record<string, [number, number]> = {
  Barcelona: [41.38, 2.17], Paris: [48.86, 2.35], Calais: [50.95, 1.86], Cherbourg: [49.64, -1.62], Zürich: [47.37, 8.54],
  'New York': [40.71, -74.0], Seoul: [37.57, 126.98], Busan: [35.18, 129.08], Shanghai: [31.23, 121.47], Shenzhen: [22.6, 114.06],
  Taipei: [25.03, 121.57], Vladivostok: [43.12, 131.89], Hanoi: [21.03, 105.85], 'Ho Chi Minh': [10.82, 106.63],
  Vientiane: [17.97, 102.63], 'Phnom Penh': [11.56, 104.92], Yangon: [16.87, 96.2], Manila: [14.6, 120.98], Davao: [7.07, 125.61],
  Kabul: [34.55, 69.2], Tehran: [35.69, 51.39], Lhasa: [29.65, 91.1], Kigali: [-1.95, 30.06], Bujumbura: [-3.38, 29.36],
  Lubumbashi: [-11.66, 27.48], Luanda: [-8.84, 13.23], 'Addis Ababa': [9.01, 38.75], Cairo: [30.04, 31.24], Cayenne: [4.92, -52.33],
}

describe('drivesOnLeft', () => {
  it.each(Object.entries(LEFT))('%s drives on the left', (_, [lat, lon]) => { expect(drivesOnLeft(lat, lon)).toBe(true) })
  it.each(Object.entries(RIGHT))('%s drives on the right', (_, [lat, lon]) => { expect(drivesOnLeft(lat, lon)).toBe(false) })
})

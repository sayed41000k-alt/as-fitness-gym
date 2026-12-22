// Everything the gym owner may need to change is in this file.
// Empty hours, fees and phone stay off the live site, so nothing unconfirmed is shown.
export const config = {
  gym: 'AS Fitness Gym',
  address: ['Gouripur Bazar', 'Daudkandi', 'Cumilla'],

  // Not confirmed yet. A placeholder shows until `name` is filled in.
  coach: {
    name: '', // the coach's name
    photo: '', // after confirming: 'pose-front.webp', 'pose-river.webp', 'pose-forest.webp'
    intro: '', // one or two sentences about the coach, in his own words
  },

  phone: '', // shown as a call link
  hours: '', // for example the days and times you open
  fees: '', // package names and prices

  // Where registrations go. If both are empty, members only show their card at the front desk. See README.md for the steps.
  registration: {
    endpoint: '', // optional: an https address that saves the form (Google Sheet script or your own server)
    whatsapp: '01836703948', // the gym's WhatsApp number, for example 01XXXXXXXXX
  },
};

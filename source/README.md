# AS Fitness Gym website

React 19, Vite and three.js. All photos and the logo are the gym's own files.

## Run it on your computer

You need Node.js 22 or newer. In a terminal, inside this folder:

```
npm install     # first time only; downloads React, Vite, three.js and the font
npm run dev     # open the http://localhost address it prints
```

`npm run dev` shows the "Preview: edit gym details" button and marks what is still missing. The live build (`npm run build`, output in `dist`) leaves both out, and hides hours, fees and phone while they are empty. The coach placeholder stays until you fill it in.

## Add the gym's details

Edit `src/config.js`: coach's name, photo and introduction, hours, fees, phone, and where registrations go.

## Registration and membership card

The visitor fills in the form, and the card (name, ID number, membership length, date) is drawn in their own browser for them to download. The ID is the date plus five random digits. Payment is always shown as "To be paid at the front desk", because the site does not take payments.

The site has no database. The gym gets the details when the member presses send in WhatsApp (`registration.whatsapp`) or shows the card. To save every registration automatically, set up one of these as well.

**Google Sheet**
1. Create a Google Sheet. Open Extensions, then Apps Script.
2. Paste in `backend/google-apps-script.gs` and save.
3. Choose Deploy, New deployment, Web app. Execute as: Me. Who has access: Anyone.
4. Copy the web app address (it ends in `/exec`) into `registration.endpoint`.
5. Send a test registration and check that the row appears.

**WhatsApp**
Put the gym's number in `registration.whatsapp`. The visitor's own WhatsApp opens with the details filled in, and they press send. The site cannot tell whether they did, and it says so.

**Your own server**
Put its https address in `registration.endpoint`. It receives a POST with JSON text and must answer `{"ok": true}` only after saving, with CORS allowed for your site.

The site says "The gym has your registration" only after the server answers `{"ok": true}`. The Google script has not been tested against a live Google account. Anyone can post to a public form address, so add rate limiting or a CAPTCHA if you get spam, and limit who can open the Sheet because it holds personal details.

## Photos

They are in `src/assets/photos`. To change one, save the new picture under the same name.

| File | Used in |
| --- | --- |
| `cardio-area.webp` | First screen background, Inside the gym |
| `pose-front.webp`, `pose-river.webp`, `pose-forest.webp` | Posing outdoors (nobody is named) |
| `front-desk.webp`, `training-floor.webp`, `competition-stage.webp` | From the front desk to the stage |
| `logo-original.png` | Menu |

If a new picture has a different shape, update its width and height in `src/lib/photos.js`.

The coach is not confirmed, so "Meet the coach" shows a placeholder. Once confirmed, set `coach.name` and `coach.photo` in `src/config.js`. A photo never shows there without a name.

`front-desk.webp` is cropped so the price card on the desk does not show.

## The 3D room

The first screen's photo strength is `COVER_ALPHA` in `src/lib/scene.js`.

`src/lib/scene.js` draws the room with three.js: stone, light, leaf shadows, the crest (traced from the logo into `src/lib/crest.json`) and the photos as slabs. Each page section matches one entry in `VIEWS`. Browsers without WebGL get the same page with ordinary pictures, and visitors who ask for reduced motion get a still scene.

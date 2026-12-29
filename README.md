# Infinite Exped website

MongoDB, Express, React and Node, with Three.js for the 3D scenes.

## Run it
```
npm run setup   # once
npm run dev     # website on http://localhost:5173, API on http://localhost:5050
npm test        # API tests
```
On a phone, use the "Network" address that `npm run dev` prints. Both devices must be on the same Wi-Fi.

Without `MONGODB_URI`, development uses a local MongoDB stored in `server/.data` (first run downloads MongoDB, about 880 MB).

## Show it to someone
`npm run share` puts the site on a temporary public link (needs `cloudflared`). Stop `npm run dev` first.
The link changes each time and works only while this computer is on.

## Admin
Open `/admin`. The username (`ADMIN_EMAIL`, which can be a plain name) and a random password are created on first run in `server/.env`. Change the password under Account; after that the one in `server/.env` no longer works. Forgotten it? Stop the site and run `npm --prefix server run reset-admin` to go back to the one in `server/.env`.
They create the account once, so changing `.env` later does not change the password.

Admin, Activity lists every sign-in and change for a year. Signing out ends the session on the server.
Security checks live in `server/test/security.test.js` and run with `npm test`.

## Where things are
- `client/src/three/plan.js`: turns each itinerary day into scenes (bus park, bus, flight, walk, lodge and so on)
- `client/src/three/scenes.js`: every 3D scene; `world.js` draws them and moves the camera
- `client/src/three/MountainScene.jsx`: the scenes behind the home page
- `client/src/three/Route3D.jsx`: the day by day 3D view on trip pages
- `client/src/pages/Tour.jsx`: the 360 degree summit view
- `client/public/world/`: terrain, satellite colour, people, plants and textures (sources on the Credits page)
- `client/src/pages/Home.jsx`: home page text, and the height of each section
- `client/src/admin/`: admin panel
- `client/src/i18n/`: languages. `ne.json` (Nepali) and `hi.json` (Hindi) list each English phrase with its translation, so correct a translation there.
  Anything not listed, such as a trip edited in the admin panel, shows in English. `?lang=ne` or `?lang=hi` on a link opens the site in that language
- `client/src/chat/words.js`: Nepali and Hindi words SherpaBot recognises
- `client/src/chat/brain.js`: what SherpaBot understands and says (it only uses trip and contact data)
- `client/src/chat/planner.js`: the questions SherpaBot asks to plan a trip, how it picks trips, and the finished plan
- `server/src/trips/`: the 31 sample trips, with shared packing lists in `common.js`
- `npm --prefix server run seed` (with the site stopped): adds new sample trips and refreshes ones you have not edited

## Before launch
0. `render.yaml` describes the hosting on Render: one free web service for showing the site; its comments say what to change for the real launch. The database is MongoDB Atlas.
   Enquiries are emailed when `SMTP_USER`, `SMTP_PASS` (a Gmail app password), `MAIL_TO` and `MAIL_CC` are set.
1. Replace sample prices and check every itinerary, permit and inclusion.
2. Add phone, email and address under Admin, Contact details.
3. Replace stock photos, or keep the credits page (their licences require it).
4. Set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` on the host, then `npm run build && npm start`.
   Uploads are saved in `server/uploads`, so the host needs a permanent disk (or move them to cloud storage).
   `npm start` always runs in production mode, needs HTTPS for admin sign-in, and refuses weak secrets.
   Behind a proxy, set `TRUST_PROXY` to the number of proxies, so rate limits and the activity log see real visitor addresses.

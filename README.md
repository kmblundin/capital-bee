# Capital Bee

A geography bee trainer for people who already know where every country is. It drills capitals, flags and satellite views of 197 countries, plus 36 famous cities that aren't capitals.

## Play

Open `index.html` in a browser. There's nothing to install or build. You need a connection for the satellite images; without one, satellite questions turn into capital questions.

To put it online, go to **Settings > Pages** in this repo and deploy from the `main` branch, root folder. On a free GitHub plan, Pages needs the repo to be public.

## Games

| Game | How it works |
| --- | --- |
| Daily bee | Ten questions, one try, the same set for everyone that day |
| The Bee | Rounds of five that get harder and faster. Three misses and you're out |
| Training | Spaced repetition: cards come back after 1, 3, 7, 16, then 35 days |
| Buzzer clues | Five clues from hard to easy, starting with a close-up from orbit |
| Blitz | 60 seconds. Right answers add 2 seconds, misses cost 3 |
| Look-alikes | Commonly confused flags, side by side |
| Duel | Two players on one keyboard (A and L), first to 7 |
| Stubborn cards | Only what you missed last time |

The hive shows every country filling with honey as you learn it. Turn on the pronouncer to hear questions read aloud. Progress is saved in your browser, on that device only.

Typed answers ignore accents and forgive small typos, but never when the typo is another real place (Kingston and Kingstown stay different).

## Judgment calls

- **Equatorial Guinea** is Ciudad de la Paz, by decree of January 2026. Many sources still say Malabo.
- **Indonesia** is still Jakarta, pending a presidential decree on Nusantara.
- **Bolivia, South Africa, Eswatini, Sri Lanka and Palestine** accept more than one city.
- The 197 are the 193 UN members plus Vatican City, Palestine, Kosovo and Taiwan.
- **Afghanistan** uses the flag the UN flies.
- Flags are drawn at 4:3, so Indonesia/Monaco and Romania/Chad accept either answer.

To change any of these, edit `scripts/build-data.js`, then run `npm install && npm run build:data`.

## Code

- `js/core.js`: rules, answer checking, scheduling. No DOM. Tested with `npm test`
- `js/app.js`: screens and games
- `js/sat.js`: satellite viewer
- `js/data.js`: generated, don't edit by hand

## Credits

- Satellite imagery: Esri World Imagery (Esri, Maxar, Earthstar Geographics, and the GIS User Community), with Sentinel-2 cloudless by EOX as backup. Images load live from those services under their terms and aren't stored here
- Flags: [flag-icons](https://github.com/lipis/flag-icons) (MIT)
- Country data: [world-countries](https://github.com/mledoze/countries) (ODbL)
- City coordinates: [GeoNames](https://www.geonames.org/) (CC BY 4.0)
- Typeface: Familjen Grotesk (OFL)

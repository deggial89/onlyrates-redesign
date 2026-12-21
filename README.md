# OnlyRates website redesign

A static site: no build step and no dependencies to install.

## Run it

Serve this folder with any static file server, for example:

    python3 -m http.server 8000

Then open http://localhost:8000.

## What is where

- `index.html`: page shell, navigation, footer and licensing text
- `app.js`: the pages, the calculators' forms and the quote request
- `calc.js`: rates and mortgage maths
- `scene.js`: the 3D house (three.js, in `vendor/`)
- `style.css`: all styling
- `img/`: logos and the still images shown while 3D loads or when it is unavailable

## Before going live

- Live pricing is not connected. The quote result uses the December 18, 2026 market average, and rates are fixed at that date in `calc.js`.
- Mortgage insurance amounts and the refinance and cash-out questions are assumptions to confirm.

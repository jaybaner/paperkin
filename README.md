# Paperkin

**Can we all take this trip?** Paperkin checks your whole family's Schengen days, passport dates and residence permits before you book.

**[Try the live demo](https://jaybaner.github.io/paperkin/app/?demo=1)** (nothing to install) · [Website](https://jaybaner.github.io/paperkin/)

![Trip check](store/screenshots/1-check.png)

## What it checks

- **Schengen days.** 90 in any 180, with already planned trips included. If a trip does not fit, it finds the first start date that does.
- **Passports.** Valid three months after you leave, and issued under ten years before you arrive.
- **Schengen visas.** Dates and the day allowance on the sticker.
- **Life at home.** Residence permit valid on return, and time away within its limit (180 days for most UAE residence visas).

## How accuracy is tested

`npm test` checks the date engine against the worked examples in the [European Commission's calculator manual](https://home-affairs.ec.europa.eu/system/files/2020-09/short_stay_schengen_calculator_user_manual_en.pdf) and a [Swiss government example](https://www.bj.admin.ch/sem/en/home/themen/einreise/info-einreise/voraussetzungen-nach-staat/mit-visum/aufenthaltsrechner.html). It also compares it with a second, separately written counter on 3,000 random travel histories.

`python3 tests/screens.py` walks every screen in a real browser. Each push also builds the iPhone app and opens it on a simulated iPhone.

## Layout

| Path | What it is |
| --- | --- |
| `docs/app/engine.js` | The date rules, with no dependencies |
| `docs/app/` | The app, shared by the web demo and iPhone |
| `src/native.js` | Reminders, storage, sharing and App Store purchases on iPhone |
| `scripts/ios-setup.mjs` | Settings applied to the generated Xcode project |
| `store/` | App Store icon, screenshots, listing text and steps to submit |

Open it in Xcode on a Mac with Node 24: `npm ci && npm run build && npm run ios && npx cap open ios`

## Limits

Paperkin is a planning aid, not legal advice. It does not cover country-by-country visa rules, transit visas or bilateral agreements.

Copyright 2026 Jay Banerjee. All rights reserved. The code is public so the date rules can be inspected.

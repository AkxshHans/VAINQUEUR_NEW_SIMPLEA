# Vainqueur: website

Static site (HTML + CSS + vanilla JS). No build step, no outside scripts or fonts. Fonts: Inter (text) and Inter Display (headings), self-hosted, matching the ElevenLabs reference.
(Framework preset: Other, output directory `.`).

## Run locally

```bash
cd vainqueur
python3 -m http.server 8080   # open http://localhost:8080
```

## Settings to edit

In `js/main.js`, at the top:

```js
const OLD_SITE_URL = '';               // paste the animated site's address here
const WHATSAPP_NUMBER = '916284265597';
```

Until `OLD_SITE_URL` is filled in, the three "See the animated site of Vainqueur" links show "Link coming soon".

## Structure

```
index.html        all sections
css/tokens.css    colours (crimson + gold from the seal), type, spacing, motion
css/main.css      layout, components, animations, responsive rules
js/main.js        loader, header, menu, work filter, FAQ, WhatsApp form, scroll animations, cursor
assets/fonts      Inter + Inter Display (self-hosted)
assets/img        work cards, founder and craft photos
assets/logo       wax seal, favicon, social image
```

## The form

The send button is a real link that always holds the finished WhatsApp message, so it opens on every browser,
phone and in-app viewer. It checks name, business, type of work and WhatsApp number first.

## Adding a project

Copy one `<li class="card-wrap">` in the Work section, change the link, image, title and type, and set
`data-cat` to `web`, `brand` or `web brand` for the filter. Logo images look best on a 1200×900 canvas of the
logo's own background colour.

## Content to review

- FAQ answers and the budget/timeline options in the form are drafts.
- Stonnie Ridge uses the scaffolding photo and Tanya Timal the portrait.
- Myoud Perfumery is not listed yet (no image; store is password-locked).

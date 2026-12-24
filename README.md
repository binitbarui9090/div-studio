# DIV

The website of DIV, a design studio named after the box every web page is made of. The CSS box model sets the colors, the layout and the motion.

Plain HTML, CSS and JavaScript, built with [Vite](https://vite.dev). [three.js](https://threejs.org) draws the chrome logo on the home page. The other effects are raw WebGL2, scroll-driven CSS animations and cross-document view transitions.

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev
```

`npm run build` writes the finished site to `dist/`.

## Where things are

| Path | What it holds |
|---|---|
| `index.html`, `work.html`, `studio.html`, `contact.html` | The main pages |
| `projects/` | One page per project. Every HTML file in here is built. |
| `partials/` | Shared head, header and footer, added with `<!-- include: name -->` |
| `src/styles/` | `base.css`, `home.css`, `pages.css` and `motion.css` |
| `src/liquid.js`, `src/lens.js` | The WebGL effects |
| `scripts/` | Export the logo as a 3D model or a flat wordmark |

To add a project, copy a file in `projects/`, add its tile to `work.html` and update the "Next" links.

If you reuse this, change the address in the contact form in `contact.html` first, or its messages will go to DIV.

## License

The code is under the [MIT License](LICENSE).

**The images are not.** Everything in `src/assets/` belongs to its respective owners and is not licensed for reuse, and neither are the DIV name and logo. Photos on the Studio page load from Unsplash and are credited there. The typefaces, Anybody and Archivo, are under the SIL Open Font License.

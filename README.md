# johnflux.com homepage

A React site (Vite) for GitHub Pages. The Snake game at the top runs the algorithm from
[snake_game](https://github.com/johnflux/snake_game), ported to JavaScript in `src/snake.js`.

    npm install
    npm run dev      # work on it locally
    npm test         # check the snake still can't lose
    npm run build    # output in dist/

The other moving parts, each with its logic kept apart from its drawing:

- `src/lean.js`: the sample level of Lean Cards. `src/Emuera.jsx` is the Emuera.ts animation.
- `src/vtol.js`: how the aircraft flies, the terrain and the landing pads. `src/vtolRender.js` draws it.
- `src/hologram.js`: what each printed dot looks like from each side.
- `src/laplace.js`: the curves and their transforms. Add a curve by adding an entry.

Links and the list of posts are in `src/content.js`. The rest of the text is in `src/App.jsx`.

## Going live

Every push to `main` runs the tests, builds the site and puts it on GitHub Pages at
https://johnflux.github.io/homepage/. In Settings > Pages, the source must be "GitHub Actions".

To move it to johnflux.com, do these in order. Nothing changes for visitors until step 2.

1. In WordPress.com, connect `blog.johnflux.com` to the blog and check that posts open there.
2. In this repository's Settings > Pages, set the custom domain to `johnflux.com`, then point
   the domain's DNS at GitHub Pages.

Don't set the custom domain before then: GitHub would forward johnflux.github.io/homepage/ to
johnflux.com, which is still the blog. Links to the blog switch to `blog.johnflux.com` by
themselves once the page is served from johnflux.com.

Old post addresses such as `johnflux.com/2015/05/02/nokia-6110/` are sent to the same path on
`blog.johnflux.com` by `public/404.html`. Search engines see those as a 404 followed by a script
redirect, so for permanent (301) redirects put Cloudflare or similar in front.

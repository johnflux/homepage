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

To move it to johnflux.com, do these in order.

1. In WordPress.com, make `johnflux.wordpress.com` the blog's main address. Check that
   https://johnflux.wordpress.com/2015/05/02/nokia-6110/ opens the post and stays at that address.
   If it still goes to johnflux.com, stop here: after the move, old post links wouldn't work.
2. In this repository's Settings > Pages, set the custom domain to `johnflux.com`.
3. Where johnflux.com's DNS is managed, replace the A, AAAA and CNAME records for `johnflux.com`
   and `www` with these. Leave everything else alone, above all MX and TXT records, which
   email uses.

   | Type  | Name  | Value                 |
   | ----- | ----- | --------------------- |
   | A     | `@`   | `185.199.108.153`     |
   | A     | `@`   | `185.199.109.153`     |
   | A     | `@`   | `185.199.110.153`     |
   | A     | `@`   | `185.199.111.153`     |
   | AAAA  | `@`   | `2606:50c0:8000::153` |
   | AAAA  | `@`   | `2606:50c0:8001::153` |
   | AAAA  | `@`   | `2606:50c0:8002::153` |
   | AAAA  | `@`   | `2606:50c0:8003::153` |
   | CNAME | `www` | `johnflux.github.io`  |

4. When GitHub offers it in Settings > Pages, turn on "Enforce HTTPS". It can take a day.

Old post addresses such as `johnflux.com/2015/05/02/nokia-6110/` are sent to the same path on
`johnflux.wordpress.com` by `public/404.html`. Search engines see those as a 404 followed by a
script redirect, so for permanent (301) redirects put Cloudflare or similar in front.

If the blog's address changes again, change it in `src/content.js` and `public/404.html`.

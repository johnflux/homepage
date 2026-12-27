# johnflux.com homepage

A React site (Vite) for GitHub Pages. The Snake game at the top runs the algorithm from
[snake_game](https://github.com/johnflux/snake_game), ported to JavaScript with a better choice of shortcuts in `src/snake.js`.

    npm install
    npm run dev      # work on it locally
    npm test         # check the snake and the rest
    npm run build    # output in dist/

The other moving parts, each with its logic kept apart from its drawing:

- `src/lean.js`: the sample level of Lean Cards. `src/Emuera.jsx` is the Emuera.ts animation.
- `src/vtol.js`: how the aircraft flies, the terrain and the landing pads. `src/vtolRender.js` draws it.
- `src/hologram.js`: what each printed dot looks like from each side.
- `src/laplace.js`: the curves and their transforms. Add a curve by adding an entry.

Links and the list of posts are in `src/content.js`. The rest of the text is in `src/App.jsx`.

## Hosting

Every push to `main` runs the tests, builds the site and puts it on GitHub Pages at
https://johnflux.com. In Settings > Pages, the source must be "GitHub Actions" and the custom
domain `johnflux.com`. https://johnflux.github.io/homepage/ forwards there.

### How the addresses are set up

- johnflux.com used to be the blog. It was detached from the WordPress.com site in December 2026,
  and the blog is now at https://johnflux.wordpress.com. Don't attach it again: WordPress.com would
  send blog visitors to johnflux.com, which is this site.
- The domain's DNS is still managed at WordPress.com. It warns that the domain isn't using the
  default records. That's expected, so don't press "Restore default A records".

   | Type  | Name  | Value                |
   | ----- | ----- | -------------------- |
   | A     | `@`   | `185.199.108.153`    |
   | A     | `@`   | `185.199.109.153`    |
   | A     | `@`   | `185.199.110.153`    |
   | A     | `@`   | `185.199.111.153`    |
   | CNAME | `www` | `johnflux.github.io` |

- "Enforce HTTPS" in Settings > Pages should be on. GitHub offers it once it has made the
  certificate, which can take a day after a DNS change.

Old post addresses such as `johnflux.com/2015/05/02/nokia-6110/` are sent to the same path on
`johnflux.wordpress.com` by `public/404.html`. Search engines see those as a 404 followed by a
script redirect, so for permanent (301) redirects put Cloudflare or similar in front.

If the blog's address changes, change it in `src/content.js` and `public/404.html`.

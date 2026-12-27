// Everything you are likely to edit lives here.

// Where the WordPress site is. While johnflux.com is still the blog, that's where
// links go. Once this page is served from johnflux.com itself, the blog has to be
// at blog.johnflux.com, so links switch by themselves. public/404.html does the same.
export const blogFor = (host) => (/^(www\.)?johnflux\.com$/.test(host) ? 'https://blog.johnflux.com' : 'https://johnflux.com');
export const BLOG = blogFor(globalThis.location?.hostname ?? '');

export const links = {
  blog: BLOG,
  about: `${BLOG}/about/`,
  github: 'https://github.com/johnflux',
  snakePost: `${BLOG}/2015/05/02/nokia-6110/`,
  snakeAlgorithm: `${BLOG}/2015/05/02/nokia-6110-part-3-algorithms/`,
  snakeCode: 'https://github.com/johnflux/snake_game',
  snakeVideo: 'https://youtu.be/tjQIO1rqTBE?t=928',
  moma: 'https://www.moma.org/collection/works/196072',
  helicopter: 'https://github.com/readme/featured/nasa-ingenuity-helicopter',
  rover: `${BLOG}/2020/01/07/robot-face/`,
  simulator: `${BLOG}/2015/05/06/flight-aerodynamics-simulator/`,
  thesis: 'https://arxiv.org/abs/0902.0551',
  laplace: `${BLOG}/2019/02/12/laplace-transform-visualized/`,
  superBowl: 'https://www.youtube.com/watch?v=C0TTKmW3PTY',
  emuera: 'https://github.com/johnflux/emuera.ts',
  lean: 'https://github.com/johnflux/Lean',
  kde: 'https://github.com/KDE/libksysguard/blob/master/processcore/processes.cpp',
};

export const posts = [
  { title: 'LLMs hiding their thinking', date: 'October 2026', path: '/2026/10/19/llms-hiding-their-thinking/' },
  { title: 'Warp physics in Bobiverse', date: 'September 2026', path: '/2026/09/24/warp-physics-in-bobiverse/' },
  { title: 'How much can AI memorize chess?', date: 'November 2023', path: '/2023/11/10/could-ai-memorize-chess/' },
  { title: 'Aperiodic monotiles', date: 'May 2023', path: '/2023/05/09/acyclic-monotiles/' },
  { title: 'I worked on mitigating the Meltdown CPU bug, 5 years before it was known about', date: 'January 2018', path: '/2018/01/11/i-worked-on-mitigating-cpu-meltdown-bug-5-years-before-it-was-known-about/' },
].map((p) => ({ ...p, url: BLOG + p.path }));

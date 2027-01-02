// Small things every page with a 3D stage puts beside it.

/**
 * What a page with a stage asks of the shared styles. In the page, so it goes when the page does.
 *
 * The spacing is what they already ask for, spelled out for phones from before 2022: they say
 * `padding-inline: var(…)`, which Safari 14 drops and older Chrome never learned, and the page
 * ran to the edges of the screen. Newer browsers see no difference.
 */
export const HERE = [
  '.announce{display:none}',
  '.masthead{transition:transform var(--dur-base) var(--ease-out-soft),visibility 0s,border-color var(--dur-base) var(--ease-out-soft)}',
  '.wrap{margin-left:auto;margin-right:auto;padding-left:var(--space-5);padding-right:var(--space-5)}',
  '.masthead__in{padding-top:var(--space-4);padding-bottom:var(--space-4)}',
  '.section{padding-top:var(--space-9);padding-bottom:var(--space-9)}',
  '@media(max-width:760px){.section{padding-top:var(--space-8);padding-bottom:var(--space-8)}}',
  '.foot{padding-top:var(--space-8);padding-bottom:var(--space-10)}',
  '@supports not (padding-block:1px){.cart{margin-right:var(--space-4)}.cart span{margin-left:var(--space-2)}.foot a{margin-right:var(--space-4)}}',
  '@supports not (color:color-mix(in srgb,red,blue)){.masthead{background:var(--surface)}}',
].join('');

/** Browsers from before `svh`: lift the name and button clear of the browser's own bar before anything is painted. */
export const LOW =
  "(function(){if(window.CSS&&CSS.supports&&CSS.supports('height','1svh'))return;var s=document.querySelector('.story'),g=document.querySelector('.stage');" +
  "if(s&&g&&window.pageYOffset<=40)s.style.setProperty('--low',Math.max(0,g.clientHeight-window.innerHeight)+'px')})()";

/** The picture comes closer from the first turn of the wheel, before any other script is here. runStage takes it over, with the same numbers. */
const lean = (from: string) =>
  "(function(){var p=document.querySelector('.stage__photo'),m=window.matchMedia;if(!p||!m||m('(prefers-reduced-motion: reduce)').matches)return;" +
  "var g=function(){var n=Math.max(0,window.pageYOffset/window.innerHeight),w=m('(min-width: 961px)').matches;" + from +
  "p.style.transform=n?'scale('+(1+(w?.26:.18)*(1-Math.exp(-n/.22))).toFixed(4)+')':''};" +
  "window.addEventListener('scroll',g);window.__lean=function(){window.removeEventListener('scroll',g)};g()})()";
export const LEAN = lean("p.style.transformOrigin=w?'0 100%':'50% 100%';");
/** The homepage's picture comes closer from where three-d.css says. */
export const LEAN_HOME = lean('');

/** The homepage's first picture is wider than the screen and can be swiped at once. It starts in the middle. HomeStage does the same where this script isn't run: coming from another page of the site. */
export const MIDDLE = "(function(){var p=document.querySelector('.stage__pan');if(p){p.scrollLeft=(p.scrollWidth-p.clientWidth)/2;p.centred=1}})()";

/** Without scripts there is no story: the first screen stands on its own. */
export const PLAIN =
  '.story{height:auto!important}.stage{position:relative!important}.stage__strip{width:100%!important}.stage__canvas,.stage__hint,.stage__words,.ringside,.buybar{display:none!important}';

const __SEO = {path: location.pathname.replace(/\.html$/, "").replace(/\/$/, ""), title: document.title};
const GUIDE_OF = {"five-card-": ["/5-card-omaha-strategy", "5-Card Omaha Strategy: The Complete PLO5 Guide"], "six-card-": ["/6-card-omaha-strategy", "6-Card Omaha Strategy: The Complete PLO6 Guide"], "exactly-two": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "read-your-hand": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "pot-limit-betting": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "plo-vs-holdem": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "equities-run-close": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "the-nuts": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"], "hand-anatomy": ["/how-to-play-pot-limit-omaha", "How to Play Pot Limit Omaha: Beginner's Guide"]};

"use strict";
/* ---------- tiny helpers ---------- */
const $ = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };
const SUITS = { s:"♠", h:"♥", d:"♦", c:"♣" };
const RANK_LABEL = { A:"Ace", K:"King", Q:"Queen", J:"Jack", T:"Ten" };
const SUIT_LABEL = { s:"spades", h:"hearts", d:"diamonds", c:"clubs" };
function cardName(c){ return `${RANK_LABEL[c[0]] || c[0]} of ${SUIT_LABEL[c[1]]}`; }
/* A card is drawn by CSS from data-rank / data-pip: corner index plus a centre
   pip, four-colour deck. The text content stays empty so screen readers get the
   aria-label rather than "A\u2660". */
function cardEl(c, extra) {
  return `<span class="pc ${c[1]} ${extra||""}" data-card="${c}" data-rank="${c[0]}" ` +
         `data-pip="${SUITS[c[1]]}" role="img" aria-label="${cardName(c)}"></span>`;
}
function split(cs) { const out=[]; for (let i=0;i<cs.length;i+=2) out.push(cs.slice(i,i+2)); return out; }
function cardRow(label, cs, extra) {
  return `<div class="cardrow">${label ? `<div class="cardlab">${label}</div>` : ""}` +
         `<div class="pcs">${split(cs).map(c=>cardEl(c,extra)).join("")}</div></div>`;
}
/* "Ks Qs Jh Th" style strings are hands: render them as cards, never as text */
/* three to six cards: Omaha, five-card Omaha and six-card Omaha */
const HAND_RE = /^(?:[AKQJT2-9][shdc]\s*){3,6}$/;
function isHand(str) { return HAND_RE.test(String(str).trim()); }
function handCards(str, extra) { return split(String(str).replace(/\s+/g, "")).map(c => cardEl(c, extra)).join(""); }
/* rows: [[label, "KsQsJhTh"], ...] */
function cardRows(rows, cls) { return `<div class="${cls||""}">${(rows||[]).map(([l, h]) => cardRow(l, h)).join("")}</div>`; }
const store = {
  get(){ try { return JSON.parse(localStorage.getItem("osCourse")||"{}"); } catch(e){ return {}; } },
  done(id){ return !!(store.get()[id]||{}).done; },
  mark(id, score){ try { const s = store.get(); s[id] = {done:true, score, ts:Date.now()}; localStorage.setItem("osCourse", JSON.stringify(s)); } catch(e){} },
};

/* ---------- lesson slugs: real URLs so search engines index each lesson */
const SLUGS = {
  "exactly-two": "m0l1",
  "read-your-hand": "m0l2",
  "pot-limit-betting": "m0l3",
  "plo-vs-holdem": "m0l4",
  "equities-run-close": "m1l1",
  "the-nuts": "m1l2",
  "position": "m1l3",
  "spr": "m1l4",
  "blockers": "m1l5",
  "hand-anatomy": "m2l1",
  "suits-and-danglers": "m2l2",
  "hand-families": "m2l3",
  "pretty-trash": "m2l4",
  "why-bet": "m3l1",
  "pot-odds": "m3l2",
  "counting-outs": "m3l3",
  "bet-sizing": "m3l4",
  "bet-or-check": "m3l5",
  "playing-sets": "m4l1",
  "playing-two-pair": "m4l2",
  "playing-overpairs": "m4l3",
  "playing-straights": "m4l4",
  "paired-and-flush-boards": "m4l5",
  "wraps": "m5l1",
  "flush-draws": "m5l2",
  "combo-draws": "m5l3",
  "semi-bluffs": "m5l4",
  "trap-draws": "m5l5",
  "draw-duels": "m5l6",
  "turn-card": "m6l1",
  "second-barrel": "m6l2",
  "scare-cards": "m6l3",
  "draws-on-the-turn": "m6l4",
  "turn-all-in": "m6l5",
  "river-two-questions": "m7l1",
  "thin-value": "m7l2",
  "catching-bluffs": "m7l3",
  "picking-bluffs": "m7l4",
  "river-sizing": "m7l5",
  "compounding-rule": "m8l1",
  "multiway-pot-odds": "m8l2",
  "nuts-or-nothing": "m8l3",
  "bluffing-multiway": "m8l4",
  "multiway-sizing": "m8l5",
  "one-flop-four-depths": "m9l1",
  "preflop-builds-spr": "m9l2",
  "short-stacks": "m9l3",
  "deep-stacks": "m9l4",
  "commitment-line": "m9l5",
  "preflop-numbers": "m10l1",
  "flop-numbers": "m10l2",
  "outs-numbers": "m10l3",
  "betting-numbers": "m10l4",
  "numbers-drill": "m10l5",
  "exploits": "m12l1",
  "table-selection": "m12l2",
  "bankroll-and-variance": "m12l3",
  "final-exam": "m12l4",
  "counting-a-range": "m11l1",
  "preflop-narrows": "m11l2",
  "the-flop-raise": "m11l3",
  "turn-narrows": "m11l4",
  "hand-reading-worked": "m11l5",
  "raise-first-in": "m13l1",
  "facing-an-open": "m13l2",
  "what-3-bets": "m13l3",
  "facing-a-3-bet": "m13l4",
  "defending-the-big-blind": "m13l5",
  "limpers-and-isolation": "m13l6",
  "should-you-limp": "m13l8",
  "preflop-drill": "m13l7",
  "aces-are-not-one-hand": "m14l1",
  "playing-aces-preflop": "m14l2",
  "aces-after-the-flop": "m14l3",
  "kings-second-best-pair": "m14l4",
  "folding-kings-to-a-4-bet": "m14l5",
  "big-pairs-multiway": "m14l6",
  "rake": "m17l1",
  "reading-the-stats": "m17l2",
  "opponent-types": "m17l3",
  "reviewing-your-hands": "m17l4",
  "tilt": "m17l5",
  "study-routine": "m17l6",
  "five-card-omaha": "m17l7",
  "single-raised-pots": "m15l1",
  "who-connected": "m15l2",
  "as-the-raiser": "m15l3",
  "as-the-caller-in-position": "m15l4",
  "out-of-position": "m15l5",
  "facing-a-bet": "m15l6",
  "inside-a-3-bet-pot": "m16l1",
  "as-the-3-bettor": "m16l2",
  "calling-a-3-bet": "m16l3",
  "4-bet-pots": "m16l4",
  "pot-type-drill": "m16l5",
  "blind-battle": "m18l1",
  "small-blind-choice": "m18l2",
  "defending-against-the-small-blind": "m18l3",
  "blind-battle-flop": "m18l4",
  "blind-battle-drill": "m18l5",
  "three-streets-one-story": "m20l1",
  "sizing-to-get-it-in": "m20l2",
  "bluffs-that-finish": "m20l3",
  "giving-up-well": "m20l4",
  "two-hands-two-plans": "m20l5",
  "equity-is-not-money": "m19l1",
  "small-and-middle-pairs": "m19l2",
  "double-paired-hands": "m19l3",
  "danglers-and-lonely-suits": "m19l4",
  "low-rundowns": "m19l5",
  "quiet-loss-drill": "m19l6",
  "five-card-what-changes": "m21l1",
  "five-card-everybody-has-more": "m21l2",
  "five-card-starting-hands": "m21l3",
  "five-card-opening-ranges": "m21l6",
  "how-these-numbers-check-out": "m21l7",
  "five-card-made-hands-and-bluffs": "m21l4",
  "five-card-what-transfers": "m21l5",
  "graduation-exam": "m23l1",
  "six-card-combinations": "m22l1",
  "six-card-what-you-are-dealt": "m22l2",
  "six-card-3-betting": "m22l4",
  "six-card-after-the-flop": "m22l5",
  "six-card-drill": "m22l6",
  "six-card-opening-ranges": "m22l3",
};
const SLUG_OF = Object.fromEntries(Object.entries(SLUGS).map(([s, id]) => [id, s]));
function lessonUrl(id) { return "/course/" + SLUG_OF[id]; }

/* ---------- course content: Module 0 ----------
   Every card example and quiz answer below is machine-verified against
   the OmahaSolve hand evaluator (scripts/course_verify_m0.py). Do not
   edit hands or answers here without re-running that script. */
const MODULES = [
  { id:"m0", n:0, title:"How PLO works", live:true,
    sub:"The rules, the traps, and why this game is not hold'em." },
  { id:"m1", n:1, title:"Core concepts", live:true,
    sub:"Close equities, the nuts, position, SPR, blockers." },
  { id:"m2", n:2, title:"Preflop hand types", live:true, sub:"What each kind of hand wants, seat by seat." },
  { id:"m3", n:3, title:"Betting and sizing", live:true, sub:"Why a bet exists and how big it should be." },
  { id:"m4", n:4, title:"Playing made hands", live:true, sub:"Sets, two pair, overpairs and straights on every board type." },
  { id:"m5", n:5, title:"Playing draws", live:true,
    sub:"Wraps, flush draws, combo draws and semi-bluff math, with exact numbers." },
  { id:"m6", n:6, title:"The turn", live:true,
    sub:"Barrelling, scare cards and the big-bet street." },
  { id:"m7", n:7, title:"The river", live:true,
    sub:"Thin value, picking bluffs, catching bluffs." },
  { id:"m8", n:8, title:"Multiway pots", live:true,
    sub:"How every number changes with each extra player." },
  { id:"m9", n:9, title:"Stack depth and SPR", live:true,
    sub:"The same hand at 20bb and 200bb." },
  { id:"m10", n:10, title:"Numbers every pro knows", live:true,
    sub:"The equities and frequencies worth memorising." },
  { id:"m11", n:11, title:"Hand reading", live:true,
    sub:"Narrowing ranges action by action." },
  { id:"m12", n:12, title:"Graduation", live:true,
    sub:"Exploits, bankroll, and the final exam." },
  { id:"m13", n:13, title:"Preflop decisions", live:true,
    sub:"What to open, what to 3-bet, and what to fold." },
  { id:"m14", n:14, title:"Aces and kings", live:true,
    sub:"The two hands that win and lose the most money." },
  { id:"m15", n:15, title:"Single-raised pots", live:true,
    sub:"Playing the flop as the raiser and as the caller." },
  { id:"m16", n:16, title:"3-bet and 4-bet pots", live:true,
    sub:"Short stacks to the flop, and what commits you." },
  { id:"m17", n:17, title:"The professional's edges", live:true,
    sub:"Rake, opponents, study, and staying in the game." },
  { id:"m18", n:18, title:"Blind versus blind", live:true,
    sub:"The widest ranges in the game, and the one time the big blind has position." },
  { id:"m19", n:19, title:"Hands that quietly lose", live:true,
    sub:"The holdings that look playable and are not." },
  { id:"m20", n:20, title:"Multi-street plans", live:true,
    sub:"Deciding the whole hand before the first bet." },
  { id:"m21", n:21, title:"Five-card Omaha", live:true,
    sub:"One extra card, and the thresholds it moves." },
  { id:"m22", n:22, title:"Six-card Omaha", live:true,
    sub:"Fifteen combinations, and the thresholds that move again." },
  { id:"m23", n:23, title:"Graduation", live:true,
    sub:"One paper, twenty-four questions, and no help until you submit it." },
];

const LESSONS = {"m0l1":{"mod":"m0","title":"The golden rule: exactly two","next":"m0l2"},"m0l2":{"mod":"m0","title":"Read your hand instantly","next":"m0l3"},"m0l3":{"mod":"m0","title":"Pot limit betting","next":"m0l4"},"m0l4":{"mod":"m0","title":"This is not hold'em","next":"m1l1"},"m1l1":{"mod":"m1","title":"Equities run close","next":"m1l2"},"m1l2":{"mod":"m1","title":"The nuts, and the price of second best","next":"m1l3"},"m1l3":{"mod":"m1","title":"Position","next":"m1l4"},"m1l4":{"mod":"m1","title":"SPR: how deep the money really is","next":"m1l5"},"m1l5":{"mod":"m1","title":"Blockers","next":"m2l1"},"m2l1":{"mod":"m2","title":"Four cards that work together","next":"m2l2"},"m2l2":{"mod":"m2","title":"Suits and the dangler tax","next":"m2l3"},"m2l3":{"mod":"m2","title":"The hand families","next":"m2l4"},"m2l4":{"mod":"m2","title":"Pretty trash, ugly gold","next":"m3l1"},"m3l1":{"mod":"m3","title":"Three reasons to bet","next":"m3l2"},"m3l2":{"mod":"m3","title":"The price of a call","next":"m3l3"},"m3l3":{"mod":"m3","title":"Outs, in Omaha numbers","next":"m3l4"},"m3l4":{"mod":"m3","title":"How big: sizing in a pot-limit game","next":"m3l5"},"m3l5":{"mod":"m3","title":"Bet or check: the four questions","next":"m4l1"},"m4l1":{"mod":"m4","title":"Sets: strong in proportion to the board","next":"m4l2"},"m4l2":{"mod":"m4","title":"Two pair: a hand that needs the pot to stay small","next":"m4l3"},"m4l3":{"mod":"m4","title":"Overpairs: one pair, however pretty","next":"m4l4"},"m4l4":{"mod":"m4","title":"Straights: the top end and the bottom end","next":"m4l5"},"m4l5":{"mod":"m4","title":"Paired and flush boards","next":"m5l1"},"m5l1":{"mod":"m5","title":"Wraps: the draw hold'em never had","next":"m5l2"},"m5l2":{"mod":"m5","title":"Flush draws: nut, non-nut and backdoor","next":"m5l3"},"m5l3":{"mod":"m5","title":"Combo draws: when the draw is the favourite","next":"m5l4"},"m5l4":{"mod":"m5","title":"Semi-bluffs: fold equity plus outs","next":"m5l5"},"m5l5":{"mod":"m5","title":"Draws that are traps","next":"m5l6"},"m5l6":{"mod":"m5","title":"Draw or made hand: eight duels","next":"m6l1"},"m6l1":{"mod":"m6","title":"What a turn card does","next":"m6l2"},"m6l2":{"mod":"m6","title":"The second barrel","next":"m6l3"},"m6l3":{"mod":"m6","title":"Scare cards","next":"m6l4"},"m6l4":{"mod":"m6","title":"Draws with one card to come","next":"m6l5"},"m6l5":{"mod":"m6","title":"All in on the turn","next":"m7l1"},"m7l1":{"mod":"m7","title":"Two questions, no equity","next":"m7l2"},"m7l2":{"mod":"m7","title":"Thin value on a paired board","next":"m7l3"},"m7l3":{"mod":"m7","title":"Catching bluffs","next":"m7l4"},"m7l4":{"mod":"m7","title":"Picking bluffs","next":"m7l5"},"m7l5":{"mod":"m7","title":"River sizing: polar or medium","next":"m8l1"},"m8l1":{"mod":"m8","title":"The compounding rule","next":"m8l2"},"m8l2":{"mod":"m8","title":"Better price, worse hand","next":"m8l3"},"m8l3":{"mod":"m8","title":"Nuts or nothing, in numbers","next":"m8l4"},"m8l4":{"mod":"m8","title":"Bluffing when everyone must fold","next":"m8l5"},"m8l5":{"mod":"m8","title":"Sizing when draws share the deck","next":"m9l1"},"m9l1":{"mod":"m9","title":"One flop, four stack depths","next":"m9l2"},"m9l2":{"mod":"m9","title":"The preflop line sets the SPR","next":"m9l3"},"m9l3":{"mod":"m9","title":"Short stacks: 20 to 40 big blinds","next":"m9l4"},"m9l4":{"mod":"m9","title":"Deep stacks: 150 big blinds and beyond","next":"m9l5"},"m9l5":{"mod":"m9","title":"The commitment line","next":"m10l1"},"m10l1":{"mod":"m10","title":"The deal: what you get, and how often","next":"m10l2"},"m10l2":{"mod":"m10","title":"The flop: sets, draws and textures","next":"m10l3"},"m10l3":{"mod":"m10","title":"Draws: the outs table and its traps","next":"m10l4"},"m10l4":{"mod":"m10","title":"Betting numbers: prices, bluffs and pot sizes","next":"m10l5"},"m10l5":{"mod":"m10","title":"The drill: guess the number, then reveal","next":"m11l1"},"m12l1":{"mod":"m12","title":"Exploits: reading a tendency into a price","next":"m12l2"},"m12l2":{"mod":"m12","title":"Table selection and the honest limits","next":"m12l3"},"m12l3":{"mod":"m12","title":"Bankroll and variance","next":"m12l4"},"m12l4":{"mod":"m12","title":"Exam: modules 0 to 12","next":"m13l1"},"m11l1":{"mod":"m11","title":"A range is a list of hands","next":"m11l2"},"m11l2":{"mod":"m11","title":"Preflop narrows the list","next":"m11l3"},"m11l3":{"mod":"m11","title":"The flop raise","next":"m11l4"},"m11l4":{"mod":"m11","title":"The turn card tells you more","next":"m11l5"},"m11l5":{"mod":"m11","title":"A hand from preflop to river","next":"m12l1"},"m13l1":{"mod":"m13","title":"Raise first in","next":"m13l2"},"m13l2":{"mod":"m13","title":"Facing an open: three doors","next":"m13l3"},"m13l3":{"mod":"m13","title":"What 3-bets, and why","next":"m13l4"},"m13l4":{"mod":"m13","title":"Facing a 3-bet","next":"m13l5"},"m13l5":{"mod":"m13","title":"Defending the big blind","next":"m13l6"},"m13l6":{"mod":"m13","title":"Limpers and isolation","next":"m13l8"},"m13l8":{"mod":"m13","title":"Should you ever limp?","next":"m13l7"},"m13l7":{"mod":"m13","title":"The preflop drill","next":"m14l1"},"m14l1":{"mod":"m14","title":"Aces are not one hand","next":"m14l2"},"m14l2":{"mod":"m14","title":"Playing aces before the flop","next":"m14l3"},"m14l3":{"mod":"m14","title":"Aces after the flop","next":"m14l4"},"m14l4":{"mod":"m14","title":"Kings: the second-best pair","next":"m14l5"},"m14l5":{"mod":"m14","title":"Can you fold kings to a 4-bet?","next":"m14l6"},"m14l6":{"mod":"m14","title":"Big pairs after the flop, and multiway","next":"m15l1"},"m17l1":{"mod":"m17","title":"Rake: the tax on every pot","next":"m17l2"},"m17l2":{"mod":"m17","title":"What the stats actually tell you","next":"m17l3"},"m17l3":{"mod":"m17","title":"Three opponents, three adjustments","next":"m17l4"},"m17l4":{"mod":"m17","title":"Reviewing your own hands","next":"m17l5"},"m17l5":{"mod":"m17","title":"Tilt, and the session you should not have played","next":"m17l6"},"m17l6":{"mod":"m17","title":"A study routine that fits a real week","next":"m17l7"},"m17l7":{"mod":"m17","title":"The Omaha family","next":"m18l1"},"m15l1":{"mod":"m15","title":"The pot you play most often","next":"m15l2"},"m15l2":{"mod":"m15","title":"Who actually connected","next":"m15l3"},"m15l3":{"mod":"m15","title":"As the raiser: the flop","next":"m15l4"},"m15l4":{"mod":"m15","title":"As the caller, in position","next":"m15l5"},"m15l5":{"mod":"m15","title":"Out of position: three tools","next":"m15l6"},"m15l6":{"mod":"m15","title":"Facing a bet: the arithmetic floor","next":"m16l1"},"m16l1":{"mod":"m16","title":"Inside a 3-bet pot","next":"m16l2"},"m16l2":{"mod":"m16","title":"As the 3-bettor","next":"m16l3"},"m16l3":{"mod":"m16","title":"Calling a 3-bet, and playing the flop","next":"m16l4"},"m16l4":{"mod":"m16","title":"4-bet pots","next":"m16l5"},"m16l5":{"mod":"m16","title":"The pot-type drill","next":"m17l1"},"m18l1":{"mod":"m18","title":"The blind battle","next":"m18l2"},"m18l2":{"mod":"m18","title":"The small blind's choice","next":"m18l3"},"m18l3":{"mod":"m18","title":"Defending the big blind against the small blind","next":"m18l4"},"m18l4":{"mod":"m18","title":"Playing the flop blind versus blind","next":"m18l5"},"m18l5":{"mod":"m18","title":"The blind battle drill","next":"m19l1"},"m20l1":{"mod":"m20","title":"Three streets, one story","next":"m20l2"},"m20l2":{"mod":"m20","title":"Sizing so the money actually gets in","next":"m20l3"},"m20l3":{"mod":"m20","title":"Bluffs that finish","next":"m20l4"},"m20l4":{"mod":"m20","title":"Giving up well","next":"m20l5"},"m20l5":{"mod":"m20","title":"Two hands, two plans","next":"m21l1"},"m19l1":{"mod":"m19","title":"Equity is not money","next":"m19l2"},"m19l2":{"mod":"m19","title":"Small and middle pairs","next":"m19l3"},"m19l3":{"mod":"m19","title":"Double-paired hands","next":"m19l4"},"m19l4":{"mod":"m19","title":"The dangler and the lonely suit","next":"m19l5"},"m19l5":{"mod":"m19","title":"Low rundowns and the bottom end","next":"m19l6"},"m19l6":{"mod":"m19","title":"The quiet-loss drill","next":"m20l1"},"m21l1":{"mod":"m21","title":"One extra card, and what it does not change","next":"m21l2"},"m21l2":{"mod":"m21","title":"Everybody has more","next":"m21l3"},"m21l3":{"mod":"m21","title":"Which hands move, and by how much","next":"m21l6"},"m21l6":{"mod":"m21","title":"Opening ranges, family by family","next":"m21l7"},"m21l7":{"mod":"m21","title":"Where these numbers come from, and how they check out","next":"m21l4"},"m21l4":{"mod":"m21","title":"Made hands, draws and the death of the bluff","next":"m21l5"},"m21l5":{"mod":"m21","title":"What transfers, and what does not","next":"m22l1"},"m23l1":{"mod":"m23","title":"The graduation examination","next":null},"m22l1":{"mod":"m22","title":"Fifteen combinations","next":"m22l2"},"m22l2":{"mod":"m22","title":"What the deal actually gives you","next":"m22l3"},"m22l3":{"mod":"m22","title":"Opening ranges, and how they were built","next":"m22l4"},"m22l4":{"mod":"m22","title":"3-betting, and why the list gets shorter","next":"m22l5"},"m22l5":{"mod":"m22","title":"After the flop, nobody can fold","next":"m22l6"},"m22l6":{"mod":"m22","title":"The six-card drill","next":"m23l1"}};
window.__OS_LV = "7df7ff9c4aec3cc1";
(function(){var d=window.__OS_LESSON;if(d)for(var k in d)if(LESSONS[k])LESSONS[k].blocks=d[k];})();

/* ---------- rendering ---------- */
function el(html){ return $(html); }
/* ---------- course structure: modules grouped into parts ---------- */
const PARTS = [
  { title:"Foundations",                from:0,  to:2  },
  { title:"Playing a hand",             from:3,  to:7  },
  { title:"Crowds, depth and numbers",  from:8,  to:10 },
  { title:"Reading players, beating the game", from:11, to:12 },
  { title:"Before the flop",            from:13, to:16 },
  { title:"The professional's game",    from:17, to:20 },
  { title:"Five-card and six-card Omaha", from:21, to:22 },
  { title:"Graduation",                 from:23, to:99 },
];

function lessonsOf(mod){ return Object.keys(LESSONS).filter(k => LESSONS[k].mod === mod); }
function progressFor(mod){
  const ls = lessonsOf(mod);
  const done = ls.filter(k => store.done(k)).length;
  return { done, total: ls.length || 1 };
}
function courseProgress(){
  const all = Object.keys(LESSONS);
  return { done: all.filter(k => store.done(k)).length, total: all.length };
}
/* the first lesson the reader has not finished, so "continue" means something */
function nextUnfinished(){
  for (const m of MODULES) {
    if (!m.live) continue;
    for (const k of lessonsOf(m.id)) if (!store.done(k)) return k;
  }
  return null;
}

function renderHome(){
  const app = document.getElementById("app");
  app.innerHTML = "";
  document.title = "Learn Pot Limit Omaha: the OmahaSolve PLO Course";

  const cp = courseProgress();
  const pct = Math.round(100 * cp.done / cp.total);
  const cont = nextUnfinished();
  const liveModules = MODULES.filter(m => m.live).length;

  app.append(el(`<div class="hero">
    <div class="herofan" aria-hidden="true" title="A double-suited broadway hand">
      ${handCards("AsKsQhJh")}
    </div>
    <div class="herotext">
    <h1>The OmahaSolve PLO course</h1>
    <p class="sub">Pot Limit Omaha from the rules to a professional's habits, in short interactive
      lessons. Nothing to sit through: every lesson is something to read, something to try, and a
      quiz that tells you whether it stuck. Every card example and every number on these pages is
      checked against our hand evaluator or a published source before it goes live.</p>
    <div class="herostats">
      <div><b>${liveModules}</b><span>Modules</span></div>
      <div><b>${cp.total}</b><span>Lessons</span></div>
      <div><b>${cp.done}</b><span>You have finished</span></div>
    </div>
    <div class="overallbar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
    <p class="note" style="margin-top:0">${pct}% of the course complete</p>
    <div class="navbtns">
      <a class="cta" href="${cont ? lessonUrl(cont) : lessonUrl(Object.keys(LESSONS)[0])}">
        ${cp.done ? "Continue: " + LESSONS[cont || Object.keys(LESSONS)[0]].title : "Start with lesson 1"} &rarr;</a>
      <a class="btnlink" href="/#tools">Free tools</a>
    </div>
    </div>
  </div>`));

  const list = el(`<div class="modlist"></div>`);
  let partIdx = -1;
  const openMod = cont ? LESSONS[cont].mod : null;

  for (const m of MODULES) {
    const pi = PARTS.findIndex(p => m.n >= p.from && m.n <= p.to);
    if (pi !== partIdx) {
      partIdx = pi;
      const t = (PARTS[pi] || {}).title || "";
      list.append(el(`<div class="parthead"><span>${t}</span><i></i></div>`));
    }
    if (!m.live) {
      list.append(el(`<div class="mod soon">
        <div class="modhead"><div class="modnum">${m.n}</div><div class="modmeta">
          <div class="mt">${m.title}<span class="badge soon">In production</span></div>
          <div class="ms">${m.sub}</div></div></div></div>`));
      continue;
    }
    const p0 = progressFor(m.id);
    const complete = p0.done === p0.total;
    const isOpen = m.id === openMod;
    const card = el(`<div class="mod${complete ? " done" : ""}${isOpen ? " open" : ""}">
      <div class="modhead" role="button" tabindex="0" aria-expanded="${isOpen}">
        <div class="modnum">${complete ? "&#10003;" : m.n}</div>
        <div class="modmeta">
          <div class="mt">${m.title}</div>
          <div class="ms">${m.sub}</div>
        </div>
        <div class="modside">
          <span class="modprog">${p0.done}/${p0.total}</span>
          <span class="chev">&#9654;</span>
        </div>
      </div>
      <div class="progressbar"><i style="width:${100*p0.done/p0.total}%"></i></div>
      <div class="lessons"></div>
    </div>`);
    const rows = card.querySelector(".lessons");
    lessonsOf(m.id).forEach((k, i) => {
      const done = store.done(k);
      const r = el(`<div class="lesson-row">
        <span class="${done ? "tick" : "untick"}" aria-hidden="true">${done ? "&#10003;" : ""}</span>
        <span class="lt"><a href="${lessonUrl(k)}">${i+1}. ${LESSONS[k].title}</a></span></div>`);
      /* click anywhere on the row, but go through the anchor so instant
         navigation handles it rather than reloading the document */
      r.onclick = (ev) => {
        if (ev.target.tagName === "A") return;
        const a = r.querySelector("a");
        if (a) a.click();
      };
      rows.append(r);
    });
    const head = card.querySelector(".modhead");
    const toggle = () => {
      card.classList.toggle("open");
      head.setAttribute("aria-expanded", card.classList.contains("open"));
    };
    head.onclick = toggle;
    head.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } };
    list.append(card);
  }
  app.append(list);

  app.append(el(`<footer>
    <p class="note"><a href="/">Play graded hands in the trainer</a> &middot;
      <a href="/course">PLO training guide</a> &middot;
      <a href="/support">Support</a></p>
    <p class="note">Progress is stored in this browser only. Clearing site data clears it.</p>
  </footer>`));
}

/* == modlinks start == */
/* ============================================================================
   Cross-module links.

   The copy names another module 378 times ("Module 15 counted who connected",
   "Module 9 gave the commit price") and only four of those were links. A
   reader who wants the thing being referred to had to go back to the course
   index and find it by hand, and a crawler saw 124 pages with almost no
   internal linking between them.

   This turns every "Module N" into a link to that module's first lesson, at
   render time, so the 378 references in the source stay plain text and there
   is nothing to keep in sync.

   Two things it must not do: link a module to itself, and put a link inside
   another link or inside a tag's attributes. Both are handled by splitting on
   tags and tracking anchor depth rather than by regex alone.
   ========================================================================= */
const MOD_FIRST = {};   /* module number -> first lesson id, built on boot */

function buildModIndex(){
  for (const m of MODULES) {
    const ls = lessonsOf(m.id);
    if (ls.length) MOD_FIRST[m.n] = ls[0];
  }
}

/* current module number, so a lesson does not link to the module it is in */
let LINK_SELF = -1;

function modLinks(html){
  if (!html || html.indexOf("Module") < 0) return html;
  let depth = 0;
  /* split into tags and text; only text is rewritten */
  return String(html).replace(/(<\/?[^>]+>)|([^<]+)/g, (m, tag, text) => {
    if (tag) {
      if (/^<a\b/i.test(tag)) depth++;
      else if (/^<\/a>/i.test(tag)) depth = Math.max(0, depth - 1);
      return tag;
    }
    if (depth > 0) return text;
    return text.replace(/\bModule (\d+)\b/g, (whole, n) => {
      const id = MOD_FIRST[+n];
      if (!id || +n === LINK_SELF) return whole;
      return `<a class="xref" href="${lessonUrl(id)}">${whole}</a>`;
    });
  });
}

/* == modlinks end == */

/* ============================ glossary =================================
   The course uses its own vocabulary from Module 0 onward and defines each
   term once, in the lesson that introduces it. A reader who lands on
   Module 14 from a search result has none of that. The FIRST use of a term
   in a lesson becomes a button; every later use is left alone, so a
   paragraph does not turn into a field of links.

   Every definition below is the course's own, taken from the lesson that
   introduces the term. Nothing here is a new claim.
   ==================================================================== */
const GLOSSARY = {
  "the nuts": "The best hand the board allows. In Omaha the money is settled by the ranking within made hands, so this is the word the whole course turns on.",
  "nut flush": "The best possible flush: the ace of the suit, with a second card of it in your hand.",
  "nut flush draw": "A draw to the best possible flush. You hold the ace of a suit and one more of it, and two of that suit are on the board.",
  "nut straight": "The best straight the board allows. Any other straight on the same board is second best, and second best is where the money goes.",
  "wrap": "A straight draw that wraps around two connected board cards, using three or four of your own. It can have 13, 17 or 20 outs, where hold'em's biggest is eight.",
  "dangler": "The fourth card that does not work with the other three: no connection by rank, no shared suit, no pair. It costs about five points of equity and more than that in playability.",
  "rundown": "Four connected ranks, like J-T-9-8. It makes straights and wraps constantly, which is why it plays so far above its equity number.",
  "double-suited": "Two cards of one suit and two of another, so the hand has two ways to make a flush. Worth about three points of equity over a single suit.",
  "single-suited": "Two cards sharing a suit, and two that do not.",
  "rainbow": "Four different suits, so the hand cannot make a flush without help from the board. Of a board: three different suits, so no flush is possible yet.",
  "SPR": "Stack-to-pot ratio: the money behind divided by the pot. It decides how many bets are left, and therefore how many real decisions the hand contains.",
  "equity": "Your share of the pot if every remaining card were dealt and nobody folded or bet. A fact about cards, not a forecast about money.",
  "pot odds": "The share of the time you need to win for a call to break even: your call divided by the pot after it. A pot-sized bet always asks for 33%.",
  "implied odds": "The extra money you expect to win on later streets when your draw arrives.",
  "reverse implied odds": "The shape of trouble a second-best hand is in: it pays off the big bets when it is behind, and wins almost nothing when it is ahead.",
  "blocker": "A card in your hand that an opponent therefore cannot hold. It changes the count of hands that beat you without changing your own hand.",
  "overpair": "A pair in your hand higher than every card on the board. It is still one pair.",
  "set": "A pocket pair in your hand that matches a board card, so three of a kind using both of your cards.",
  "trips": "Three of a kind made with a pair on the board and one card from your hand. Weaker than a set, because everybody shares the board's pair.",
  "two pair": "Two of your cards pairing two board cards. The most overrated hand in Omaha: somebody flops a set constantly and two pair has four cards that improve it.",
  "monotone": "A board with three cards of the same suit, so a flush is already possible.",
  "two-tone": "A board with exactly two cards of one suit, so a flush draw is available to anyone holding two more of it.",
  "semi-bluff": "A bet with a hand that is behind now but has real equity. It wins when they fold, and it still wins sometimes when they do not.",
  "range": "The whole set of hands a player can hold given the way they have played. Omaha decisions are made against ranges, not against a guess at one hand.",
  "3-bet": "The third bet before the flop: a raise over an opening raise. At 100 big blinds a pot-sized one makes it 12 and leaves an SPR near 3.5.",
  "4-bet": "The fourth bet before the flop, which at 100 big blinds leaves an SPR of 0.8. It is a decision to play for stacks.",
  "continuation bet": "A bet on the flop by the player who raised before it.",
  "minimum defence frequency": "The share of the time you have to continue against a bet so that a pure bluff cannot print money. On the flop in Omaha it is a floor rather than a target, because calling hands have equity.",
  "VPIP": "How often a player voluntarily puts money in before the flop. In six-handed Omaha a solid regular sits in the high 20s to mid 30s.",
  "PFR": "How often a player raises before the flop. Read it next to VPIP: a wide gap between the two is a limping, calling player.",
  "cold call": "Calling a raise with no money already in the pot.",
  "limp": "Calling the big blind rather than raising it. It gives up the chance to win the pot before a flop, and that pot is usually unraked.",
  "check-raise": "Checking, then raising the bet that follows. The main way a player out of position takes the initiative back.",
  "runout": "The turn and river as they actually come.",
  "showdown value": "The part of a hand's worth that comes from simply being shown down, without anybody folding.",
  "backdoor": "A draw that needs both the turn and the river to arrive.",
  "combination": "One specific pair of cards, the ace and jack of hearts for instance, sitting among an opponent's four. Omaha reads are counts of combinations.",
  "outs": "The cards still to come that would put you in front.",
  "dirty out": "A card that completes your hand and a better one at the same time, so it does not count for you.",
  "open-ender": "A straight draw with eight outs: two ranks complete it.",
  "gutshot": "A straight draw with four outs: one rank completes it.",
  "multiway": "A pot with three or more players in it. The bar for continuing rises sharply, because you need to be good against the best of several hands.",
  "polar": "A betting range made of strong hands and bluffs with little in between. Big bet sizes are used with it, because a big bet folds out exactly the middle.",
  "commit price": "The share of the pot you need to justify putting the rest of your stack in. At an SPR of 3.5 it is 44%; at 0.8 it is 31%.",
};

/* longest first, so "reverse implied odds" wins over "implied odds" */
const GLOSSARY_KEYS = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const GLOSSARY_RE = new RegExp(
  "\\b(" + GLOSSARY_KEYS.map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")\\b",
  "i");
/* course.html has no esc(): that lives in the trainer's app.js, and calling
   it here threw inside a String.replace callback, which the render path
   swallowed. The glossary then linked nothing at all and nothing said so.
   Own helper, no dependency. */
function gesc(x){
  return String(x).replace(/&/g, "&amp;").replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
let _glossSeen = null;   /* reset per lesson by renderLesson */

function glossLinks(html){
  if (!html || !_glossSeen) return html;
  let depth = 0;
  return String(html).replace(/(<\/?[^>]+>)|([^<]+)/g, (m, tag, text) => {
    if (tag) {
      /* never inside a link, a heading or anything already interactive */
      if (/^<(a|button|h\d)\b/i.test(tag)) depth++;
      else if (/^<\/(a|button|h\d)>/i.test(tag)) depth = Math.max(0, depth - 1);
      return tag;
    }
    if (depth > 0) return text;
    let out = "", rest = text;
    for (;;) {
      const m2 = GLOSSARY_RE.exec(rest);
      if (!m2) { out += rest; break; }
      const word = m2[1];
      const key = GLOSSARY_KEYS.find(k => k.toLowerCase() === word.toLowerCase());
      out += rest.slice(0, m2.index);
      if (key && !_glossSeen.has(key)) {
        _glossSeen.add(key);
        out += '<button class="gt" type="button" data-g="' + gesc(key) + '">' +
               word + "</button>";
      } else {
        out += word;
      }
      rest = rest.slice(m2.index + word.length);
    }
    return out;
  });
}

/* one popover, moved to whichever term was tapped */
function glossOpen(btn){
  glossClose();
  const key = btn.dataset.g;
  const def = GLOSSARY[key];
  if (!def) return;
  const pop = el('<div class="gpop" role="dialog" aria-label="Definition">' +
    '<b>' + gesc(key) + '</b><p>' + gesc(def) + '</p></div>');
  document.body.append(pop);
  const r = btn.getBoundingClientRect();
  const w = pop.getBoundingClientRect().width;
  let left = r.left + scrollX + r.width / 2 - w / 2;
  left = Math.max(10, Math.min(left, innerWidth - w - 10));
  pop.style.left = left + "px";
  const below = r.bottom + scrollY + 8;
  const above = r.top + scrollY - pop.getBoundingClientRect().height - 8;
  pop.style.top = (r.bottom + 200 > innerHeight && above > scrollY ? above : below) + "px";
  btn.classList.add("gt-open");
  pop.dataset.for = key;
}

function glossClose(){
  document.querySelectorAll(".gpop").forEach(p => p.remove());
  document.querySelectorAll(".gt-open").forEach(b => b.classList.remove("gt-open"));
}

document.addEventListener("click", (e) => {
  const btn = e.target.closest && e.target.closest(".gt");
  if (btn) { e.preventDefault(); glossOpen(btn); return; }
  if (!(e.target.closest && e.target.closest(".gpop"))) glossClose();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") glossClose(); });
/* == end glossary == */



/* == signposts start == */
/* The card that closes a module, so the boundary is never silent. */
function moduleSignpost(L, M){
  if (!L.next) {
    return el(`<div class="signpost done">
      <div class="spk">That is the last lesson</div>
      <p>You have reached the end of the course. The
      <a href="/course">module list</a> shows what you have completed, and the
      strategy guides and free tools put it to work.</p>
      <a class="cta" href="/#tools">Try the free tools</a></div>`);
  }
  const nextMod = LESSONS[L.next].mod;
  if (nextMod === L.mod) return null;
  const NM = MODULES.find(m => m.id === nextMod);
  if (!NM) return null;
  const n = lessonsOf(NM.id).length;
  return el(`<div class="signpost">
    <div class="spk">End of Module ${M.n}: ${M.title}</div>
    <p>Next is <b>Module ${NM.n}, ${NM.title}</b>. ${NM.sub}
    ${n} lesson${n === 1 ? "" : "s"}.</p>
    <a class="cta" href="${lessonUrl(L.next)}">Start Module ${NM.n} &rarr;</a>
  </div>`);
}

/* Every lesson gets an exit into the product. */
function practiseLink(){
  return el(`<p class="practise"><a href="/plo-equity-calculator">Check the numbers yourself &rarr;</a> The free PLO equity calculator runs four, five or six-card hands against each other on any board.</p>`);
}
/* == signposts end == */

function renderLesson(id){
  const L = LESSONS[id]; if (!L) { location.hash = ""; return; }
  const app = document.getElementById("app");
  app.innerHTML = "";
  const sibs = lessonsOf(L.mod);
  const idx = sibs.indexOf(id) + 1;
  const M = MODULES.find(m => m.id === L.mod) || {};
  LINK_SELF = M.n;

  app.append(el(`<div class="crumb">
    <a href="/course">Course</a><span class="dot">&#9679;</span>
    <span>Module ${M.n} &middot; ${M.title}</span><span class="dot">&#9679;</span>
    <span>Lesson ${idx} of ${sibs.length}</span></div>`));
  app.append(el(`<h1>${L.title}</h1>`));
  { const gp = Object.keys(GUIDE_OF).find(p => (SLUG_OF[id] || "").startsWith(p));
    if (gp) app.append(el(`<p class="guide-link" style="font-size:14px;margin:4px 0 14px">Part of the <a href="${GUIDE_OF[gp][0]}">${GUIDE_OF[gp][1]}</a></p>`)); }
  /* the document does not reload any more, so the title has to keep up */
  document.title = lessonUrl(id) === __SEO.path ? __SEO.title : L.title + " \u00b7 OmahaSolve";

  const blockStart = app.children.length;
  _glossSeen = new Set();      /* first use of each term, per lesson */
  let firstP = true;
  for (const b of L.blocks) {
    if (b.t === "p") {
      app.append(el(`<p class="${firstP ? "lede" : ""}">${glossLinks(modLinks(b.h))}</p>`));
      firstP = false;
    }
    else if (b.t === "steps") {
      const s = el(`<div class="steps"></div>`);
      b.items.forEach((it, i) => {
        const body = glossLinks(modLinks(typeof it === "string" ? it : `${cardRows(it.cards, "stepcards")}${it.h}`));
        s.append(el(`<div class="step"><div class="sn">${i+1}</div><div class="sb">${body}</div></div>`));
      });
      app.append(s);
    }
    else if (b.t === "cards") app.append(el(cardRows(b.rows, "cardsblock")));
    else if (b.t === "rule") app.append(el(
      `<div class="ruleblock"><div class="rl">${b.label || "The rule"}</div><p>${glossLinks(modLinks(b.h))}</p></div>`));
    else if (b.t === "ex") {
      const w = el(`<div class="widget"><h3>${b.title || "Example"}</h3></div>`);
      w.append(el(`<div>${cardRow("Your hand", b.hole)}${cardRow("Board", b.board)}</div>`));
      w.append(el(`<p style="margin:12px 0 0">${b.h}</p>`));
      app.append(w);
    }
    else if (b.t === "bars") app.append(barsWidget(b));
    else if (b.t === "stats") app.append(statsWidget(b));
    else if (b.t === "grid") app.append(rangeGridWidget(b));
    else if (b.t === "puzzle") app.append(puzzleWidget(b));
    else if (b.t === "potcalc") app.append(potCalcWidget());
    else if (b.t === "duel") app.append(duelWidget(b));
    else if (b.t === "sprcalc") app.append(sprCalcWidget());
    else if (b.t === "potodds") app.append(potOddsWidget());
    else if (b.t === "outs") app.append(outsWidget());
    else if (b.t === "sprbets") app.append(sprBetsWidget());
    else if (b.t === "blockers") app.append(blockersWidget());
    else if (b.t === "anatomy") app.append(anatomyWidget());
    else if (b.t === "semibluff") app.append(semiBluffWidget(b));
    else if (b.t === "turnex") app.append(turnexWidget(b));
    else if (b.t === "bluffcatch") app.append(bluffcatchWidget());
    else if (b.t === "multiway") app.append(multiwayWidget());
    else if (b.t === "preflopspr") app.append(preflopSprWidget(b));
    else if (b.t === "flash") app.append(flashWidget(b));
    else if (b.t === "bankroll") app.append(bankrollWidget(b));
    else if (b.t === "rangecount") app.append(rangeCountWidget(b));
    else if (b.t === "rfi") app.append(rfiWidget());
    else if (b.t === "kkfold") app.append(kkFoldWidget());
    else if (b.t === "rake") app.append(rakeWidget());
    else if (b.t === "mdf") app.append(mdfWidget());
    else if (b.t === "table") app.append(tableWidget(b));
    else if (b.t === "seats") app.append(seatsWidget(b));
    else if (b.t === "potshape") app.append(potShapeWidget(b));
    else if (b.t === "checklist") app.append(checklistWidget(b));
    else if (b.t === "compare") app.append(compareWidget(b));
    else if (b.t === "combos") app.append(combosWidget(b));
    else if (b.t === "curve") app.append(curveWidget(b));
    else if (b.t === "openchart") app.append(openChartWidget(b));
    else if (b.t === "sortcards") app.append(sortCardsWidget(b));
    else if (b.t === "boardex") app.append(boardExplorerWidget(b));
    else if (b.t === "combo") app.append(comboCounterWidget(b));
    else if (b.t === "nutscale") app.append(nutScaleWidget(b));


    /* -- blocks-v2 dispatch -- */
    else if (b.t === "decide") app.append(decideWidget(b));
    else if (b.t === "tally") app.append(tallyWidget(b));
    else if (b.t === "whichnuts") app.append(whichNutsWidget(b));
    else if (b.t === "runout") app.append(runoutWidget(b));
    else if (b.t === "spectrum") app.append(spectrumWidget(b));
    else if (b.t === "rangemap") app.append(rangeMapWidget(b));
    else if (b.t === "sizer") app.append(sizerWidget(b));
    else if (b.t === "timeline") app.append(timelineWidget(b));
    /* -- end blocks-v2 dispatch -- */



    /* -- curveplot dispatch -- */
    else if (b.t === "curveplot") app.append(curvePlotWidget(b));
    /* -- end curveplot dispatch -- */
    else if (b.t === "exam") app.append(examWidget(id, L, b));
    else if (b.t === "quiz") app.append(quizWidget(id, L, b));
  }

  /* long lessons arrive a part at a time; short ones are left alone */
  /* never lose a lesson to this, but do not hide a break either: the first
     version silently produced ONE part and left the rest loose, and a
     swallowed exception is why nobody saw it */
  try { paginateLesson(app, blockStart); }
  catch (e) { console.warn("paginateLesson", e); }
  try {
    const first = app.querySelector(".lpart") || app;
    observeReveals(first);
  } catch (e) {}

  /* previous / next, always, so a lesson is never a dead end */
  const prevId = idx > 1 ? sibs[idx-2] : null;
  const nav = el(`<div class="navbtns"></div>`);
  if (prevId) nav.append(el(`<a class="btnlink" rel="prev" href="${lessonUrl(prevId)}">&larr; ${LESSONS[prevId].title}</a>`));
  nav.append(el(`<a class="btnlink" href="/course">All modules</a>`));
  if (L.next) nav.append(el(`<a class="btnlink" rel="next" href="${lessonUrl(L.next)}">${LESSONS[L.next].title} &rarr;</a>`));
  const sp = moduleSignpost(L, M);
  if (sp) app.append(sp);
  app.append(nav);
  app.append(practiseLink());
}


/* ======================= bite-size parts and motion ======================
   Two halves of one idea, both driven from the rendered DOM so no lesson
   data changes and nothing here can make a lesson fail to render: every
   entry point is wrapped, and the fallback is the page exactly as it was.
   ==================================================================== */

/* Tuned against what a lesson actually RENDERS, not what the source file
   counts: the source includes markup and widget config and overstated
   m5l1 by 45% (1,464 in the file, 1,004 on the page). At the first
   thresholds only the longest few lessons split at all. */
const PART_TARGET_WORDS = 280;   /* about ninety seconds of reading */
const PART_MIN_LESSON   = 470;   /* under this a lesson is already one part */
const PART_MIN_TAIL     = 150;   /* never leave a stub as the last part */
const PART_MAX_SCREENS  = 1.6;   /* a part nobody has to scroll twice through */

function wordsIn(node){
  return ((node.textContent || "").match(/[A-Za-z0-9'%.-]+/g) || []).length;
}

/* Parts always START on a paragraph. Breaking before a widget would separate
   it from the sentence that introduces it, which is the one thing the block
   system exists to keep together. */
function paginateLesson(app, from){
  const kids = Array.from(app.children).slice(from);
  if (!kids.length) return;
  const total = kids.reduce((n, k) => n + wordsIn(k), 0);
  /* HEIGHT, NOT JUST WORDS. m0l2 is 433 words and never split, and it is
     3,878px tall - 4.3 screens - because its quiz block alone is 1,920px.
     A reader scrolls pixels, not words. */
  const pxOf = (k) => k.getBoundingClientRect().height;
  const totalPx = kids.reduce((n, k) => n + pxOf(k), 0);
  const screens = totalPx / Math.max(400, window.innerHeight);
  if (total < PART_MIN_LESSON && screens < PART_MAX_SCREENS) return;

  /* EVEN PARTS, not "320 then whatever is left". Breaking at a fixed word
     count left tails of 131 and 147 words behind a Continue button, which
     is a poor trade for a click. Decide how many parts the lesson wants,
     then aim at total/n. */
  const nParts = Math.max(2, Math.round(total / PART_TARGET_WORDS),
                          Math.ceil(screens / PART_MAX_SCREENS));
  const aim = total / nParts;
  const aimPx = totalPx / nParts;
  const groups = [];
  let cur = [], run = 0, runPx = 0;
  kids.forEach((k, i) => {
    /* A part should start on a paragraph. Where the run of blocks offers
       none near the aim - a lesson that is cards, steps, cards - break
       before a block whose PREDECESSOR is not a paragraph instead, which
       is the one thing that must never be split: the sentence that
       introduces a figure and the figure itself. m11l1 broke 539/161
       under the paragraph-only rule because there was no paragraph
       anywhere near its halfway point. */
    const prev = kids[i - 1];
    const canBreak = k.tagName === "P"
      ? !k.classList.contains("practise")
      : (prev && prev.tagName !== "P");
    /* the quiz is the end of the lesson and the tallest single block in it;
       it always starts a part of its own */
    const isQuiz = k.classList.contains("quiz");
    const startsPart = i > 0 && canBreak &&
      (isQuiz || ((run >= aim || runPx >= aimPx) && groups.length < nParts - 1));
    if (startsPart) { groups.push(cur); cur = []; run = 0; runPx = 0; }
    cur.push(k); run += wordsIn(k); runPx += pxOf(k);
  });
  if (cur.length) groups.push(cur);
  /* a final stub reads as a mistake: fold it back into the part before it */
  const lastIsQuiz = groups.length > 1 &&
    groups[groups.length-1].some(k => k.classList.contains("quiz"));
  if (!lastIsQuiz && groups.length > 1 &&
      groups[groups.length-1].reduce((n,k)=>n+wordsIn(k),0) < PART_MIN_TAIL) {
    const tail = groups.pop();
    groups[groups.length-1].push(...tail);
  }
  if (groups.length < 2) return;

  const prog = el(`<div class="lprog" aria-hidden="true">${
    groups.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>`);

  /* A COMMENT NODE HOLDS THE PLACE. Inserting each section before kids[0]
     worked exactly once: the first section adopts kids[0], so it is no
     longer a child of app and the second insertBefore throws. The lesson
     then rendered with one part and the rest of the blocks loose beside it
     (live, 2026-08-31). Fill the sections first, then place them all at a
     marker that nothing can move. */
  const anchor = document.createComment("lesson parts");
  app.insertBefore(anchor, kids[0]);
  const parts = groups.map((g, i) => {
    const sec = el(`<section class="lpart"${i ? " hidden" : ""}></section>`);
    sec.setAttribute("aria-label", `Part ${i+1} of ${groups.length}`);
    g.forEach(k => sec.append(k));
    return sec;
  });
  app.insertBefore(prog, anchor);
  parts.forEach(sec => app.insertBefore(sec, anchor));
  anchor.remove();

  let shown = 1;
  const more = el(`<div class="lmore">
    <button type="button">Continue</button>
    <span class="lpos"></span>
    <button type="button" class="lall">or open the whole lesson</button>
  </div>`);
  const btn = more.querySelector("button");
  const pos = more.querySelector(".lpos");
  const paint = () => {
    pos.textContent = `Part ${shown} of ${parts.length}`;
    prog.querySelectorAll("i").forEach((n, i) => n.classList.toggle("on", i < shown));
  };
  const revealAll = () => {
    parts.forEach((p, i) => { p.hidden = false; if (i === 1) revealNow(p);
                              observeReveals(p); });
    shown = parts.length; paint(); more.remove();
  };
  btn.onclick = () => {
    const next = parts[shown];
    if (!next) return;
    next.hidden = false;
    revealNow(next);
    observeReveals(next);
    shown += 1; paint();
    /* the escape hatch is an entry-point affordance: once somebody has
       chosen to go part by part, offering to undo it every time is noise */
    const all = more.querySelector(".lall");
    if (all) all.remove();
    if (shown >= parts.length) { more.remove(); return; }
    parts[shown-1].insertAdjacentElement("afterend", more);
    next.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  more.querySelector(".lall").onclick = revealAll;
  paint();
  parts[0].insertAdjacentElement("afterend", more);
}

/* --- motion ------------------------------------------------------------- */

/* THE MOMENT SOMEBODY IS ACTUALLY WATCHING is the one after they press
   Continue, and routing that through the IntersectionObserver produced no
   animation at all: the part is revealed, scrolled to smoothly, and the
   observer gets there after the scroll has finished. Animate it directly
   instead, in document order. */
function revealNow(root){
  const still = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const kids = [...root.children];
  kids.forEach((k, i) => {
    k.dataset.rv = "1";                       /* the observer skips these */
    if (!still) {
      k.style.animationDelay = Math.min(i, 8) * 80 + "ms";
      k.classList.remove("rv-in");
      void k.offsetWidth;
      k.classList.add("rv-in");
    }
    k.querySelectorAll(".bartrack i[data-w]").forEach(x => { x.style.width = x.dataset.w; });
    if (!still) k.querySelectorAll("[data-count]").forEach(countUp);
  });
}

let _rvObs = null;
function observeReveals(root){
  /* the widgets still need their numbers even when nothing is animated */
  const still = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fill = (target) => {
    target.querySelectorAll(".bartrack i[data-w]").forEach(b => {
      b.style.width = b.dataset.w;
    });
    target.querySelectorAll("[data-count]").forEach(n => still ? null : countUp(n));
  };
  if (still || !("IntersectionObserver" in window)) {
    fill(root);
    return;
  }
  if (!_rvObs) {
    _rvObs = new IntersectionObserver((entries) => {
      /* EVERYTHING IN VIEW AT LOAD INTERSECTS IN ONE FRAME, so without a
         stagger the whole cascade happens before the reader has focused on
         the page: measured 4 or 5 blocks all animating at t=0 and nothing
         after. Delay them down the page instead, in document order. */
      const live = entries.filter(e => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      live.forEach((e, i) => {
        e.target.style.animationDelay = Math.min(i, 8) * 90 + "ms";
        e.target.classList.add("rv-in");
        _rvObs.unobserve(e.target);
        /* bars fill and figures count when they are actually looked at */
        setTimeout(() => fill(e.target), Math.min(i, 8) * 90);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
  }
  /* On the first draw of a page, what is already on screen is simply there:
     the opening paragraph fading in from opacity 0 was the page's largest
     contentful paint, so the entrance added its own length to LCP. Entrances
     stay for everything below the fold and for every later lesson. */
  const first = !observeReveals.drawn;
  observeReveals.drawn = true;
  const fold = window.innerHeight || 800;
  root.querySelectorAll(":scope > *").forEach(k => {
    if (k.dataset.rv) return;
    k.dataset.rv = "1";
    if (first && k.getBoundingClientRect().top < fold) { fill(k); return; }
    _rvObs.observe(k);
  });
}

function countUp(node){
  const target = parseFloat(node.dataset.count);
  if (!isFinite(target)) return;
  const dp = (node.dataset.dp | 0);
  const suffix = node.dataset.suffix || "";
  const t0 = performance.now(), dur = 620;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    node.textContent = (target * eased).toFixed(dp) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
/* == end bite-size parts and motion == */

/* ============================================================================
   Visual and interactive blocks added in the 2026-08-29 rebuild.
   Every one of them is driven from lesson data, so a lesson can reach for the
   shape that fits it rather than another paragraph of prose.
   ========================================================================= */

/* --- bars: a percentage read as a length, not a digit ---------------------
   { t:"bars", h, unit:"%", max:100, rows:[ {l, v, cards, note, tone} ] }     */
function barsWidget(b){
  const w = el(`<div class="widget bars"><h3>${b.title || "By the numbers"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const max = b.max || Math.max(100, ...b.rows.map(r => r.v));
  const wrap = el(`<div class="barlist"></div>`);
  b.rows.forEach(r => {
    const row = el(`<div class="barrow${r.tone ? " " + r.tone : ""}">
      <div class="barlab">${r.l}${r.cards ? `<span class="barcards">${handCards(r.cards, "sm")}</span>` : ""}</div>
      <div class="bartrack"><i style="width:0%"></i></div>
      <div class="barval">${r.v}${b.unit === undefined ? "%" : b.unit}</div>
    </div>`);
    if (r.note) row.append(el(`<div class="barnote">${r.note}</div>`));
    wrap.append(row);
    /* the width is parked in data-w and applied when the widget reaches the
       screen (observeReveals), so the growth is seen rather than missed */
    const _w = Math.min(100, 100 * r.v / max) + "%";
    row.querySelector(".bartrack i").dataset.w = _w;
    /* if this widget is never observed - a lesson rendered outside the
       course page, an old browser - the bar still fills on the next frame */
    requestAnimationFrame(() => {
      const bar = row.querySelector(".bartrack i");
      if (!bar.style.width) bar.style.width = _w;
    });
  });
  w.append(wrap);
  if (b.foot) w.append(el(`<div class="note" style="margin-top:12px">${b.foot}</div>`));
  return w;
}

/* --- stats: two to four figures given room to land ------------------------
   { t:"stats", items:[ {v, l, sub} ] }                                       */
function statsWidget(b){
  const w = el(`<div class="statrow"></div>`);
  b.items.forEach(it => {
    /* a plain number counts up when it arrives; anything with letters in it
       is left exactly as written */
    const m = String(it.v).match(/^(-?\d+(?:\.\d+)?)(%|x|bb)?$/);
    const attrs = m ? ` data-count="${m[1]}" data-dp="${(m[1].split(".")[1] || "").length}"` +
      ` data-suffix="${m[2] || ""}"` : "";
    w.append(el(`<div class="statcell"><b${attrs}>${it.v}</b><span>${it.l}</span>` +
      `${it.sub ? `<i>${it.sub}</i>` : ""}</div>`));
  });
  return w;
}

/* --- grid: a preflop range table you can read at a glance -----------------
   { t:"grid", h, cols:[...], rows:[ {l, cards, cells:[code...], note} ],
     key:{ code:[label, class] } }                                            */
const GRID_KEY = {
  r: ["Raise",          "g-raise"],
  R: ["Always raise",   "g-always"],
  c: ["Call",           "g-call"],
  m: ["Mixed",          "g-mix"],
  f: ["Fold",           "g-fold"],
  3: ["3-bet",          "g-always"],
  4: ["4-bet",          "g-always"],
};
function rangeGridWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Opening chart"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const key = Object.assign({}, GRID_KEY, b.key || {});
  const t = el(`<div class="gridwrap"><table class="rangegrid"><thead><tr><th></th>${
    b.cols.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody></tbody></table></div>`);
  const tb = t.querySelector("tbody");
  b.rows.forEach(r => {
    const tr = el(`<tr><th><span class="gl">${r.l}</span>${
      r.cards ? `<span class="gc">${handCards(r.cards, "sm")}</span>` : ""}</th>${
      r.cells.map(code => {
        const k = key[code] || ["", "g-fold"];
        return `<td class="${k[1]}" title="${k[0]}"><span>${k[0]}</span></td>`;
      }).join("")}</tr>`);
    tb.append(tr);
    if (r.note) tb.append(el(`<tr class="gridnote"><td colspan="${b.cols.length+1}">${r.note}</td></tr>`));
  });
  w.append(t);
  const codes = [...new Set(b.rows.flatMap(r => r.cells))];
  w.append(el(`<div class="gridlegend">${codes.map(c => {
    const k = key[c] || ["", "g-fold"];
    return `<span><i class="${k[1]}"></i>${k[0]}</span>`;
  }).join("")}</div>`));
  if (b.foot) w.append(el(`<div class="note" style="margin-top:10px">${b.foot}</div>`));
  return w;
}

/* --- openchart: pick a seat, see what opens from it -----------------------
   { t:"openchart", h, seats:[ {seat, pct, open:[[label,cards]], fold:[[..]], note} ] } */
function openChartWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Open from each seat"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const tabs = el(`<div class="tabrow"></div>`);
  const body = el(`<div class="tabbody"></div>`);
  b.seats.forEach((s, i) => {
    const btn = el(`<button class="ghost">${s.seat}</button>`);
    btn.onclick = () => {
      tabs.querySelectorAll("button").forEach(x => { x.classList.remove("sel"); x.setAttribute("aria-pressed","false"); });
      btn.classList.add("sel"); btn.setAttribute("aria-pressed","true");
      body.innerHTML = "";
      body.append(el(`<div class="seatbar">
        <div class="seatpct"><b>${s.pct}%</b><span>of hands opened</span></div>
        <div class="seatgauge"><i style="width:${s.pct}%"></i></div></div>`));
      if (s.note) body.append(el(`<p style="margin:14px 0 6px">${s.note}</p>`));
      const cols = el(`<div class="twocol"></div>`);
      cols.append(el(`<div><div class="collab yes">Opens</div>${
        s.open.map(([l, h]) => `<div class="handline">${handCards(h, "sm")}<span>${l}</span></div>`).join("")}</div>`));
      cols.append(el(`<div><div class="collab no">Folds</div>${
        (s.fold || []).map(([l, h]) => `<div class="handline">${handCards(h, "sm")}<span>${l}</span></div>`).join("")}</div>`));
      body.append(cols);
    };
    tabs.append(btn);
    if (i === 0) queueMicrotask(() => btn.click());
  });
  w.append(tabs); w.append(body);
  return w;
}

/* --- sortcards: put the hands in order, strongest first -------------------
   { t:"sortcards", h, hands:[ {cards, label, rank} ] }  rank 1 = strongest   */
function sortCardsWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Rank them"}</h3></div>`);
  w.append(el(`<p style="margin-top:0">${b.h || "Tap the hands in order, strongest first."}</p>`));
  const pool = el(`<div class="sortpool"></div>`);
  const slots = el(`<div class="sortslots"></div>`);
  const fb = el(`<div class="fb"></div>`);
  let picked = [];
  const shuffled = shuffle(b.hands.map((h, i) => ({ h, i })));
  const draw = () => {
    pool.innerHTML = ""; slots.innerHTML = "";
    shuffled.forEach(({ h }) => {
      if (picked.includes(h)) return;
      const c = el(`<button class="sortcard">${handCards(h.cards, "sm")}<span>${h.label}</span></button>`);
      c.onclick = () => { picked.push(h); draw(); if (picked.length === b.hands.length) check(); };
      pool.append(c);
    });
    picked.forEach((h, n) => {
      const c = el(`<div class="sortcard placed"><em>${n+1}</em>${handCards(h.cards, "sm")}<span>${h.label}</span></div>`);
      slots.append(c);
    });
    if (picked.length && picked.length < b.hands.length) {
      const undo = el(`<button class="ghost" style="margin-top:10px">Undo last</button>`);
      undo.onclick = () => { picked.pop(); draw(); };
      slots.append(undo);
    }
  };
  const check = () => {
    const wrong = picked.filter((h, n) => h.rank !== n + 1);
    slots.querySelectorAll(".sortcard.placed").forEach((node, n) => {
      node.classList.add(picked[n].rank === n + 1 ? "ok" : "no");
      node.append(el(`<i class="rk">${picked[n].rank === n+1 ? "&#10003;" : "should be " + picked[n].rank}</i>`));
    });
    fb.className = "fb " + (wrong.length ? "bad" : "good");
    fb.innerHTML = wrong.length
      ? `${b.hands.length - wrong.length} of ${b.hands.length} in the right place. ${b.explain || ""}`
      : `All ${b.hands.length} in order. ${b.explain || ""}`;
    const again = el(`<button class="ghost" style="margin-top:12px">Shuffle and try again</button>`);
    again.onclick = () => { picked = []; fb.className = "fb"; shuffle(shuffled);
      slots.innerHTML = ""; draw(); };
    fb.after(again);
  };
  w.append(slots); w.append(pool); w.append(fb);
  draw();
  return w;
}

/* --- boardex: change the flop, watch the range counts move ----------------
   { t:"boardex", h, boards:[ {board, name, rows:[[label, pct]], note} ] }    */
function boardExplorerWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Board texture explorer"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const tabs = el(`<div class="tabrow"></div>`);
  const body = el(`<div class="tabbody"></div>`);
  b.boards.forEach((bd, i) => {
    const btn = el(`<button class="ghost">${bd.name}</button>`);
    btn.onclick = () => {
      tabs.querySelectorAll("button").forEach(x => { x.classList.remove("sel"); x.setAttribute("aria-pressed","false"); });
      btn.classList.add("sel"); btn.setAttribute("aria-pressed","true");
      body.innerHTML = "";
      body.append(el(`<div class="feltstrip">${cardRow("", bd.board)}</div>`));
      const bars = el(`<div class="barlist"></div>`);
      bd.rows.forEach(([l, v, tone]) => {
        const row = el(`<div class="barrow${tone ? " " + tone : ""}">
          <div class="barlab">${l}</div>
          <div class="bartrack"><i style="width:0%"></i></div>
          <div class="barval">${v}%</div></div>`);
        bars.append(row);
        requestAnimationFrame(() => { row.querySelector(".bartrack i").style.width = v + "%"; });
      });
      body.append(bars);
      if (bd.note) body.append(el(`<p style="margin:14px 0 0">${bd.note}</p>`));
    };
    tabs.append(btn);
    if (i === 0) queueMicrotask(() => btn.click());
  });
  w.append(tabs); w.append(body);
  return w;
}

/* --- combo: tap your own cards and watch their combinations vanish --------
   { t:"combo", h, board, target, pool:[cards], cases:[ {hold, n, why} ] }    */
function comboCounterWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Blocker counter"}</h3></div>`);
  w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  w.append(el(`<div class="feltstrip">${cardRow("Board", b.board)}</div>`));
  const btns = el(`<div class="tabrow"></div>`);
  const out = el(`<div class="combout"></div>`);
  b.cases.forEach((c, i) => {
    const btn = el(`<button class="ghost">${c.hold}</button>`);
    btn.onclick = () => {
      btns.querySelectorAll("button").forEach(x => { x.classList.remove("sel"); x.setAttribute("aria-pressed","false"); });
      btn.classList.add("sel"); btn.setAttribute("aria-pressed","true");
      out.innerHTML = "";
      const pips = el(`<div class="pips"></div>`);
      const max = Math.max(...b.cases.map(x => x.n));
      for (let k = 0; k < max; k++) pips.append(el(`<i class="${k < c.n ? "on" : "off"}"></i>`));
      out.append(el(`<div class="pcout">${c.n} combination${c.n === 1 ? "" : "s"}</div>`));
      out.append(pips);
      out.append(el(`<div class="note" style="margin-top:10px">${c.why}</div>`));
    };
    btns.append(btn);
    if (i === 0) queueMicrotask(() => btn.click());
  });
  w.append(btns); w.append(out);
  return w;
}

/* --- nutscale: where does your hand sit on this board? --------------------
   { t:"nutscale", h, board, ladder:[ {cards, name, combos, note} ] }
   ladder is ordered best first; the reader guesses a position first.         */
function nutScaleWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "The showdown ladder"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  if (b.board) w.append(el(`<div class="feltstrip">${cardRow("Board", b.board)}</div>`));
  const lad = el(`<ol class="ladder"></ol>`);
  const total = b.ladder.reduce((a, x) => a + (x.combos || 0), 0) || 1;
  b.ladder.forEach((rung, i) => {
    const li = el(`<li class="rung">
      <div class="rungtop">
        <span class="rungno">${i+1}</span>
        <span class="rungcards">${rung.cards ? handCards(rung.cards, "sm") : ""}</span>
        <span class="rungname">${rung.name}</span>
        ${rung.combos !== undefined ? `<span class="rungn">${rung.combos} combo${rung.combos===1?"":"s"}</span>` : ""}
      </div>
      ${rung.combos !== undefined ? `<div class="rungbar"><i style="width:${100*rung.combos/total}%"></i></div>` : ""}
      ${rung.note ? `<div class="rungnote">${rung.note}</div>` : ""}
    </li>`);
    lad.append(li);
  });
  w.append(lad);
  if (b.foot) w.append(el(`<div class="note" style="margin-top:12px">${b.foot}</div>`));
  return w;
}

/* ============================================================================
   examWidget: the capstone. Different from quizWidget in every way that makes
   it harder.
     * no feedback until the whole paper is submitted, so you cannot fish
     * numeric-entry questions with a tolerance, not just multiple choice
     * multi-select questions where every box has to be right
     * scenario questions that stack three modules on one decision
     * a scored breakdown by module, so a fail tells you where to go back to
     * a high pass mark, and the paper reshuffles its option order each attempt
   { t:"exam", pass:N, time:minutes, qs:[ ... ] }
   Question kinds: "mc" (one right), "multi" (all right), "num" (value+tol+unit)
   ========================================================================= */
/* == exam-bank start == */
const EXAM_BANK_V2 = [

/* ---------------------------------------------------------- pot-limit maths */
{ kind:"num", mod:"Module 0: pot limit", unit:"",
  q:"Blinds are 1 and 2. Everybody folds to the button, who wants to make the largest legal raise. What is the total bet?",
  hint:"Call first, then raise the pot that call has just created.",
  a:7, tol:0.01,
  why:"Call 2, which makes the pot 1 + 2 + 2 = 5, then raise that 5: a total of 7. The same arithmetic gives 3.5 at blinds of 0.5 and 1." },

{ kind:"num", mod:"Module 0: pot limit", unit:"",
  q:"Blinds 0.5 and 1. The cutoff opens to 3.5 and the button calls. The small blind folds. The big blind wants to make the largest legal raise. What is the big blind's total bet?",
  hint:"The big blind already has 1 in the middle.",
  a:14.5, tol:0.01,
  why:"The pot is 0.5 + 1 + 3.5 + 3.5 = 8.5. The big blind needs 2.5 to call, making the pot 11, and may then raise 11: a total of 3.5 + 11 = 14.5. Note how much a single caller adds to the size of the squeeze." },

{ kind:"num", mod:"Module 0: pot limit", unit:"",
  q:"The pot is 12 on the flop. You bet the pot, and your opponent makes the largest legal raise. What is the total of his bet?",
  a:48, tol:0.01,
  why:"He calls 12, making the pot 12 + 12 + 12 = 36, and raises that 36: a total of 48. A pot-sized raise of a pot-sized bet is four times the original bet, which is why pot-limit pots reach the stacks so fast." },

{ kind:"num", mod:"Module 0: pot limit", unit:"",
  q:"Blinds 0.5 and 1, stacks very deep. It goes open 3.5, 3-bet to 12, 4-bet to 37.5, and the blinds fold. What is the largest legal 5-bet?",
  hint:"The same rule as every other raise on this page.",
  a:114, tol:0.02,
  why:"The pot is 0.5 + 1 + 12 + 37.5 = 51. The 3-bettor needs 25.5 to call, making the pot 76.5, and may raise that: 37.5 + 76.5 = 114. At 100bb this line is all in well before here, which is exactly why 4-bet pots play with an SPR under 1." },

/* ---------------------------------------------------------- prices */
{ kind:"num", mod:"Module 3: pot odds", unit:"%",
  q:"The pot is 30 and your opponent bets 20. What equity do you need to call, to one decimal place?",
  a:28.6, tol:0.2,
  why:"20 / (30 + 20 + 20) = 28.6%. The bet appears twice in the denominator: his and yours." },

{ kind:"num", mod:"Module 3: bluffing", unit:"%",
  q:"The pot is 24 and you bet 18 as a pure bluff. How often must he fold for the bluff to break even?",
  a:42.9, tol:0.2,
  why:"18 / (24 + 18) = 42.9%. Your own bet is in the denominator once, not twice, because you are not calling it." },

{ kind:"num", mod:"Module 7: defending", unit:"%",
  q:"The pot is 24 and he bets 18. What is your minimum defence frequency, to one decimal place?",
  a:57.1, tol:0.2,
  why:"24 / (24 + 18) = 57.1%, the complement of his 42.9% break-even. Fold more than 42.9% of the time and his bet prints money with any two cards." },

{ kind:"mc", mod:"Module 3: sizing",
  q:"You want to lay your opponent a price of exactly 25%, so that he needs a quarter of the pot in equity to call. What size do you bet?",
  opts:["A quarter of the pot","Half the pot","Two thirds of the pot","The pot"], a:1,
  why:"Solve B / (P + 2B) = 0.25. That gives 4B = P + 2B, so B = P/2. A half-pot bet lays 25%, and a pot-sized bet lays 33%, which is the most you can ever lay in pot limit." },

/* ---------------------------------------------------------- SPR and committing */
{ kind:"num", mod:"Module 9: SPR", unit:"",
  q:"Stacks started at 100. A player opened to 3.5 and was called, so the flop pot is 8.5 with 96.5 behind. What is the SPR, to one decimal place?",
  a:11.35, tol:0.1,
  why:"Stack behind divided by pot: 96.5 / 8.5 = 11.35, so 11.4 to one decimal. The 3.5 each player put in is in the pot now, not behind. Module 15's single-raised pot, and the reason nothing is committed on the flop in one." },

{ kind:"num", mod:"Module 9: the commit price", unit:"%",
  q:"The SPR is 2. What equity do you need for getting the stacks in to be correct, to one decimal place?",
  hint:"The commit price is S divided by 2S + 1.",
  a:40, tol:0.2,
  why:"2 / (2 x 2 + 1) = 2/5 = 40%. At SPR 1 it is 33.3%, at 3.5 it is 43.7%, and it never reaches 50%: the dead money already in the pot always pays part of your price." },

{ kind:"mc", mod:"Module 9: the commit price",
  q:"As the SPR rises, the commit price rises towards a limit. What is that limit, and why does it never reach it?",
  opts:["33%, because a pot bet lays 33%","50%, because the dead money in the pot pays part of the price","100%, because very deep stacks can only ever be played with the nuts","There is no limit"], a:1,
  why:"S / (2S + 1) tends to 1/2 as S grows without ever arriving. The pot you are fighting over was not put there by either of you, and that is what keeps the price under half." },

/* ---------------------------------------------------------- geometry */
{ kind:"num", mod:"Module 20: geometric sizing", unit:"%",
  q:"The pot is 8.5 and the effective stack is 96.5. You want the stacks in by the river using three equal bets, each the same fraction of the pot. What fraction, as a percentage of the pot?",
  hint:"Each bet and call multiplies the pot by (1 + 2f). You need the final pot to be 8.5 + 2 x 96.5.",
  a:94, tol:1.5,
  why:"The final pot must be 201.5, so (1 + 2f) cubed = 201.5 / 8.5 = 23.71, giving 1 + 2f = 2.87 and f = 94% of the pot. Three bets of 94% get it all in; three bets of two thirds put in only 49.7 of the 96.5." },

{ kind:"mc", mod:"Module 20: geometric sizing",
  q:"Same pot of 8.5 and stack of 96.5, but you want it all in over two streets rather than three. What does the arithmetic say?",
  opts:["About 130% of pot each time","About 193% of pot each time, which pot limit does not allow","About 94% of pot each time, exactly the same as over three streets","Two streets is always the cheaper plan"], a:1,
  why:"(1 + 2f) squared = 23.71 gives f = 193%. You may never bet more than the pot, so a two-street plan for a 96.5 stack into an 8.5 pot does not exist. This is the practical reason deep pots take three streets." },

/* ---------------------------------------------------------- counting */
{ kind:"num", mod:"Module 1: combinations", unit:"",
  q:"How many two-card combinations does a four-card Omaha hand contain?",
  a:6, tol:0,
  why:"Four taken two at a time: 4 x 3 / 2 = 6. Five cards give 10 and six cards give 15, and almost every difference between the three games comes from those numbers." },

{ kind:"num", mod:"Module 7: blockers", unit:"",
  q:"The board is nine-nine-something and you hold one of the two remaining nines. How many combinations of quad nines can your opponent hold?",
  board:"9h9d4c2s7h", hole:"9cAsKd3h",
  a:0, tol:0,
  why:"Two nines are on the board and the third is in your hand, so there is exactly one nine left and quads need two of them. Zero combinations. Holding one card of a rank is the difference between a hand being unlikely and being impossible." },

{ kind:"multi", mod:"Modules 1 and 7: blockers",
  q:"Which of these are true of a blocker? Select every one that applies.",
  opts:["It removes combinations from the hands your opponent can hold",
        "It makes your own hand stronger",
        "It matters most when it blocks the specific hands that would call a bluff",
        "Holding the ace of the flush suit means nobody else can hold the nut flush"],
  a:[0,2,3],
  why:"A blocker changes what he can have, not what you have, which is why the second option is the one to reject. The ace of the suit is the cleanest case: if it is in your hand, the nut flush is not in his." },

/* ---------------------------------------------------------- multiway */
{ kind:"mc", mod:"Module 8: multiway",
  q:"Two things change when a pot goes from heads up to four ways, and they pull in opposite directions. Which pair?",
  opts:["Your price improves and your hand gets worse",
        "Your price worsens and your hand gets better",
        "Both your price and your hand improve",
        "Neither changes; only the variance does"], a:0,
  why:"There is more dead money to win, so the price you are offered improves. There are also more hands trying to beat you, so the same holding is worth less. Everybody feels the first. Almost nobody prices the second." },

{ kind:"mc", mod:"Module 8: multiway",
  q:"Which kind of hand gains the most from extra opponents in the pot?",
  opts:["A bare overpair","A hand that makes the nuts or nothing","A middling two pair","A non-nut flush draw that gets paid by every caller"], a:1,
  why:"Extra opponents punish hands that win medium pots and reward hands that win big ones. The nut draw is paid by more players; the overpair and the middling two pair are simply outdrawn more often." },

/* ---------------------------------------------------------- rake and results */
{ kind:"num", mod:"Module 17: rake", unit:"bb",
  q:"You play 10,000 hands and win at 5bb per 100 before rake. What is your expected result in big blinds, before rake?",
  a:500, tol:1,
  why:"5 per 100 over 10,000 hands is 100 lots of 5: 500bb, or five buy-ins. The point of the question is what comes next: the standard deviation of that same stretch is about 1,400bb, so the result tells you far less than the sample feels like it should." },

{ kind:"mc", mod:"Module 17: sample size",
  q:"Over those 10,000 hands your standard deviation is about 1,400bb. You finish 900bb down. What does that tell you?",
  opts:["You are a losing player","Almost nothing: it is one standard deviation below expectation",
        "The rake is too high to beat","Your win rate is about minus 9bb per 100"], a:1,
  why:"Expectation 500, standard deviation 1,400. A result of minus 900 is one standard deviation below expectation, which is an ordinary run rather than evidence of anything. This is the single most expensive misreading in poker." },

/* ---------------------------------------------------------- hand quality */
{ kind:"mc", mod:"Module 2: danglers",
  q:"Three good cards and a fourth that does nothing, against four connected cards, both holding ace-king-queen. Roughly what does the dangler cost?",
  hands:[["A","AsKsQh2c"],["B","AhKhQdJd"]],
  opts:["Nothing worth counting","About seven points","About fourteen points","About twenty-five points"], a:2,
  why:"43 against 57 is a gap of fourteen points (43.07% against 56.93%, exact over every board), on every hand you play. The dangler means you are playing three cards against four, all night." },

{ kind:"multi", mod:"Module 19: hands that lose quietly",
  q:"A low double-suited rundown has about 46% against premium double-suited broadway, which is nearly a coin flip. Why does it still lose money? Select every reason that applies.",
  hands:[["A","6s5s4h3h"],["B","AdKdQcJc"]],
  opts:["The equity figure is wrong",
        "It makes the bottom end of straights, which is second best exactly when the pot is large",
        "Its flushes are low flushes",
        "It collects small pots when it is good and pays large ones when it is beaten"],
  a:[1,2,3],
  why:"The equity is real and exact; the trouble is when it gets collected. That is reverse implied odds, and it is why nearly-even equity and a losing hand are perfectly compatible." },

{ kind:"mc", mod:"Module 4: sets",
  q:"You hold a pair. How often does the flop give you a set, and how does that compare with hold'em?",
  opts:["12.2%, against 11.8% in hold'em","12.2%, against 19% in hold'em","19%, against 12% in hold'em","8%, against 12% in hold'em, since you hold more cards"], a:0,
  why:"Almost identical, because the flop does not know how many cards you hold. What changes between the games is what a set is worth once you have flopped one, not how often you flop it." },

/* ---------------------------------------------------------- reading the board */
{ kind:"mc", mod:"Module 1: the nuts",
  q:"On this flop, which holding is the best hand available?",
  board:"Js9h8s",
  hands:[["A","QcTc4d3d"],["B","Ts7d5c4h"],["C","JcJd6h5d"],["D","AsKs4c2c"]],
  opts:["A","B","C","D"], a:0,
  why:"Queen-ten makes queen-jack-ten-nine-eight, and nothing on this board beats it yet. Ten-seven makes the same straight two ranks lower, top set is behind two made straights, and the nut flush draw is a draw." },

{ kind:"multi", mod:"Module 0: reading your hand",
  q:"Your hand is four cards and the board is five. Which of these are legal Omaha hands? Select every one that applies.",
  hole:"AsKsQd2c", board:"JsTs4h3h2s",
  opts:["A flush using the ace and king of spades with three board spades",
        "A flush using only the ace of spades and four board spades",
        "A straight using the ace, king and queen with the jack and ten",
        "Two pair using the deuce with the board deuce and any two other board cards"],
  a:[0],
  why:"Exactly two from your hand and exactly three from the board, always. The second option uses one card from your hand, the third uses three, and the fourth uses only the deuce from your hand, so all three are impossible however good they look. Only the ace-king flush is a legal Omaha hand." },

/* ---------------------------------------------------------- preflop judgement */
{ kind:"mc", mod:"Module 14: folding kings",
  q:"You hold a bare pair of kings and an opponent 4-bets. With no ace in your hand, aces are about 3% of the hands he can hold. Above roughly what 4-betting frequency does getting it in become correct?",
  hole:"KsKd7h2c",
  opts:["Any frequency: kings are too strong to fold","About 4%","About 11%","About 25%"], a:2,
  why:"Bare kings win about 25% against bare aces and about 50% against a double-suited ace-king-queen-jack, and getting the last 88 in needs 43.7%. That breaks even when aces are 27% of his range, and with aces 3% of what he can hold, that is a 4-bet frequency of about 11%. Module 14 lesson 5." },

{ kind:"mc", mod:"Module 13: opening ranges",
  q:"In SolvePLO's published six-max ranges, opening runs roughly 17.6% under the gun and 48.6% on the button. What is the main reason for the gap?",
  opts:["Button hands are stronger","Position, and the number of players still to act","The blinds defend a great deal less often against the button","Rake is lower on the button"], a:1,
  why:"The cards are dealt the same everywhere. Under the gun has five players still to act and will be out of position for the rest of the hand; the button has two and will be in position. That is the whole of it." },

{ kind:"mc", mod:"Module 18: blind versus blind",
  q:"Blind versus blind, the small blind raises to 3 and the big blind calls. Which statement is true?",
  opts:["The small blind has position for the rest of the hand",
        "The big blind has position for the rest of the hand",
        "Position alternates by street","Neither has position preflop or postflop"], a:1,
  why:"The small blind acts first on every postflop street, so the big blind has position. It is the one arrangement in the game where the preflop raiser has to play the rest of the hand out of position." },

/* ---------------------------------------------------------- turn and river */
{ kind:"mc", mod:"Module 6: the turn",
  q:"Why does the same draw need a better price on the turn than on the flop?",
  opts:["There are fewer unseen cards left in the deck by the turn","One card is coming, not two, and the bet is larger","Opponents fold less on the turn","The pot is smaller"], a:1,
  why:"On the flop two cards are still to come; on the turn one is. The number of outs has not changed but the chance of hitting has roughly halved, and the bet you are being asked to pay has grown with the pot." },

{ kind:"mc", mod:"Module 7: the river",
  q:"On the river you hold a hand that beats a bluff and loses to any value bet. What is the only question that decides the call?",
  opts:["How strong your hand looks","Whether his range holds enough bluffs for the price he is laying","Whether you hold a blocker to the strongest hands he could be value betting","How the hand has felt so far"], a:1,
  why:"A bluff-catcher beats exactly the bluffs, so its absolute strength is irrelevant. Compare the price with the share of his range that is bluffing. Blockers matter only because they change that share." },

/* ---------------------------------------------------------- planning */
{ kind:"multi", mod:"Module 20: planning",
  q:"You have a hand you intend to get the stacks in with by the river. Which of these follow? Select every one that applies.",
  opts:["The size of the flop bet should be chosen from the stack, not from the flop alone",
        "Betting two thirds of the pot on every street will get it in from a normal single-raised pot",
        "A smaller flop bet leaves a smaller river bet",
        "The plan should be made before the flop bet, not after the turn card"],
  a:[0,3],
  why:"Sizing backwards from the stack is the whole method. Two thirds three times puts in only about half the stack, and a smaller flop bet leaves a larger river bet, not a smaller one, because whatever the flop leaves in the stack the turn and river have to carry. From a pot of 8.5 with 96.5 behind, a flop bet of 8 leaves a river bet of about 66; a half-pot flop bet leaves 75, more than the pot allows." },

{ kind:"mc", mod:"Modules 9 and 16: pot types",
  q:"A 4-bet pot at 100bb leaves an SPR under 1. What does that mean in practice?",
  opts:["The flop decision is usually whether to get it in, and it was made preflop","You should bet small on the flop to keep more of his hands in and build the pot slowly","Position no longer matters","Draws gain value"], a:0,
  why:"With less than one pot-sized bet behind, there is no room for a plan across streets. The commit price at SPR 1 is 33%, which almost any hand that 4-bet clears, so the real decision happened before the flop." },

{ kind:"mc", mod:"Module 11: hand reading",
  q:"An opponent opens under the gun, bets a queen-high dry flop, and bets again on a blank turn. Which reading is best supported?",
  board:"Qs7d2c5h",
  opts:["He is bluffing, because a dry board misses most ranges and he is betting into it anyway","His range leans to queens and overpairs: a tight opening range that has connected","He must have a set","He would play the same way with any hand"], a:1,
  why:"Start with the opening range, then keep only the hands that take each action. A tight range on a dry board that keeps betting is mostly the hands that hit it. Nothing here narrows it to a set." },

/* ---------------------------------------------------------- one more counting */
{ kind:"num", mod:"Module 10: the outs table", unit:"%",
  q:"You are on the turn with 9 clean outs and 44 unseen cards. What is your chance of hitting on the river, to the nearest whole percent?",
  a:20, tol:1,
  why:"9 / 44 = 20.5%. On the turn the count is simply outs divided by unseen cards, which is why turn draws need a much better price than the same draw on the flop." },
];

/* Draw the paper from the bank, spread across modules.
   Grouping is by the module number in q.mod ("Modules 8 and 13: ..." counts as
   8), then one question is taken from each group in turn until the paper is
   full, so a 24-question draw from 58 always covers the whole course. */
function pickQuestions(b){
  let all = (b.qs || []).slice();
  if (b.bank && typeof EXAM_BANK_V2 !== "undefined") all = all.concat(EXAM_BANK_V2);
  const n = b.pick || all.length;
  if (all.length <= n) return shuffle(all);
  const groups = {};
  all.forEach(q => {
    const m = /(\d+)/.exec(q.mod || "");
    const k = m ? m[1] : "z";
    (groups[k] = groups[k] || []).push(q);
  });
  Object.keys(groups).forEach(k => shuffle(groups[k]));
  const keys = shuffle(Object.keys(groups));
  const out = [];
  while (out.length < n) {
    let took = 0;
    for (const k of keys) {
      if (out.length >= n) break;
      if (groups[k].length) { out.push(groups[k].pop()); took++; }
    }
    if (!took) break;
  }
  return shuffle(out);
}
function shuffle(a){
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
/* The order a set of options is shown in: a uniform Fisher-Yates draw over
   their indices, fresh on every render. Options that only name something
   shown above them in order (A, B, C, D for hands labelled A to D) keep
   their order, because the hands carry the position, not the buttons. */
function optionOrder(opts){
  const idx = opts.map((_, i) => i);
  return letterOpts(opts) ? idx : shuffle(idx);
}
function letterOpts(opts){
  return opts.every((o, i) => String(o).trim() === "ABCDEFGH"[i]);
}
/* == exam-bank end == */

function examWidget(lessonId, L, b){
  const w = el(`<div class="quiz exam"><h3>Final examination</h3></div>`);
  const QS = pickQuestions(b);
  const total = QS.length;
  const passMark = b.pass;

  w.append(el(`<div class="examhead">
    <div><b>${total}</b><span>questions</span></div>
    <div><b>${passMark}</b><span>to pass</span></div>
    <div><b>${b.time || 30}</b><span>minutes, roughly</span></div>
  </div>`));

  const answers = new Array(total).fill(null);
  const nodes = [];

  QS.forEach((q, qi) => {
    const qEl = el(`<div class="examq" id="eq${qi}">
      <div class="qq"><span class="qn">${qi+1}.</span> ${q.q}</div></div>`);
    if (q.setup) qEl.append(el(`<div class="examsetup">${q.setup}</div>`));
    if (q.hole || q.board) qEl.append(el(`<div class="feltstrip">${
      q.hole ? cardRow("Your hand", q.hole) : ""}${q.board ? cardRow("Board", q.board) : ""}</div>`));
    if (q.hands) qEl.append(el(cardRows(q.hands, "qhands")));

    if (q.kind === "num") {
      const row = el(`<div class="numrow">
        <input type="number" step="any" inputmode="decimal" aria-label="your answer">
        <span class="numunit">${q.unit || ""}</span></div>`);
      const inp = row.querySelector("input");
      inp.oninput = () => { answers[qi] = inp.value === "" ? null : parseFloat(inp.value); };
      qEl.append(row);
      if (q.hint) qEl.append(el(`<div class="note">${q.hint}</div>`));
    } else {
      const multi = q.kind === "multi";
      if (multi) {
        qEl.append(el(`<div class="note" style="margin:2px 0 8px">Select <b>every</b> option that applies. There are no part marks.</div>`));
        answers[qi] = new Set();
      }
      /* options are shuffled so a remembered position is worth nothing;
         the original index rides along in data-oi for marking */
      const order = optionOrder(q.opts);
      order.forEach(oi => {
        const o = q.opts[oi];
        const lab = q.labels && q.labels[oi] ? `<span class="optlab">${q.labels[oi]}</span>` : "";
        const btn = isHand(o)
          ? el(`<button class="opt opt-cards${multi ? " multi" : ""}" data-oi="${oi}">${handCards(o)}${lab}</button>`)
          : el(`<button class="opt${multi ? " multi" : ""}" data-oi="${oi}">${o}</button>`);
        btn.onclick = () => {
          if (btn.disabled) return;
          if (multi) {
            const set = answers[qi];
            if (set.has(oi)) { set.delete(oi); btn.classList.remove("on"); }
            else { set.add(oi); btn.classList.add("on"); }
          } else {
            qEl.querySelectorAll(".opt").forEach(x => x.classList.remove("on"));
            btn.classList.add("on");
            answers[qi] = oi;
          }
        };
        qEl.append(btn);
      });
    }
    nodes.push(qEl);
    w.append(qEl);
  });

  const scoreEl = el(`<div class="score" style="display:none"></div>`);
  const submit = el(`<div class="navbtns"><button class="cta">Submit the paper</button></div>`);
  const warn = el(`<div class="note" style="margin-top:10px;color:var(--bad)"></div>`);
  w.append(submit); w.append(warn); w.append(scoreEl);

  const isRight = (q, a) => {
    if (q.kind === "num") return a !== null && Math.abs(a - q.a) <= (q.tol || 0);
    if (q.kind === "multi") {
      if (!a || !a.size) return false;
      const want = new Set(q.a);
      return a.size === want.size && [...want].every(x => a.has(x));
    }
    return a === q.a;
  };

  submit.querySelector("button").onclick = () => {
    const blank = answers
      .map((a, i) => (a === null || (a instanceof Set && !a.size)) ? i + 1 : null)
      .filter(Boolean);
    if (blank.length) {
      const list = blank.length > 6
        ? blank.slice(0, 6).join(", ") + " and " + (blank.length - 6) + " more"
        : blank.join(", ");
      warn.textContent = `${blank.length} question${blank.length > 1 ? "s" : ""} still unanswered `
        + `(${list}). The paper is marked as a whole, so answer all of them, even where it is a guess.`;
      const first = document.getElementById("eq" + (blank[0] - 1));
      if (first) first.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    warn.textContent = "";
    let right = 0;
    const byModule = {};

    QS.forEach((q, qi) => {
      const ok = isRight(q, answers[qi]);
      if (ok) right++;
      /* "Module 14: folding kings" and "Module 14: reading a 4-bet" are one row */
      const key = (q.mod || "General").split(":")[0].trim();
      byModule[key] = byModule[key] || { right: 0, total: 0 };
      byModule[key].total++; if (ok) byModule[key].right++;

      const node = nodes[qi];
      node.classList.add(ok ? "wasright" : "waswrong");
      if (q.kind === "num") {
        node.querySelector("input").disabled = true;
        node.append(el(`<div class="fb ${ok ? "good" : "bad"}" style="display:block">${
          ok ? "Correct." : `You answered ${answers[qi]}${q.unit || ""}; the answer is <b>${q.a}${q.unit || ""}</b>.`
        } ${q.why}</div>`));
      } else {
        const want = q.kind === "multi" ? new Set(q.a) : new Set([q.a]);
        node.querySelectorAll(".opt").forEach(x => {
          x.disabled = true;
          const oi = +x.dataset.oi;
          const chose = q.kind === "multi" ? answers[qi].has(oi) : answers[qi] === oi;
          if (want.has(oi)) x.classList.add("right");
          else if (chose) x.classList.add("wrong");
          x.classList.remove("on");
        });
        node.append(el(`<div class="fb ${ok ? "good" : "bad"}" style="display:block">${
          ok ? "Correct." : "Not right."} ${q.why}</div>`));
      }
    });

    const passed = right >= passMark;
    scoreEl.style.display = "block";
    scoreEl.innerHTML =
      `<span class="big">${right} out of ${total}</span>` +
      (passed
        ? "Pass. That is the whole course held in one head at once, which is a harder thing than any single module in it."
        : `${passMark} was the pass mark. Nothing on this paper is beyond you: the breakdown below says which modules to sit with again before a second attempt.`) +
      `<div class="modscore">${Object.entries(byModule)
        .sort((a, c) => (a[1].right / a[1].total) - (c[1].right / c[1].total))
        .map(([k, v]) => `<div class="msrow${v.right === v.total ? " full" : ""}">
            <span>${k}</span><b>${v.right}/${v.total}</b>
            <i><em style="width:${100 * v.right / v.total}%"></em></i></div>`).join("")}</div>`;
    if (passed) store.mark(lessonId, right);
    submit.innerHTML = "";
    const again = el(`<button class="ghost">Reset and sit it again</button>`);
    again.onclick = () => location.reload();
    submit.append(again);
    if (passed) submit.append(el(`<a class="cta" href="/">Take it to the tables &rarr;</a>`));
    scoreEl.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return w;
}

/* ============================================================================
   A second set of blocks, for the lessons that are about ideas rather than
   cards: a table, a six-max seat diagram, the shape of a pot, a checklist you
   can tick, a two-column comparison, the six combinations inside four cards,
   and a small SVG plotter.
   ========================================================================= */

/* --- table: a real table, not a list pretending -------------------------
   { t:"table", h, cols:[...], rows:[[...]], align:"lrr", foot }            */
function tableWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "At a glance"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const al = (b.align || "").split("");
  w.append(el(`<div class="tblwrap"><table class="dtable">
    <thead><tr>${b.cols.map((c,i)=>`<th class="a-${al[i]||"l"}">${c}</th>`).join("")}</tr></thead>
    <tbody>${b.rows.map(r => `<tr>${r.map((c,i)=>
      `<td class="a-${al[i]||"l"}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`));
  if (b.foot) w.append(el(`<div class="note" style="margin-top:10px">${b.foot}</div>`));
  return w;
}

/* --- seats: the six-max table, and what each chair is worth --------------
   { t:"seats", h, active:"BTN", info:{ SEAT:{behind, pct, note} } }        */
const SEAT_ORDER = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
const SEAT_FULL = { UTG:"Under the gun", HJ:"Hijack", CO:"Cutoff", BTN:"Button",
                    SB:"Small blind", BB:"Big blind" };
function seatsWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Where you are sitting"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const tbl = el(`<div class="pokertable"><div class="felt"><span>6-max</span></div></div>`);
  const info = el(`<div class="seatinfo"></div>`);
  SEAT_ORDER.forEach((s, i) => {
    const seat = el(`<button class="seat s${i}" aria-pressed="false"><b>${s}</b></button>`);
    seat.onclick = () => {
      tbl.querySelectorAll(".seat").forEach(x => { x.classList.remove("on"); x.setAttribute("aria-pressed","false"); });
      seat.classList.add("on"); seat.setAttribute("aria-pressed","true");
      const d = (b.info || {})[s] || {};
      info.innerHTML =
        `<div class="sihead">${SEAT_FULL[s]}</div>` +
        `<div class="sigrid">
           ${d.behind === undefined ? "" : `<div><b>${d.behind}</b><span>players still to act</span></div>`}
           ${d.pct === undefined ? "" : `<div><b>${d.pct}%</b><span>hands opened</span></div>`}
           ${d.pos ? `<div><b>${d.pos}</b><span>after the flop</span></div>` : ""}
         </div>` +
        (d.note ? `<p style="margin:12px 0 0">${d.note}</p>` : "");
    };
    tbl.append(seat);
    if (s === (b.active || "BTN")) queueMicrotask(() => seat.click());
  });
  w.append(tbl); w.append(info);
  return w;
}

/* --- potshape: how a pot and the stacks behind it change street by street
   { t:"potshape", h, start:{pot, stack}, steps:[{label, bet}] }            */
function potShapeWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "The shape of the pot"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const rows = el(`<div class="shaperows"></div>`);
  let pot = b.start.pot, stack = b.start.stack;
  const top = pot + stack * 2;
  const draw = (label, sub) => {
    const spr = stack / pot;
    rows.append(el(`<div class="shaperow">
      <div class="shapelab">${label}<i>${sub || ""}</i></div>
      <div class="shapebar">
        <span class="sp" style="width:${100*pot/top}%" title="the pot"></span>
        <span class="ss" style="width:${100*stack/top}%" title="your stack"></span>
        <span class="so" style="width:${100*Math.max(0,top-pot-stack)/top}%" title="their stack"></span>
      </div>
      <div class="shapenums"><b>${pot.toFixed(1)}</b> pot &middot; <b>${stack.toFixed(1)}</b> behind
        &middot; SPR <b>${spr < 10 ? spr.toFixed(1) : Math.round(spr)}</b></div>
    </div>`));
  };
  draw("On the flop", b.start.note);
  (b.steps || []).forEach(st => {
    const bet = st.bet === "pot" ? pot : st.bet;
    const put = Math.min(bet, stack);
    pot += put * 2; stack -= put;
    draw(st.label, st.note);
  });
  w.append(rows);
  w.append(el(`<div class="shapekey"><span><i class="sp"></i>in the pot</span><span><i class="ss"></i>your stack</span><span><i class="so"></i>their stack</span></div>`));
  if (b.foot) w.append(el(`<div class="note" style="margin-top:10px">${b.foot}</div>`));
  return w;
}

/* --- checklist: something to actually do, that remembers being done ------
   { t:"checklist", id, h, items:[{h, sub}] }                               */
function checklistWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Run through it"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const key = "osCheck_" + (b.id || "x");
  let state = {};
  try { state = JSON.parse(localStorage.getItem(key) || "{}"); } catch (e) {}
  const list = el(`<div class="chklist"></div>`);
  b.items.forEach((it, i) => {
    const on = !!state[i];
    const row = el(`<button class="chkrow${on ? " on" : ""}" aria-pressed="${on}">
      <span class="chkbox">${on ? "&#10003;" : ""}</span>
      <span class="chktext"><b>${it.h}</b>${it.sub ? `<i>${it.sub}</i>` : ""}</span></button>`);
    row.onclick = () => {
      const now = !row.classList.contains("on");
      row.classList.toggle("on", now);
      row.setAttribute("aria-pressed", now);
      row.querySelector(".chkbox").innerHTML = now ? "&#10003;" : "";
      state[i] = now;
      try { localStorage.setItem(key, JSON.stringify(state)); } catch (e) {}
    };
    list.append(row);
  });
  w.append(list);
  if (b.foot) w.append(el(`<div class="note" style="margin-top:12px">${b.foot}</div>`));
  return w;
}

/* --- compare: two or three things side by side --------------------------
   { t:"compare", h, cols:[{title, tone, cards, rows:[...]}] }              */
function compareWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Side by side"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const g = el(`<div class="cmpgrid" style="--n:${b.cols.length}"></div>`);
  b.cols.forEach(c => {
    g.append(el(`<div class="cmpcol ${c.tone || ""}">
      <div class="cmphead">${c.title}</div>
      ${c.cards ? `<div class="cmpcards">${handCards(c.cards, "sm")}</div>` : ""}
      ${c.big ? `<div class="cmpbig">${c.big}</div>` : ""}
      <ul>${c.rows.map(r => `<li>${r}</li>`).join("")}</ul>
    </div>`));
  });
  w.append(g);
  if (b.foot) w.append(el(`<div class="note" style="margin-top:12px">${b.foot}</div>`));
  return w;
}

/* --- combos: the six two-card partnerships hiding in four cards ----------
   { t:"combos", h, hand:"KsQsJhTh", note:{ "KsQs":"..." } }                */
function combosWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "Six hands at once"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const cards = split(b.hand.replace(/\s+/g, ""));
  const pairs = [];
  for (let i = 0; i < cards.length; i++)
    for (let j = i + 1; j < cards.length; j++) pairs.push([cards[i], cards[j]]);
  w.append(el(`<div class="feltstrip">${cardRow(b.label || "Your four cards", b.hand)}</div>`));
  const grid = el(`<div class="combogrid"></div>`);
  pairs.forEach(([a, c], i) => {
    const note = (b.note || {})[a + c] || "";
    grid.append(el(`<div class="combocell">
      <span class="combon">${i + 1}</span>
      ${cardEl(a, "sm")}${cardEl(c, "sm")}
      ${note ? `<i>${note}</i>` : ""}</div>`));
  });
  w.append(grid);
  w.append(el(`<div class="note" style="margin-top:12px">${b.foot ||
    "Four cards taken two at a time is six combinations. Every opponent is holding six as well, which is why almost every hand connects with almost every flop."}</div>`));
  return w;
}

/* --- curve: one small SVG plot, no library -------------------------------
   { t:"curve", h, x:{label,min,max}, y:{label,min,max}, series:[{name,tone,points:[[x,y]]}],
     bands:[{y, label}] }                                                   */
function curveWidget(b){
  const w = el(`<div class="widget"><h3>${b.title || "The shape of it"}</h3></div>`);
  if (b.h) w.append(el(`<p style="margin-top:0">${b.h}</p>`));
  const W = 640, H = 250, P = { l: 46, r: 14, t: 12, b: 34 };
  const sx = v => P.l + (W - P.l - P.r) * (v - b.x.min) / (b.x.max - b.x.min);
  const sy = v => H - P.b - (H - P.t - P.b) * (v - b.y.min) / (b.y.max - b.y.min);
  const parts = [];
  // grid + axes
  for (let k = 0; k <= 4; k++) {
    const v = b.y.min + (b.y.max - b.y.min) * k / 4;
    parts.push(`<line class="gl" x1="${P.l}" x2="${W - P.r}" y1="${sy(v)}" y2="${sy(v)}"/>`);
    parts.push(`<text class="ax" x="${P.l - 7}" y="${sy(v) + 4}" text-anchor="end">${
      Math.round(v * 10) / 10}</text>`);
  }
  for (let k = 0; k <= 4; k++) {
    const v = b.x.min + (b.x.max - b.x.min) * k / 4;
    parts.push(`<text class="ax" x="${sx(v)}" y="${H - 12}" text-anchor="middle">${
      v >= 1000 ? Math.round(v / 1000) + "k" : Math.round(v)}</text>`);
  }
  (b.bands || []).forEach(bd => {
    parts.push(`<line class="band" x1="${P.l}" x2="${W - P.r}" y1="${sy(bd.y)}" y2="${sy(bd.y)}"/>`);
    parts.push(`<text class="bandlab" x="${W - P.r - 4}" y="${sy(bd.y) - 6}" text-anchor="end">${bd.label}</text>`);
  });
  (b.series || []).forEach(s => {
    const d = s.points.map((p, i) => `${i ? "L" : "M"}${sx(p[0]).toFixed(1)} ${sy(p[1]).toFixed(1)}`).join(" ");
    parts.push(`<path class="ser ${s.tone || ""}" d="${d}"/>`);
    const last = s.points[s.points.length - 1];
    if (s.name) parts.push(`<text class="serlab ${s.tone || ""}" x="${sx(last[0]) - 4}" y="${
      sy(last[1]) - 8}" text-anchor="end">${s.name}</text>`);
  });
  parts.push(`<text class="axtitle" x="${(W + P.l) / 2}" y="${H - 1}" text-anchor="middle">${b.x.label || ""}</text>`);
  w.append(el(`<div class="curvewrap"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${
    b.alt || b.title || "chart"}">${parts.join("")}</svg></div>`));
  if (b.foot) w.append(el(`<div class="note" style="margin-top:10px">${b.foot}</div>`));
  return w;
}

function puzzleWidget(b){
  const w = el(`<div class="widget"><h3>Try it</h3><p style="margin-top:0">${b.h}</p></div>`);
  const holeWrap = el(`<div>${cardRow("Your hand (tap two)", b.hole, "pickable")}${cardRow("Board", b.board)}</div>`);
  const fb = el(`<div class="fb"></div>`);
  const picked = new Set();
  holeWrap.querySelectorAll(".pc.pickable").forEach(elc => {
    elc.onclick = () => {
      const c = elc.dataset.card;
      if (picked.has(c)) { picked.delete(c); elc.classList.remove("picked"); fb.className="fb"; return; }
      if (picked.size >= 2) return;
      picked.add(c); elc.classList.add("picked");
      if (picked.size === 2) {
        const ok = b.answer.every(a => picked.has(a));
        fb.className = "fb " + (ok ? "good" : "bad");
        fb.textContent = ok ? b.good : b.bad;
        if (!ok) setTimeout(()=>{ picked.clear(); holeWrap.querySelectorAll(".picked").forEach(x=>x.classList.remove("picked")); }, 1400);
      }
    };
  });
  w.append(holeWrap, fb);
  return w;
}

function potCalcWidget(){
  const w = el(`<div class="widget"><h3>Pot limit calculator</h3>
    <p class="note" style="margin-top:0">Set the pot and the bet facing you. The calculator applies the casino rule.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Pot before the bet<br><input id="pc-pot" type="number" min="0" max="100000" value="100"></label>
      <label class="note">Bet facing you<br><input id="pc-bet" type="number" min="0" max="100000" value="100"></label>
    </div>
    <div class="pcout" id="pc-out"></div>
    <div class="note" id="pc-why"></div></div>`);
  const upd = () => {
    const pot = Math.max(0, +w.querySelector("#pc-pot").value || 0);
    const bet = Math.max(0, +w.querySelector("#pc-bet").value || 0);
    const out = w.querySelector("#pc-out"), why = w.querySelector("#pc-why");
    if (bet === 0) {
      out.textContent = `Maximum bet: ${pot}`;
      why.textContent = "No bet in front of you, so the cap is the pot itself.";
    } else {
      const total = bet + (pot + bet + bet);
      out.textContent = `Maximum total: ${total} (call ${bet}, raise ${pot + 2*bet})`;
      why.textContent = `Step 1: call ${bet}. Step 2: the pot becomes ${pot} + ${bet} + ${bet} = ${pot + 2*bet}. Step 3: raise up to that. Shortcut: 3×${bet} + ${pot} = ${total}.`;
    }
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

function duelWidget(b){
  const w = el(`<div class="widget"><h3>Guess, then reveal</h3></div>`);
  w.append(el(`<div>${cardRow(b.n1, b.h1)}${cardRow(b.n2, b.h2)}</div>`));
  const bar = el(`<div style="display:none">
    <div class="progressbar" style="height:14px;margin-top:10px"><i style="width:${b.e1}%"></i></div>
    <div class="note" style="display:flex;justify-content:space-between"><span>${b.e1}%</span><span>${100-b.e1}%</span></div>
    <p style="margin-bottom:0">${b.note}</p></div>`);
  const btn = el(`<button class="ghost" style="margin-top:8px">Reveal the equities</button>`);
  btn.onclick = () => { bar.style.display = "block"; btn.remove(); };
  w.append(btn, bar);
  return w;
}

function sprCalcWidget(){
  const w = el(`<div class="widget"><h3>SPR calculator</h3>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Smaller stack<br><input id="spr-stack" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Pot on the flop<br><input id="spr-pot" type="number" min="1" max="100000" value="10"></label>
    </div>
    <div class="pcout" id="spr-out"></div>
    <div class="note" id="spr-why"></div></div>`);
  const upd = () => {
    const st = Math.max(1, +w.querySelector("#spr-stack").value || 1);
    const pot = Math.max(1, +w.querySelector("#spr-pot").value || 1);
    const spr = st / pot;
    w.querySelector("#spr-out").textContent = `SPR: ${spr < 10 ? spr.toFixed(1) : Math.round(spr)}`;
    w.querySelector("#spr-why").textContent =
      spr <= 2 ? "Shallow: with any real hand, the remaining money usually belongs in the middle."
      : spr <= 6 ? "Medium: one raise commits most stacks. Strong made hands and big draws do the betting."
      : "Deep: many bets remain, so nut potential and position carry the most weight.";
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

function potOddsWidget(){
  const w = el(`<div class="widget"><h3>Price of a call</h3>
    <p class="note" style="margin-top:0">Set the pot and the bet. Try 100 and 100, then 100 and 50, then 100 and 33.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Pot before the bet<br><input id="po-pot" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Their bet<br><input id="po-bet" type="number" min="1" max="100000" value="100"></label>
    </div>
    <div class="pcout" id="po-out"></div>
    <div class="note" id="po-why"></div></div>`);
  const upd = () => {
    const pot = Math.max(1, +w.querySelector("#po-pot").value || 1);
    const bet = Math.max(1, +w.querySelector("#po-bet").value || 1);
    const need = 100 * bet / (pot + 2 * bet), be = 100 * bet / (pot + bet);
    w.querySelector("#po-out").textContent = `You need ${need.toFixed(1)}% to call`;
    w.querySelector("#po-why").textContent = `Call ${bet} into a final pot of ${pot + 2 * bet}: ${bet} ÷ ${pot + 2 * bet} = ${need.toFixed(1)}%. From the bettor's side, a bluff this size must work ${be.toFixed(1)}% of the time (${bet} ÷ ${pot + bet}).`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

function outsWidget(){
  const w = el(`<div class="widget"><h3>Outs to percentages</h3>
    <label class="note">Outs: <b id="ow-n">9</b><br><input id="ow-in" type="range" min="1" max="25" value="9" style="width:100%;max-width:360px"></label>
    <div class="pcout" id="ow-out"></div>
    <div class="note" id="ow-why"></div></div>`);
  const C2 = n => n * (n - 1) / 2;
  const upd = () => {
    const n = +w.querySelector("#ow-in").value;
    const turn = 100 * n / 45, river = 100 * (1 - C2(45 - n) / C2(45)), onTurn = 100 * n / 44;
    w.querySelector("#ow-n").textContent = n;
    w.querySelector("#ow-out").textContent = `Next card ${turn.toFixed(0)}% · by the river ${river.toFixed(0)}%`;
    w.querySelector("#ow-why").textContent = `${n} of 45 unseen cards on the flop. On the turn, ${n} of 44 = ${onTurn.toFixed(0)}%. The times-four shortcut says ${4 * n}% by the river` + (Math.abs(4 * n - river) >= 4 ? `, which is ${(4 * n - river).toFixed(0)} points too high.` : `, close enough here.`);
  };
  w.querySelector("#ow-in").oninput = upd;
  upd();
  return w;
}

function sprBetsWidget(){
  const w = el(`<div class="widget"><h3>Pot bets to the stacks</h3>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Smaller stack<br><input id="sb-stack" type="number" min="1" max="100000" value="400"></label>
      <label class="note">Pot on the flop<br><input id="sb-pot" type="number" min="1" max="100000" value="100"></label>
    </div>
    <div class="pcout" id="sb-out"></div>
    <div class="note" id="sb-why"></div></div>`);
  const upd = () => {
    const st = Math.max(1, +w.querySelector("#sb-stack").value || 1);
    const pot0 = Math.max(1, +w.querySelector("#sb-pot").value || 1);
    let pot = pot0, left = st, k = 0; const steps = [];
    while (left > 0 && k < 6) {
      const bet = Math.min(pot, left);
      steps.push(`bet ${bet}` + (bet < pot ? " (all in)" : ""));
      left -= bet; pot += 2 * bet; k++;
    }
    w.querySelector("#sb-out").textContent = `SPR ${(st / pot0).toFixed(1)}: ${k} pot-sized bet${k === 1 ? "" : "s"} to get all in`;
    w.querySelector("#sb-why").textContent = steps.join(", called; ") + (left > 0 ? "; still not all in after six bets." : ".");
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 5 widget. Dispatch line for renderLesson:
     else if (b.t === "semibluff") app.append(semiBluffWidget(b));
   Arithmetic pinned by scripts/course_verify_m5.py (semi_bluff_need). */
function semiBluffWidget(){
  const w = el(`<div class="widget"><h3>Semi-bluff calculator</h3>
    <p class="note" style="margin-top:0">Set the pot, your bet and your outs. Try 4 outs all in, then 13 outs with stacks behind.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Pot before your bet<br><input id="sbl-pot" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Your bet<br><input id="sbl-bet" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Outs: <b id="sbl-n">4</b><br><input id="sbl-outs" type="range" min="0" max="25" value="4" style="width:160px"></label>
      <label class="note"><input id="sbl-allin" type="checkbox" checked> All in: a call sees both cards</label>
    </div>
    <div class="pcout" id="sbl-out"></div>
    <div class="note" id="sbl-why"></div></div>`);
  const C2 = n => n * (n - 1) / 2;
  const upd = () => {
    const pot = Math.max(1, +w.querySelector("#sbl-pot").value || 1);
    const bet = Math.max(1, +w.querySelector("#sbl-bet").value || 1);
    const n = +w.querySelector("#sbl-outs").value;
    const allin = w.querySelector("#sbl-allin").checked;
    const eq = allin ? 1 - C2(45 - n) / C2(45) : n / 45;
    const evCall = eq * (pot + 2 * bet) - bet;
    const need = evCall >= 0 ? 0 : 100 * (-evCall) / (pot - evCall);
    const bluff = 100 * bet / (pot + bet);
    w.querySelector("#sbl-n").textContent = n;
    w.querySelector("#sbl-out").textContent = need > 0
      ? `Needs a fold ${need.toFixed(0)}% of the time`
      : "Needs no folds: the bet makes money even when it is always called";
    w.querySelector("#sbl-why").textContent =
      `${n} outs, ${allin ? "two cards to come" : "one card to come"}: ${(100 * eq).toFixed(1)}% when called. ` +
      `If they fold you win ${pot}. If they call: ${(100 * eq).toFixed(1)}% of ${pot + 2 * bet} minus the ${bet} you bet is ${evCall >= 0 ? "+" : ""}${evCall.toFixed(0)} on average. ` +
      `A bluff with no outs at this size needs ${bluff.toFixed(0)}%.`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 6 widget: the turn card explorer. One flop, two face-up hands,
   and every one of the 41 possible turn cards laid out by suit. Tap a
   card to see each hand's exact share of the 40 rivers that follow it.
   The per-card table lives in the lesson block (b.sets[i].table) and is
   regenerated and pinned by scripts/course_verify_m6.py (turn_table(),
   verify_widget_tables()); no evaluator runs in the browser.
   Dispatch line for renderLesson:  else if (b.t === "turnex") app.append(turnexWidget(b)); */
function turnexWidget(b){
  const w = el(`<div class="widget"><h3>Turn card explorer</h3>
    <p class="note" style="margin-top:0">Both hands face up. Tap any of the 41 possible turn cards to see each hand's exact share of the 40 rivers.</p>
    <div id="tx-tabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px"></div>
    <div id="tx-hands"></div>
    <div id="tx-grid"></div>
    <div class="pcout" id="tx-out"></div>
    <div class="note" id="tx-why"></div></div>`);
  const VERB = { blank:"is a blank", pair:"pairs the board", flush:"completes the flush", straight:"completes the straight" };
  const PLURAL = { blank:"blanks", pair:"pair the board", flush:"complete the flush", straight:"complete the straight" };
  const ORDER = "AKQJT98765432";
  const pct = n => { const p = 100 * n / 40; return (p % 1 ? p.toFixed(1) : p) + "%"; };
  function show(m){
    w.querySelector("#tx-hands").innerHTML = cardRow("Flop", b.flop) + cardRow(m.n1, m.h1) + cardRow(m.n2, m.h2);
    const seen = new Set(split(b.flop + m.h1 + m.h2));
    const counts = {};
    for (const c in m.table) counts[m.table[c][0]] = (counts[m.table[c][0]] || 0) + 1;
    const grid = w.querySelector("#tx-grid");
    grid.innerHTML = "";
    for (const s of "shdc") {
      const row = el(`<div style="display:flex;flex-wrap:wrap;gap:4px 0;margin:6px 0"></div>`);
      for (const r of ORDER) {
        const c = r + s;
        if (seen.has(c)) continue;
        const e = el(cardEl(c, "pickable"));
        e.onclick = () => {
          grid.querySelectorAll(".picked").forEach(x => x.classList.remove("picked"));
          e.classList.add("picked");
          const [kind, w1, t, w2] = m.table[c];
          w.querySelector("#tx-out").textContent = `${m.n1} ${pct(w1 + t / 2)} · ${m.n2} ${pct(w2 + t / 2)}`;
          w.querySelector("#tx-why").textContent =
            `The ${c[0]}${SUITS[c[1]]} ${VERB[kind]}. Of the 40 rivers, ${m.n1.toLowerCase()} wins ${w1} and ${m.n2.toLowerCase()} wins ${w2}` +
            (t ? `, ${t} split the pot` : "") + `. ${counts[kind]} of the 41 turn cards ${counts[kind] === 1 ? "does" : "do"} this.`;
        };
        row.append(e);
      }
      grid.append(row);
    }
    const legend = ["blank", "pair", "flush", "straight"].filter(k => counts[k]).map(k => `${counts[k]} ${PLURAL[k]}`).join(", ");
    w.querySelector("#tx-out").textContent = "Tap a turn card";
    w.querySelector("#tx-why").textContent = `Of the 41 turn cards: ${legend}.`;
  }
  const tabs = w.querySelector("#tx-tabs");
  b.sets.forEach((m, i) => {
    const btn = el(`<button class="ghost" style="padding:7px 10px;font-size:13px">${m.n1} v ${m.n2.toLowerCase()}</button>`);
    btn.onclick = () => {
      tabs.querySelectorAll("button").forEach(x => x.classList.remove("sel"));
      btn.classList.add("sel");
      show(m);
    };
    tabs.append(btn);
    if (i === 0) btn.click();
  });
  return w;
}

/* Module 7 widget: the river bluff-catch calculator. Pot and bet give
   the share of the final pot a call puts in (bet / (pot + 2*bet)), which
   on the river is how often the bet must be a bluff for the call to break
   even; value and bluff combination counts give the actual share and the
   chips a call wins or loses per betting combination.
   Dispatch line for renderLesson:
     else if (b.t === "bluffcatch") app.append(bluffcatchWidget());
   Arithmetic pinned by scripts/course_verify_m7.py (pot_odds(), bluff_share()). */
function bluffcatchWidget(){
  const w = el(`<div class="widget"><h3>Bluff-catch calculator</h3>
    <p class="note" style="margin-top:0">Set the pot and the bet, then count the combinations that would bet. Try pot 100, bet 100, value 48 and bluffs 20; then value 39 with the same bluffs.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Pot before the bet<br><input id="bc-pot" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Their bet<br><input id="bc-bet" type="number" min="1" max="100000" value="100"></label>
      <label class="note">Value combinations<br><input id="bc-val" type="number" min="0" max="10000" value="48"></label>
      <label class="note">Bluff combinations<br><input id="bc-blf" type="number" min="0" max="10000" value="20"></label>
    </div>
    <div class="pcout" id="bc-out"></div>
    <div class="note" id="bc-why"></div></div>`);
  const upd = () => {
    const pot = Math.max(1, +w.querySelector("#bc-pot").value || 1);
    const bet = Math.max(1, +w.querySelector("#bc-bet").value || 1);
    const val = Math.max(0, +w.querySelector("#bc-val").value || 0);
    const blf = Math.max(0, +w.querySelector("#bc-blf").value || 0);
    const need = 100 * bet / (pot + 2 * bet);
    const out = w.querySelector("#bc-out"), why = w.querySelector("#bc-why");
    const total = val + blf;
    if (total === 0) {
      out.textContent = `The bet must be a bluff at least ${need.toFixed(1)}% of the time`;
      why.textContent = `Call ${bet} into a final pot of ${pot + 2 * bet}: ${bet} ÷ ${pot + 2 * bet} = ${need.toFixed(1)}%. Add the combinations that would bet to see whether this bet clears it.`;
      return;
    }
    const share = 100 * blf / total;
    const ev = (blf * (pot + bet) - val * bet) / total;
    const verdict = share > need + 1e-9 ? "Call" : share < need - 1e-9 ? "Fold" : "Break even";
    out.textContent = `${verdict}: ${share.toFixed(1)}% of these bets are bluffs, and the call needs ${need.toFixed(1)}%`;
    why.textContent = `Price: ${bet} ÷ (${pot} + 2 × ${bet}) = ${need.toFixed(1)}%. Bluff share: ${blf} of ${total} betting combinations = ${share.toFixed(1)}%. Per call: win ${pot + bet} against ${blf} bluffs, lose ${bet} against ${val} value hands, so ${ev >= 0 ? "+" : ""}${ev.toFixed(1)} chips on average.`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 8 widget: how a one-opponent probability compounds with the
   number of players, next to the multiway pot-odds price. Dispatch line
   for renderLesson:  else if (b.t === "multiway") app.append(multiwayWidget());
   Arithmetic pinned by scripts/course_verify_m8.py (compound(), multiway_price()). */
function multiwayWidget(){
  const w = el(`<div class="widget"><h3>Players in the pot</h3>
    <p class="note" style="margin-top:0">Set how often one opponent has you beaten, then add players. Try 17% (an overpair on Q♦T♦6♠) against 1, 2 and 3 opponents.</p>
    <label class="note">One opponent has you beaten: <b id="mw-p">17</b>%<br><input id="mw-pin" type="range" min="1" max="60" value="17" style="width:100%;max-width:360px"></label>
    <label class="note" style="display:block;margin-top:8px">Opponents in the pot: <b id="mw-n">3</b><br><input id="mw-nin" type="range" min="1" max="5" value="3" style="width:100%;max-width:360px"></label>
    <div class="pcout" id="mw-out"></div>
    <div class="note" id="mw-why"></div></div>`);
  const upd = () => {
    const p = +w.querySelector("#mw-pin").value, n = +w.querySelector("#mw-nin").value;
    const atLeast = k => 100 * (1 - Math.pow(1 - p / 100, k));
    const price = 100 / (n + 2);
    w.querySelector("#mw-p").textContent = p;
    w.querySelector("#mw-n").textContent = n;
    w.querySelector("#mw-out").textContent = `At least one of ${n} has you beaten: ${atLeast(n).toFixed(0)}%`;
    const ladder = [1, 2, 3, 4, 5].map(k => `${k}: ${atLeast(k).toFixed(0)}%`).join(" · ");
    w.querySelector("#mw-why").textContent = `By opponents, ${ladder}. Each player misses ${100 - p}% of the time, and the misses multiply: ${100 - p}% to the power ${n} is ${(100 - atLeast(n)).toFixed(0)}%. A pot-sized bet that the other ${n - 1} opponent${n === 2 ? "" : "s"} ha${n === 2 ? "s" : "ve"} already called costs you ${price.toFixed(0)}% of the final pot${n === 1 ? " (nobody else in: the heads-up 33%)" : ""}.`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 9 widget. Dispatch line for renderLesson:
     else if (b.t === "preflopspr") app.append(preflopSprWidget(b));
   Every figure it prints is the pot-limit arithmetic pinned in
   scripts/course_verify_m9.py (preflop_line): 3.5bb open, 12bb 3-bet in
   position, 11bb 3-bet from the big blind, 37.5bb 4-bet, blinds 0.5 + 1. */
function preflopSprWidget(b){
  const w = el(`<div class="widget"><h3>How the preflop line sets the SPR</h3>
    <p class="note" style="margin-top:0">Effective stack in big blinds, then pick the line. Blinds are 0.5 and 1; every raise is the full pot; the blinds fold when they are not involved. Try 20, 40, 100 and 200.</p>
    <label class="note">Stack (bb)<br><input id="ps-stack" type="number" min="4" max="1000" value="100"></label>
    <div id="ps-lines" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"></div>
    <div class="pcout" id="ps-out"></div>
    <div class="note" id="ps-why"></div></div>`);
  const OPEN = 3.5, TB_IP = 12, TB_BB = 11, FB = 37.5;
  const lines = [
    ["Open, one caller", OPEN, 2 * OPEN + 1.5, "3.5 from each player plus the 1.5 in blinds"],
    ["Open, two callers", OPEN, 3 * OPEN + 1.5, "3.5 from each of three players plus the blinds"],
    ["3-bet in position, called", TB_IP, 2 * TB_IP + 1.5, "the 3-bet is 3 x 3.5 + 1.5 = 12; both players put in 12"],
    ["3-bet from the big blind, called", TB_BB, 2 * TB_BB + 0.5, "the big blind is already in, so the pot 3-bet is 11; both put in 11 and the small blind's 0.5 stays"],
    ["4-bet, called", FB, 2 * FB + 1.5, "the 4-bet is 3 x 12 + 1.5 = 37.5; both players put in 37.5"],
  ];
  const btns = w.querySelector("#ps-lines");
  let cur = 0;
  const upd = () => {
    const st = Math.max(4, +w.querySelector("#ps-stack").value || 4);
    const [name, invest, pot, why] = lines[cur];
    btns.querySelectorAll("button").forEach((x, i) => x.style.borderColor = i === cur ? "#2c9d6b" : "#263445");
    if (invest >= st) {
      w.querySelector("#ps-out").textContent = `${name}: the stack is all in before the flop`;
      w.querySelector("#ps-why").textContent = `A ${invest}bb raise is at least the whole ${st}bb stack, so there is no flop decision to make.`;
      return;
    }
    const behind = st - invest, spr = behind / pot;
    let left = behind, p = pot, k = 0;
    while (left > 0 && k < 6) { const bet = Math.min(p, left); left -= bet; p += 2 * bet; k++; }
    w.querySelector("#ps-out").textContent = `Flop pot ${pot}bb, ${behind}bb behind: SPR ${spr < 10 ? spr.toFixed(1) : Math.round(spr)}`;
    w.querySelector("#ps-why").textContent = `Pot: ${why}. Behind: ${st} minus the ${invest} already in. ${k} pot-sized bet${k === 1 ? "" : "s"} get${k === 1 ? "s" : ""} the rest in.`;
  };
  lines.forEach(([name], i) => {
    const btn = el(`<button class="ghost" style="padding:7px 11px;font-size:13px">${name}</button>`);
    btn.onclick = () => { cur = i; upd(); };
    btns.append(btn);
  });
  w.querySelector("#ps-stack").oninput = upd;
  upd();
  return w;
}

/* Module 10 widget: a flash-card deck. Each card asks for a number, the
   learner commits to a guess, then reveals the answer and a one-line note.
   Block shape: { t:"flash", items:[ { q, a, note, hands:[[label,"AsAh7d2c"], ...] }, ... ] }
   (hands is optional and renders as cards, never as text).
   Dispatch line for renderLesson:  else if (b.t === "flash") app.append(flashWidget(b));
   Every answer on the cards is pinned by scripts/course_verify_m10.py. */
function flashWidget(b){
  const w = el(`<div class="widget"><h3>Guess the number, then reveal</h3>
    <div class="note" id="fc-count" style="margin-bottom:8px"></div>
    <div class="qq" id="fc-q"></div>
    <div id="fc-hands"></div>
    <div id="fc-ans" style="display:none">
      <div class="pcout" id="fc-a"></div>
      <div class="note" id="fc-note"></div>
    </div>
    <div class="navbtns" style="margin-top:10px">
      <button class="ghost" id="fc-reveal">Reveal</button>
      <button class="ghost" id="fc-next" style="display:none">Next card</button>
    </div>
    <div class="note" id="fc-done" style="display:none;margin-top:8px"></div></div>`);
  const items = b.items || [];
  let i = 0, missed = 0;
  const q = w.querySelector("#fc-q"), hands = w.querySelector("#fc-hands"), ans = w.querySelector("#fc-ans");
  const reveal = w.querySelector("#fc-reveal"), next = w.querySelector("#fc-next"), done = w.querySelector("#fc-done");
  const show = () => {
    const it = items[i];
    w.querySelector("#fc-count").textContent = `Card ${i + 1} of ${items.length}`;
    q.textContent = it.q;
    hands.innerHTML = it.hands ? cardRows(it.hands, "qhands") : "";
    w.querySelector("#fc-a").textContent = it.a;
    w.querySelector("#fc-note").textContent = it.note || "";
    ans.style.display = "none";
    reveal.style.display = "";
    next.style.display = "none";
    next.textContent = i + 1 < items.length ? "Next card" : "Start again";
  };
  reveal.onclick = () => { ans.style.display = "block"; reveal.style.display = "none"; next.style.display = ""; };
  next.onclick = () => {
    if (i + 1 < items.length) { i++; show(); return; }
    done.style.display = "block";
    done.textContent = `That is all ${items.length} cards. Run them again until every reveal is a shrug.`;
    i = 0; show();
  };
  if (items.length) show();
  return w;
}

/* Module 12 widget: a bankroll and risk-of-ruin calculator.
   Block shape: { t:"bankroll" }
   Dispatch line for renderLesson:  else if (b.t === "bankroll") app.append(bankrollWidget(b));
   Every figure it prints is the formula pinned in scripts/course_verify_m12.py:
     risk of ruin = exp(-2 x win rate x bankroll / SD^2)
     bankroll for a target risk = SD^2 x ln(1 / target) / (2 x win rate)
   with the win rate and the standard deviation in big blinds per 100 hands
   and the bankroll in big blinds; buy-ins are rounded up. The defaults
   (5 bb/100, SD 140, 50 buy-ins of 100bb) reproduce the lesson's 7.8%,
   59 buy-ins for a 5% risk and 91 for a 1% risk. */
function bankrollWidget(b){
  const w = el(`<div class="widget"><h3>Bankroll and risk of ruin</h3>
    <p class="note" style="margin-top:0">Your own numbers go here: the win rate and standard deviation your tracking software reports, both in big blinds per 100 hands. Published guides put a six-max PLO standard deviation between 120 and 160.</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end">
      <label class="note">Win rate (bb/100)<br><input id="br-wr" type="number" step="0.5" min="-50" max="100" value="5"></label>
      <label class="note">Standard deviation (bb/100)<br><input id="br-sd" type="number" step="5" min="10" max="500" value="140"></label>
      <label class="note">Buy-in (bb)<br><input id="br-bi" type="number" step="10" min="10" max="1000" value="100"></label>
      <label class="note">Bankroll (buy-ins)<br><input id="br-n" type="number" step="5" min="1" max="10000" value="50"></label>
    </div>
    <div class="pcout" id="br-out"></div>
    <div class="note" id="br-why"></div></div>`);
  const fmtPct = (p) => p < 0.05 ? "under 0.1%" : `${p.toFixed(1)}%`;
  const fmtBb = (v) => Math.round(v).toLocaleString("en-GB");
  const upd = () => {
    const wr = +w.querySelector("#br-wr").value || 0;
    const sd = Math.max(10, +w.querySelector("#br-sd").value || 10);
    const bi = Math.max(10, +w.querySelector("#br-bi").value || 10);
    const n = Math.max(1, +w.querySelector("#br-n").value || 1);
    const roll = n * bi;
    if (wr <= 0) {
      w.querySelector("#br-out").textContent = "Risk of ruin: 100%";
      w.querySelector("#br-why").textContent = "With a win rate of zero or less the formula gives certain ruin in the long run: no bankroll is large enough. The bankroll question only has an answer for a winning player.";
      return;
    }
    const risk = 100 * Math.exp(-2 * wr * roll / (sd * sd));
    const need = (t) => sd * sd * Math.log(1 / t) / (2 * wr);
    const n5 = need(0.05), n1 = need(0.01);
    w.querySelector("#br-out").textContent = `Risk of ruin: ${fmtPct(risk)}`;
    w.querySelector("#br-why").textContent =
      `Bankroll ${fmtBb(roll)}bb. Exponent 2 x ${wr} x ${fmtBb(roll)} / ${sd}^2. ` +
      `For a 5% risk you need ${fmtBb(n5)}bb, ${Math.ceil(n5 / bi)} buy-ins; for 1%, ${fmtBb(n1)}bb, ${Math.ceil(n1 / bi)} buy-ins. ` +
      `The formula assumes the win rate holds through every downswing and that you never move down.`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 11 widget: watch an opponent's two-card counts move as your own
   cards come and go.
   Block shape: { t:"rangecount" }
   Dispatch line for renderLesson:  else if (b.t === "rangecount") app.append(rangeCountWidget(b));
   Every count it prints is a closed form pinned in scripts/course_verify_m11.py,
   which brute-forces all palette subsets of up to four cards:
     flush draws C(s,2); nut flush draws s-1, or 0 with the ace of spades dead;
     top set C(k,2); any set C(k,2)+C(n,2)+C(e,2); board two pair k*n + k*e + n*e
   with s, k, n, e the live spades, kings, nines and eights
   (base 11, 3, 3, 3 on the Ks9h8s flop). */
function rangeCountWidget(b){
  const PALETTE = ["As","Qs","5s","Kd","Kc","9d","8c","Ad"];
  const picked = new Set();
  const w = el(`<div class="widget"><h3>Watch the counts move</h3>
    ${cardRow("Flop","Ks9h8s")}
    <div class="note" style="margin-bottom:8px">Tap up to four cards to hold them yourself. The counts are the two-card combinations an opponent can still put together from the cards you cannot see.</div>
    <div id="rc-btns" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"></div>
    <div class="pcout" id="rc-out" style="font-size:15px;line-height:1.9"></div>
    <div class="note" id="rc-why"></div></div>`);
  const nC2 = (n) => n * (n - 1) / 2;
  const upd = () => {
    const has = (c) => picked.has(c);
    const s = 11 - (has("As") ? 1 : 0) - (has("Qs") ? 1 : 0) - (has("5s") ? 1 : 0);
    const k = 3 - (has("Kd") ? 1 : 0) - (has("Kc") ? 1 : 0);
    const n = 3 - (has("9d") ? 1 : 0);
    const e = 3 - (has("8c") ? 1 : 0);
    const rows = [
      ["Flush draws (two spades)", nC2(s)],
      ["Nut flush draws", has("As") ? 0 : s - 1],
      ["Top set (kings)", nC2(k)],
      ["Any set", nC2(k) + nC2(n) + nC2(e)],
      ["Board two pair", k * n + k * e + n * e],
    ];
    w.querySelector("#rc-out").innerHTML = rows.map(([l, v]) => `${l}: <b>${v}</b>`).join("<br>");
    w.querySelector("#rc-why").textContent =
      `Live for him: ${s} spades, ${k} king${k === 1 ? "" : "s"}, ${n} nines, ${e} eights. ` +
      "Only cards that pair the board or carry the spade suit move a count; the ace of diamonds moves nothing.";
  };
  const btns = w.querySelector("#rc-btns");
  PALETTE.forEach((c) => {
    const btn = el(`<button class="ghost" style="padding:6px 8px">${cardEl(c)}</button>`);
    btn.onclick = () => {
      if (picked.has(c)) picked.delete(c);
      else if (picked.size < 4) picked.add(c);
      else return;
      btn.style.borderColor = picked.has(c) ? "#2c9d6b" : "#263445";
      upd();
    };
    btns.append(btn);
  });
  upd();
  return w;
}

/* Module 13 widget: the raise-first-in ladder. Tap a seat to see how
   wide it opens, how many players are still to act, and which hand
   families start opening there.
   Dispatch line for renderLesson:  else if (b.t === "rfi") app.append(rfiWidget());
   The frequencies are SolvePLO's published six-handed 100bb ranges as
   held in data/preflop/rfi_*.json, weighted by combinations and pinned in
   scripts/course_verify_m13.py through scripts/course_preflop_data.py; the
   "players behind" column is arithmetic. The small blind has no limp
   figure: the course's copy of that table records raises and folds only. */
function rfiWidget(){
  const SEATS = [
    { seat:"Under the gun", short:"UTG", pct:17.6, behind:5,
      opens:"Aces, big pairs with broadway side cards, and most suited rundowns, whether double-suited or single-suited.",
      folds:"Rundowns with no suits, most gappy hands without two suits, and low pairs." },
    { seat:"Hijack", short:"HJ", pct:22.3, behind:4,
      opens:"The same, plus more suited aces and more of the big pairs.",
      folds:"Gappy hands and weak pairs." },
    { seat:"Cutoff", short:"CO", pct:30.5, behind:3,
      opens:"Most connected double-suited hands, suited aces, the better one-gappers.",
      folds:"Disconnected hands and low bare pairs." },
    { seat:"Button", short:"BTN", pct:48.6, behind:2,
      opens:"Close to half of everything: any two suits with any connectivity, any ace with a suit.",
      folds:"Four cards that do nothing together." },
    { seat:"Small blind", short:"SB", pct:33.6, behind:1,
      opens:"Strong hands raise, a third of all hands. Whether to limp as well is a judgement call this course makes for itself, not a solver figure.",
      folds:"Most speculative hands: you are out of position to the big blind for every street." },
  ];
  const w = el(`<div class="widget"><h3>How wide each seat opens</h3>
    <p class="note" style="margin-top:0">Tap a seat. The bar is the share of hands raised when nobody has entered the pot.</p>
    <div id="rfi-seats" style="display:flex;gap:6px;flex-wrap:wrap"></div>
    <div id="rfi-bars" style="margin-top:12px"></div>
    <div class="pcout" id="rfi-out"></div>
    <div class="note" id="rfi-why"></div></div>`);
  const seats = w.querySelector("#rfi-seats"), bars = w.querySelector("#rfi-bars");
  let cur = 0;
  const upd = () => {
    seats.querySelectorAll("button").forEach((b, i) => b.style.borderColor = i === cur ? "#2c9d6b" : "#263445");
    bars.innerHTML = "";
    SEATS.forEach((s, i) => {
      const on = i === cur;
      const row = el(`<div style="display:flex;align-items:center;gap:8px;margin:4px 0;opacity:${on ? 1 : 0.45}">
        <span style="width:34px;font-size:12px;color:#8fa3ba">${s.short}</span>
        <span style="flex:1;background:#16202c;border-radius:4px;overflow:hidden;height:14px">
          <span style="display:block;height:100%;width:${s.pct}%;background:${on ? "#2c9d6b" : "#3b4c60"}"></span></span>
        <span style="width:48px;text-align:right;font-size:12px">${s.pct}%</span></div>`);
      bars.append(row);
    });
    const s = SEATS[cur];
    w.querySelector("#rfi-out").textContent =
      `${s.seat}: raises ${s.pct}%${s.limp ? `, limps ${s.limp}%` : ""}, ${s.behind} player${s.behind === 1 ? "" : "s"} still to act`;
    w.querySelector("#rfi-why").textContent = `Opens: ${s.opens} Folds: ${s.folds}`;
  };
  SEATS.forEach((s, i) => {
    const b = el(`<button class="ghost" style="padding:7px 10px;font-size:13px">${s.short}</button>`);
    b.onclick = () => { cur = i; upd(); };
    seats.append(b);
  });
  upd();
  return w;
}

/* Module 14 widget: should these kings get the money in against a 4-bet?
   Every equity below is exact over all 1,086,008 boards with both hands
   face up, and every figure the widget prints is recomputed and pinned in
   scripts/course_verify_m14.py. vsOther is each hand's OWN equity against
   the non-ace part of the range (a double-suited A-K-Q-J; for the rainbow
   kings the suits are moved so no card is in both hands). It used to be
   one figure (61.97, the double-suited kings') for every row.
   Dispatch line for renderLesson:  else if (b.t === "kkfold") app.append(kkFoldWidget()); */
function kkFoldWidget(){
  // exact equity against a pair of aces (AsAd7h2c), and against the non-ace
  // part of a 4-betting range (a double-suited A-K-Q-J: AdKdQcJc, or
  // AcKdQcJd for the rainbow kings, which hold the jack of clubs)
  const KINGS = [
    { name:"Bare kings", cards:"KhKc8s3d", vsAA:25.23, vsOther:50.50 },
    { name:"Kings with a low pair", cards:"KhKc5s5d", vsAA:30.83, vsOther:54.43 },
    { name:"Connected, rainbow", cards:"KsKhQdJc", vsAA:34.22, vsOther:58.09 },
    { name:"Connected, double-suited", cards:"KsKhQsJh", vsAA:43.19, vsOther:61.97 },
    { name:"Middle rundown, double-suited", cards:"KsKhTs9h", vsAA:45.10, vsOther:60.13 },
  ];
  const INVEST = 88, FINAL_POT = 201.5, BREAKEVEN = 100 * INVEST / FINAL_POT;
  const AA_FREQ = 3.008;   // two or more aces: 5,853 of the 194,580 hands they can hold when you hold no ace

  const w = el(`<div class="widget"><h3>Kings against a 4-bet</h3>
    <p class="note" style="margin-top:0">Pick your kings, then set how often this player 4-bets. Stacks 100, you have 12 in, 88 to put in, final pot 201.5, so break-even is ${BREAKEVEN.toFixed(1)}%.</p>
    <div id="kk-hands" style="display:flex;gap:6px;flex-wrap:wrap"></div>
    <div id="kk-cards" style="margin-top:10px"></div>
    <label class="note" style="display:block;margin-top:10px">They 4-bet <b id="kk-f">6.0</b>% of all hands<br><input id="kk-fin" type="range" min="30" max="200" value="60" style="width:100%;max-width:360px"></label>
    <div class="pcout" id="kk-out"></div>
    <div class="note" id="kk-why"></div></div>`);
  const btns = w.querySelector("#kk-hands");
  let cur = 0;
  const upd = () => {
    const k = KINGS[cur];
    const f = +w.querySelector("#kk-fin").value / 10;
    const share = Math.min(1, AA_FREQ / f);                 // aces as a share of their 4-bets
    const eq = share * k.vsAA + (1 - share) * k.vsOther;
    const ev = eq / 100 * FINAL_POT - INVEST;
    // the frequency at which this hand breaks even
    const x = (k.vsOther - BREAKEVEN) / (k.vsOther - k.vsAA);   // break-even ace share
    btns.querySelectorAll("button").forEach((b, i) => b.style.borderColor = i === cur ? "#2c9d6b" : "#263445");
    w.querySelector("#kk-cards").innerHTML = "";
    w.querySelector("#kk-cards").append(el(cardRows([[k.name, k.cards]], "widget cardsblock")));
    w.querySelector("#kk-f").textContent = f.toFixed(1);
    w.querySelector("#kk-out").textContent =
      `${eq.toFixed(1)}% equity, so getting the last 88 in ${ev >= 0 ? "wins" : "loses"} ${Math.abs(ev).toFixed(1)} big blinds`;
    let verdict;
    if (x >= 1) verdict = "This hand never folds: even against a range of pure aces it breaks even or better.";
    else verdict = `This hand breaks even when aces are ${(100 * x).toFixed(0)}% of their range, which is a 4-bet frequency of ${(AA_FREQ / x).toFixed(1)}%. Below that frequency, fold.`;
    w.querySelector("#kk-why").textContent =
      `At a ${f.toFixed(1)}% 4-bet frequency, aces are ${(100 * share).toFixed(0)}% of their range (a pair of aces is ${AA_FREQ}% of the hands they can hold when you have no ace). ` +
      `You have ${k.vsAA}% against the aces and ${k.vsOther}% against the rest (a double-suited ace-king-queen-jack). ` + verdict;
  };
  KINGS.forEach((k, i) => {
    const b = el(`<button class="ghost" style="padding:7px 10px;font-size:13px">${k.name}</button>`);
    b.onclick = () => { cur = i; upd(); };
    btns.append(b);
  });
  w.querySelector("#kk-fin").oninput = upd;
  upd();
  return w;
}

/* Module 17 widget: your rake bill. Every figure is arithmetic on the
   inputs, and the worked example the lesson prints (5% capped at 1bb,
   60 raked hands per 100, average rake 0.8bb, six players, 8bb/100) is
   pinned in scripts/course_verify_m17.py.
   Dispatch line for renderLesson:  else if (b.t === "rake") app.append(rakeWidget()); */
function rakeWidget(){
  const w = el(`<div class="widget"><h3>What the rake costs you</h3>
    <p class="note" style="margin-top:0">Set your game. The bill is what an average player at the table pays; a winning player pays more, because rake comes out of pots and they win more of them.</p>
    <label class="note">Rake <b id="rk-pct">5</b>% of the pot<br><input id="rk-pctin" type="range" min="2" max="7" step="0.5" value="5" style="width:100%;max-width:360px"></label>
    <label class="note" style="display:block;margin-top:8px">Capped at <b id="rk-cap">1</b> big blinds<br><input id="rk-capin" type="range" min="0.5" max="3" step="0.25" value="1" style="width:100%;max-width:360px"></label>
    <label class="note" style="display:block;margin-top:8px">Raked hands per 100: <b id="rk-n">60</b><br><input id="rk-nin" type="range" min="20" max="90" value="60" style="width:100%;max-width:360px"></label>
    <label class="note" style="display:block;margin-top:8px">Average raked pot: <b id="rk-pot">16</b> big blinds<br><input id="rk-potin" type="range" min="6" max="80" value="16" style="width:100%;max-width:360px"></label>
    <label class="note" style="display:block;margin-top:8px">Players at the table: <b id="rk-p">6</b><br><input id="rk-pin" type="range" min="2" max="9" value="6" style="width:100%;max-width:360px"></label>
    <div class="pcout" id="rk-out"></div>
    <div class="note" id="rk-why"></div></div>`);
  const upd = () => {
    const pct = +w.querySelector("#rk-pctin").value,
          cap = +w.querySelector("#rk-capin").value,
          n = +w.querySelector("#rk-nin").value,
          pot = +w.querySelector("#rk-potin").value,
          pl = +w.querySelector("#rk-pin").value;
    w.querySelector("#rk-pct").textContent = pct;
    w.querySelector("#rk-cap").textContent = cap;
    w.querySelector("#rk-n").textContent = n;
    w.querySelector("#rk-pot").textContent = pot;
    w.querySelector("#rk-p").textContent = pl;
    const perPot = Math.min(pct / 100 * pot, cap);
    const table = n * perPot, mine = table / pl;
    const capAt = cap / (pct / 100);
    const capped = pct / 100 * pot >= cap;
    w.querySelector("#rk-out").textContent =
      `You pay about ${mine.toFixed(1)} big blinds per 100 hands`;
    w.querySelector("#rk-why").textContent =
      `Each raked pot pays ${perPot.toFixed(2)}bb (${capped ? "the cap, because " + pct + "% of " + pot + " is " + (pct / 100 * pot).toFixed(2) + ", above the cap" : pct + "% of " + pot}). ` +
      `The cap starts to bite at a pot of ${capAt.toFixed(1)}bb. ` +
      `Across ${n} raked hands the table pays ${table.toFixed(1)}bb per 100, split ${pl} ways. ` +
      `So you must beat the other players by more than ${mine.toFixed(1)}bb per 100 just to break even.`;
  };
  w.querySelectorAll("input").forEach(i => i.oninput = upd);
  upd();
  return w;
}

/* Module 15 widget: the defence floor. Drag a bet size and read off how
   often a bluff has to work and how much of your range cannot fold.
   Every figure is alpha = b/(1+b) and MDF = 1/(1+b), recomputed and
   pinned in scripts/course_verify_m15.py; the same alpha column is the
   break-even bluff table in Module 3.
   Dispatch line for renderLesson:  else if (b.t === "mdf") app.append(mdfWidget()); */
function mdfWidget(){
  const w = el(`<div class="widget"><h3>Bet size, bluff price, defence floor</h3>
    <p class="note" style="margin-top:0">Drag the bet size. The floor is a check on your instincts, not a rule for one hand: it assumes your calling hands have no equity, which on the flop they always do.</p>
    <label class="note">Bet size: <b id="md-lab">67</b>% of the pot<br><input id="md-in" type="range" min="10" max="100" value="67" style="width:100%;max-width:360px"></label>
    <div class="pcout" id="md-out"></div>
    <div class="note" id="md-why"></div></div>`);
  const upd = () => {
    const pct = +w.querySelector("#md-in").value, b = pct / 100;
    const alpha = 100 * b / (1 + b), mdf = 100 / (1 + b);
    w.querySelector("#md-lab").textContent = pct;
    w.querySelector("#md-out").textContent =
      `A bluff must work ${alpha.toFixed(0)}% of the time. You must continue with ${mdf.toFixed(0)}% of your range.`;
    w.querySelector("#md-why").textContent =
      `They risk ${b.toFixed(2)} to win 1, so the bluff breaks even at ${b.toFixed(2)} divided by ${(1 + b).toFixed(2)}, which is ${alpha.toFixed(1)}%. ` +
      `The rest, ${mdf.toFixed(1)}%, is the share of your range that cannot fold if you want to stop them betting any two cards. ` +
      `Folding much more than ${(100 - mdf).toFixed(0)}% of your range to this size is the leak the number is there to catch.`;
  };
  w.querySelector("#md-in").oninput = upd;
  upd();
  return w;
}

function blockersWidget(){
  const w = el(`<div class="widget"><h3>Count villain's nut flush draws</h3>
    ${cardRow("Board", "Kh7h2s")}
    <div class="note" style="margin-bottom:8px">The nut flush draw is the ace of hearts plus another heart. What do you hold?</div>
    <div id="bw-btns" style="display:flex;gap:8px;flex-wrap:wrap"></div>
    <div class="pcout" id="bw-out"></div>
    <div class="note" id="bw-why"></div></div>`);
  const cases = [
    ["No heart", 10, "Eleven hearts are unseen. The ace pairs with each of the other ten: 10 combinations."],
    ["The Ah", 0, "Every nut flush draw needs the ace of hearts, and it is in your hand. Zero combinations: you know something nobody else at the table knows."],
    ["The Qh", 9, "The ace is still out there, but one of its ten partners is in your hand: 9 combinations."],
  ];
  const btns = w.querySelector("#bw-btns");
  cases.forEach(([label, n, why], i) => {
    const btn = el(`<button class="ghost">${label}</button>`);
    btn.onclick = () => {
      btns.querySelectorAll("button").forEach(x => x.classList.remove("sel"));
      btn.classList.add("sel");
      w.querySelector("#bw-out").textContent = `${n} combination${n === 1 ? "" : "s"}`;
      w.querySelector("#bw-why").textContent = why;
    };
    btns.append(btn);
    if (i === 0) btn.click();
  });
  return w;
}

/* anatomy text pinned to plo.preflop_explain._class_block via
   scripts/course_verify_m2.py: do not reword without re-running it */
const ANATOMY = [
  ["KsQsJhTh", "Premium rundown", "Double-suited, a K-high rundown.",
    ["Two flush routes", "Four high connected ranks, the shape that flops wraps to the nut straight"],
    ["Neither suit is ace-high, so its flushes can run into the nut flush"]],
  ["AsAhJsTh", "Premium aces", "Double-suited with the nut (ace) suit, a pair of aces, three ranks that can share a straight.",
    ["Two flush routes and the ace-high one makes the nuts", "A big pair (AA) that flops top set, the set that stacks lower sets", "Three high ranks that work together for straights"],
    []],
  ["AsAh7d2c", "Bare aces", "Rainbow, a pair of aces.",
    ["A big pair (AA) that flops top set, the set that stacks lower sets"],
    ["No suit, so it can never make a flush"]],
  ["9s8s7h6h", "Low rundown", "Double-suited, a low rundown.",
    ["Two flush routes", "Four connected ranks, so it flops wraps"],
    ["Neither suit is ace-high, so its flushes can run into the nut flush", "The ranks are low, so the straights it hits can lose to higher wraps"]],
  ["KsQsJh2h", "The dangler", "Double-suited, three high ranks that work together.",
    ["Two flush routes", "Three high ranks that work together for straights"],
    ["The 2 connects with nothing: a dangler", "Neither suit is ace-high, so its flushes can run into the nut flush"]],
  ["KsKh8s8h", "Double pair", "Double-suited, double-paired (KK and 88).",
    ["Two flush routes", "Two pairs with KK on top, so its best sets are over-sets"],
    ["Neither suit is ace-high, so its flushes can run into the nut flush"]],
  ["Kh7s2d2c", "Junk", "Rainbow, a pair of deuces.",
    [],
    ["No suit, so it can never make a flush", "A low pair (22) whose sets lose to higher sets, the classic way stacks go in behind"]],
];

function anatomyWidget(){
  const w = el(`<div class="widget"><h3>Hand anatomy, seven ways</h3>
    <div id="an-tabs" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px"></div>
    <div id="an-cards"></div>
    <p id="an-class" style="font-weight:600;color:var(--ink)"></p>
    <div id="an-lists"></div></div>`);
  const tabs = w.querySelector("#an-tabs");
  ANATOMY.forEach(([hand, name, cls, plus, minus], i) => {
    const btn = el(`<button class="ghost" style="padding:7px 11px;font-size:13px">${name}</button>`);
    btn.onclick = () => {
      tabs.querySelectorAll("button").forEach(x => x.classList.remove("sel"));
      btn.classList.add("sel");
      w.querySelector("#an-cards").innerHTML = cardRow("", hand);
      w.querySelector("#an-class").textContent = cls;
      w.querySelector("#an-lists").innerHTML =
        plus.map(s => `<div class="note" style="color:var(--good)">+ ${s}</div>`).join("") +
        minus.map(s => `<div class="note" style="color:var(--bad)">&minus; ${s}</div>`).join("");
    };
    tabs.append(btn);
    if (i === 0) btn.click();
  });
  return w;
}

/* ---- keeping the answer in view -------------------------------------
   Scrolling was the weakest part of answering a quiz. Measured on a 390x844
   phone: tapping an option near the bottom of the screen left the verdict
   172px BELOW the fold and the Next button below that, with no scroll at
   all, so the tap looked like it had done nothing. On the last question the
   verdict landed 202px ABOVE the fold instead. Same action, three different
   places to look for the result.

   These two helpers move the page by the smallest amount that puts the
   thing you are waiting for on screen, and do nothing at all when it is
   already there. */
function headRoom(){
  const h = document.querySelector(".sitehead");
  return (h ? h.getBoundingClientRect().height : 0) + 10;
}
function softScrollBy(dy){
  if (Math.abs(dy) < 2) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollBy({ top: dy, behavior: reduce ? "auto" : "smooth" });
}
function keepInView(topEl, bottomEl){
  if (!topEl) return;
  const vh = window.innerHeight, pad = 14, top = headRoom();
  const a = topEl.getBoundingClientRect();
  const bot = (bottomEl || topEl).getBoundingClientRect().bottom;
  if (a.top < top) {
    /* it is above the fold, or tucked under the sticky header */
    softScrollBy(a.top - top);
  } else if (bot > vh - pad) {
    /* below the fold: come down just far enough, but never so far that the
       verdict itself slides up under the header */
    softScrollBy(Math.min(bot - (vh - pad), a.top - top));
  }
}
/* the top of a block, parked just under the header, so that every question
   in a quiz begins in the same place instead of wherever centring put it */
function scrollToTopOf(el){
  if (!el) return;
  softScrollBy(el.getBoundingClientRect().top - headRoom());
}

function quizWidget(lessonId, L, b){
  const w = el(`<div class="quiz"><h3>Check your understanding</h3></div>`);
  /* ONE QUESTION AT A TIME. All five used to render at once, which made the
     quiz the tallest block in the course (1,920px on m0l2) and let a reader
     skim the whole set before answering any of it. */
  const qprog = el(`<div class="qprog" aria-hidden="true">${
    b.qs.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>`);
  w.append(qprog);
  const qEls = [];
  let answered = 0, right = 0;
  const showQ = (i) => {
    if (!qEls[i]) return;
    qEls[i].hidden = false;
    qEls[i].classList.remove("rv-in");
    void qEls[i].offsetWidth;            /* restart the entrance */
    qEls[i].classList.add("rv-in");
    qprog.querySelectorAll("i").forEach((n, j) => n.classList.toggle("on", j <= i));
    /* was block:"center", which parked a short question halfway down the
       screen and a tall one with its text above the fold */
    scrollToTopOf(qEls[i]);
  };
  b.qs.forEach((q, qi) => {
    const qEl = el(`<div${qi ? " hidden" : ""}><div class="qq">${qi+1}. ${q.q}</div></div>`);
    qEls.push(qEl);
    if (q.hole) qEl.append(el(`<div>${cardRow("Your hand", q.hole)}${cardRow("Board", q.board)}</div>`));
    if (q.hands) qEl.append(el(cardRows(q.hands, "qhands")));
    const fb = el(`<div class="fb"></div>`);
    /* the options are drawn in a fresh uniform order every time (optionOrder),
       so neither the position nor the sort order of the numbers carries the
       answer; the right button is remembered here, not marked in the DOM */
    let rightBtn = null;
    optionOrder(q.opts).forEach(oi => {
      const o = q.opts[oi];
      const btn = isHand(o)
        ? el(`<button class="opt opt-cards">${handCards(o)}${q.labels && q.labels[oi] ? `<span class="optlab">${q.labels[oi]}</span>` : ""}</button>`)
        : el(`<button class="opt">${o}</button>`);
      if (oi === q.a) rightBtn = btn;
      btn.onclick = () => {
        if (btn.disabled) return;
        qEl.querySelectorAll(".opt").forEach(x => x.disabled = true);
        const ok = oi === q.a;
        btn.classList.add(ok ? "right" : "wrong");
        if (!ok && rightBtn) rightBtn.classList.add("right");
        fb.className = "fb " + (ok ? "good" : "bad");
        fb.textContent = q.fb[oi];
        answered++; if (ok) right++;
        if (qi + 1 < b.qs.length) {
          const nx = el(`<button class="qnext">Next question &rarr;</button>`);
          nx.onclick = () => { nx.remove(); showQ(qi + 1); };
          fb.after(nx);
          nx.focus({ preventScroll: true });
          /* the verdict and the way onward, together, in one move */
          keepInView(fb, nx);
        } else if (answered === b.qs.length) {
          finish();
          /* the last answer: the verdict first, the score under it. Reading
             why you were wrong matters more than the number. */
          keepInView(fb, scoreEl);
        }
      };
      qEl.append(btn);
    });
    qEl.append(fb);
    w.append(qEl);
  });
  const scoreEl = el(`<div class="score" style="display:none"></div>`);
  w.append(scoreEl);
  function finish(){
    const passed = right >= b.pass;
    scoreEl.style.display = "block";
    scoreEl.innerHTML = `<span class="big">${right} of ${b.qs.length}</span>` + (passed
      ? "Lesson complete."
      : "Worth another read before you move on. The ideas above are the ones the next lesson leans on.");
    scoreEl.style.borderLeft = "3px solid " + (passed ? "var(--good)" : "var(--bad)");
    if (passed) {
      store.mark(lessonId, right);
      const nav = el(`<div class="navbtns"></div>`);
      if (L.next) nav.append(el(`<a class="cta" href="${lessonUrl(L.next)}">Next lesson →</a>`));
      else nav.append(el(`<a class="cta" href="/course">Module complete · back to the course</a>`));
      scoreEl.after(nav);
    } else {
      const nav = el(`<div class="navbtns"></div>`);
      nav.append(el(`<button class="ghost" onclick="location.reload()">Try the quiz again</button>`));
      scoreEl.after(nav);
    }
  }
  return w;
}





/* == blocks-v2 start == */
/* ============================================================================
   Block types added in the 2026-08-30 pass.

   The audit that prompted them: 55% of lessons were built only from
   paragraphs, bullet lists, card rows and a closing quiz, and 69% gave the
   learner nothing to do until that quiz. Every block below is driven from
   lesson data and is meant to be reached for often, not once.
   ========================================================================= */

/* --- decide: a decision drill in the middle of the lesson -----------------
   { t:"decide", title, h, hole, board, pot, stack, seat,
     opts:[{l, ok, fb}], after }                                            */
function decideWidget(b){
  const w = el(`<div class="widget decide"><h3>${b.title || "Your turn"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  const stage = el(`<div class="dstage"></div>`);
  if (b.board) stage.append(el(cardRow("Board", b.board)));
  if (b.hole) stage.append(el(cardRow("You hold", b.hole)));
  w.append(stage);
  if (b.pot || b.stack || b.seat){
    const chips = [];
    if (b.seat) chips.push(`<span class="dchip seatchip">${b.seat}</span>`);
    if (b.pot) chips.push(`<span class="dchip"><i>Pot</i>${b.pot}</span>`);
    if (b.stack) chips.push(`<span class="dchip"><i>Behind</i>${b.stack}</span>`);
    if (b.pot && b.stack){
      const spr = (parseFloat(b.stack) / parseFloat(b.pot));
      if (isFinite(spr)) chips.push(`<span class="dchip"><i>SPR</i>${spr < 10 ? spr.toFixed(1) : Math.round(spr)}</span>`);
    }
    w.append(el(`<div class="dmeta">${chips.join("")}</div>`));
  }
  const acts = el(`<div class="dacts"></div>`);
  const fb = el(`<div class="fb"></div>`);
  const after = b.after ? el(`<div class="dafter">${b.after}</div>`) : null;
  /* drawn in a fresh uniform order, and the right buttons are remembered in
     this closure: nothing in the DOM says which one is right before a click */
  const rightBtns = [];
  optionOrder(b.opts).forEach(oi => {
    const o = b.opts[oi];
    const btn = el(`<button class="dact">${o.l}</button>`);
    if (o.ok) rightBtns.push(btn);
    btn.addEventListener("click", () => {
      [...acts.children].forEach(c => { c.disabled = true; });
      btn.classList.add(o.ok ? "chosen-right" : "chosen-wrong");
      rightBtns.forEach(c => c.classList.add("reveal-right"));
      fb.className = "fb " + (o.ok ? "good" : "bad");
      fb.innerHTML = o.fb;
      if (after) after.classList.add("show");
    });
    acts.append(btn);
  });
  w.append(acts); w.append(fb);
  if (after) w.append(after);
  return w;
}

/* --- tally: type the number, then see it worked through -------------------
   { t:"tally", title, h, hole, board, answer, tol, unit, prefix, worked }   */
function tallyWidget(b){
  const w = el(`<div class="widget tally"><h3>${b.title || "Count it"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  if (b.board) w.append(el(cardRow("Board", b.board)));
  if (b.hole) w.append(el(cardRow("You hold", b.hole)));
  const tol = b.tol == null ? 0 : b.tol;
  const row = el(`<div class="tallyrow">
    <label>${b.prefix || "Your answer"}</label>
    <input type="number" step="any" inputmode="decimal">
    ${b.unit ? `<span class="tunit">${b.unit}</span>` : ""}
    <button class="cta">Check</button></div>`);
  const inp = row.querySelector("input");
  const fb = el(`<div class="fb"></div>`);
  const go = () => {
    const v = parseFloat(inp.value);
    if (isNaN(v)) return;
    const ok = Math.abs(v - b.answer) <= tol + 1e-9;
    fb.className = "fb " + (ok ? "good" : "bad");
    fb.innerHTML = (ok ? "<b>Right.</b> " : `<b>Not quite.</b> It is <b>${b.answer}${b.unit || ""}</b>. `) + (b.worked || "");
    inp.classList.toggle("wrong", !ok);
  };
  row.querySelector("button").addEventListener("click", go);
  inp.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  w.append(row); w.append(fb);
  return w;
}

/* --- whichnuts: tap the hand that is actually best ------------------------
   { t:"whichnuts", title, h, board, hands:[{c, l}], a, fb:[], foot }        */
function whichNutsWidget(b){
  const w = el(`<div class="widget whichnuts"><h3>${b.title || "Which one is the nuts?"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  w.append(el(cardRow("Board", b.board)));
  const grid = el(`<div class="wngrid"></div>`);
  const fb = el(`<div class="fb"></div>`);
  /* tiles in a fresh uniform order; the right tile is remembered, not placed */
  let rightTile = null;
  optionOrder(b.hands).forEach(i => {
    const h = b.hands[i];
    const t = el(`<button class="wntile"><div class="wnc">${handCards(h.c, "sm")}</div>
      <div class="wnl">${h.l || ""}</div></button>`);
    if (i === b.a) rightTile = t;
    t.addEventListener("click", () => {
      [...grid.children].forEach(c => { c.disabled = true; });
      rightTile.classList.add("right");
      if (i !== b.a) t.classList.add("wrong");
      fb.className = "fb " + (i === b.a ? "good" : "bad");
      fb.innerHTML = (b.fb && b.fb[i]) || "";
    });
    grid.append(t);
  });
  w.append(grid); w.append(fb);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));
  return w;
}

/* --- runout: deal the streets and watch the equity move -------------------
   { t:"runout", title, h, a:{l,c}, b:{l,c}, flop, turn, river,
     eq:[[a,b] flop, [a,b] turn, [a,b] river], notes:[3], foot }             */
function runoutWidget(bl){
  const w = el(`<div class="widget runout"><h3>${bl.title || "Run it out"}</h3></div>`);
  if (bl.h) w.append(el(`<p>${bl.h}</p>`));
  const A = bl.a, B = bl.b;
  const seats = el(`<div class="roseats">
    <div class="roseat"><div class="rol">${A.l}</div>${handCards(A.c, "sm")}</div>
    <div class="rovs">v</div>
    <div class="roseat"><div class="rol">${B.l}</div>${handCards(B.c, "sm")}</div></div>`);
  w.append(seats);
  const boardWrap = el(`<div class="roboard"></div>`);
  w.append(boardWrap);
  const bar = el(`<div class="robar"><i class="roa"></i><i class="rob"></i>
    <span class="rova"></span><span class="rovb"></span></div>`);
  w.append(bar);
  const note = el(`<p class="ronote"></p>`);
  w.append(note);
  const btn = el(`<button class="cta robtn"></button>`);
  w.append(btn);
  if (bl.foot) w.append(el(`<p class="wfoot">${bl.foot}</p>`));

  const steps = [
    { cards: bl.flop, label: "the flop" },
    { cards: bl.turn, label: "the turn" },
    { cards: bl.river, label: "the river" },
  ].filter(s => s.cards);
  let at = 0;
  const draw = () => {
    let shown = "";
    for (let i = 0; i <= at; i++) shown += steps[i].cards;
    boardWrap.innerHTML = handCards(shown, "");
    const dealt = boardWrap.querySelectorAll(".pc");
    for (let i = shown.length / 2 - steps[at].cards.length / 2; i < dealt.length; i++)
      dealt[i].classList.add("justdealt");
    const e = bl.eq[at] || [50, 50];
    bar.querySelector(".roa").style.width = e[0] + "%";
    bar.querySelector(".rob").style.width = e[1] + "%";
    bar.querySelector(".rova").textContent = e[0] + "%";
    bar.querySelector(".rovb").textContent = e[1] + "%";
    bar.classList.toggle("settled", at === steps.length - 1);
    note.innerHTML = (bl.notes && bl.notes[at]) || "";
    if (at < steps.length - 1){ btn.textContent = "Deal " + steps[at + 1].label; btn.disabled = false; }
    else { btn.textContent = "Hand over"; btn.disabled = true; }
  };
  btn.addEventListener("click", () => { if (at < steps.length - 1){ at++; draw(); } });
  draw();
  return w;
}

/* --- spectrum: every hand class on one axis, three games at once ----------
   { t:"spectrum", title, h, min, max, unit, axis, foot,
     sets:[{l, tone, pts:[{l, v, cards}]}] }                                 */
function spectrumWidget(b){
  const w = el(`<div class="widget spectrum"><h3>${b.title || "The whole range on one axis"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  const min = b.min, max = b.max, span = max - min;
  const read = el(`<div class="specread"><span class="sempty">Tap any marker to read it.</span></div>`);
  const body = el(`<div class="specbody"></div>`);
  b.sets.forEach((s, si) => {
    const lane = el(`<div class="speclane"><div class="specl">${s.l}</div>
      <div class="spectrack"></div></div>`);
    const track = lane.querySelector(".spectrack");
    s.pts.forEach(p => {
      const x = Math.max(0, Math.min(100, 100 * (p.v - min) / span));
      const dot = el(`<button class="specdot t${si % 3}" style="left:${x}%" aria-label="${p.l}, ${p.v}${b.unit || ""}"></button>`);
      dot.addEventListener("click", () => {
        body.querySelectorAll(".specdot").forEach(d => d.classList.remove("on"));
        dot.classList.add("on");
        read.innerHTML = `<div class="srl">${p.l} <span class="srg">${s.l}</span></div>
          ${p.cards ? `<div class="src">${handCards(p.cards, "sm")}</div>` : ""}
          <div class="srv">${p.v}${b.unit || ""}</div>`;
      });
      track.append(dot);
    });
    body.append(lane);
  });
  w.append(body);
  const ticks = el(`<div class="specaxis"></div>`);
  for (let i = 0; i <= 4; i++)
    ticks.append(el(`<span style="left:${i * 25}%">${Math.round(min + span * i / 4)}${b.unit || ""}</span>`));
  w.append(ticks);
  if (b.axis) w.append(el(`<div class="specaxl">${b.axis}</div>`));
  w.append(read);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));
  return w;
}

/* --- rangemap: the chart Omaha never had ----------------------------------
   Hold'em has a 13x13 grid. Omaha has 270,725 hands and no grid, so the
   chart has to be built on hand SHAPES instead. One row per shape, an
   action per seat, and the measured percentile behind it.
   { t:"rangemap", title, h, cols:[], key:[{k,l}], foot,
     rows:[{l, cards, pct, eq, acts:[], why}] }                              */
function rangeMapWidget(b){
  const w = el(`<div class="widget rangemap"><h3>${b.title || "What to do with it"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  const head = el(`<div class="rmhead"><div class="rmn"></div></div>`);
  b.cols.forEach(c => head.append(el(`<div class="rmc">${c}</div>`)));
  const table = el(`<div class="rmtable"></div>`);
  table.append(head);
  const detail = el(`<div class="rmdetail"><span class="sempty">Tap any row for the numbers behind it.</span></div>`);
  b.rows.forEach(r => {
    const row = el(`<button class="rmrow"><div class="rmn">
      <div class="rmcards">${handCards(r.cards, "xs")}</div>
      <div class="rmlab">${r.l}</div></div></button>`);
    r.acts.forEach(a => row.append(el(`<div class="rmc"><span class="rmact a-${a}">${(b.key.find(k => k.k === a) || {}).s || a}</span></div>`)));
    row.addEventListener("click", () => {
      table.querySelectorAll(".rmrow").forEach(x => x.classList.remove("on"));
      row.classList.add("on");
      detail.innerHTML = `<div class="rmdl">${r.l}</div>
        <div class="rmdc">${handCards(r.cards, "sm")}</div>
        <div class="rmdstat">${r.pct != null ? `<span><i>Top</i>${r.pct}%</span>` : ""}
        ${r.eq != null ? `<span><i>Equity</i>${r.eq}%</span>` : ""}</div>
        <p>${r.why || ""}</p>`;
    });
    table.append(row);
  });
  w.append(table);
  const key = el(`<div class="rmkey"></div>`);
  b.key.forEach(k => key.append(el(`<span><i class="rmact a-${k.k}">${k.s}</i>${k.l}</span>`)));
  w.append(key);
  w.append(detail);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));
  return w;
}

/* --- sizer: move the bet, watch every number that depends on it -----------
   { t:"sizer", title, h, pot, stack, opps, foot }
   opps (default 1): opponents who must all fold. Above 1 the bluff row is
   the chance that all of them fold together, and the last cell is what that
   asks of each one: need ** (1 / opps). river:true drops the SPR cell,
   because no street follows the river.                                     */
function sizerNumbers(pot0, stack0, frac, opps){
  const bet = Math.min(Math.min(pot0, stack0) * frac, stack0);
  const need = bet > 0 ? 100 * bet / (pot0 + bet) : 0;
  const n = opps > 1 ? opps : 1;
  return {
    bet,
    odds: bet > 0 ? 100 * bet / (pot0 + 2 * bet) : 0,
    need,
    each: 100 * Math.pow(need / 100, 1 / n),
    mdf: 100 - need,
    spr: (stack0 - bet) / (pot0 + 2 * bet),
  };
}
function sizerWidget(b){
  const pot0 = b.pot || 20, stack0 = b.stack || 100;
  const w = el(`<div class="widget sizer"><h3>${b.title || "Move the bet"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  const ctl = el(`<div class="szctl">
    <input type="range" min="0" max="100" value="67" step="1">
    <div class="szpre"></div></div>`);
  const rng = ctl.querySelector("input");
  const pre = ctl.querySelector(".szpre");
  // the presets are exact fractions; the slider itself moves in whole percent
  let frac = 2 / 3;
  [["1/3", 1 / 3], ["1/2", 1 / 2], ["2/3", 2 / 3], ["Pot", 1]].forEach(([l, v]) => {
    const p = el(`<button class="szp">${l}</button>`);
    p.addEventListener("click", () => { frac = v; rng.value = Math.round(100 * v); draw(); });
    pre.append(p);
  });
  w.append(ctl);
  const out = el(`<div class="szout"></div>`);
  w.append(out);
  const bar = el(`<div class="szbar"><i class="szp0"></i><i class="szb"></i></div>`);
  w.append(bar);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));

  const opps = b.opps > 1 ? b.opps : 1;
  function draw(){
    const { bet, odds, need, each, mdf, spr } = sizerNumbers(pot0, stack0, frac, opps);
    const cells = opps > 1 ? [
      ["Bet", bet.toFixed(1), "of a " + pot0 + " pot"],
      ["Pot after one call", (pot0 + 2 * bet).toFixed(1), ""],
      ["Price the first caller is laid", odds.toFixed(1) + "%", "equity he needs to call"],
      ["Bluff break-even", need.toFixed(1) + "%", "how often all " + opps + " must fold together"],
      ["Each one must fold", each.toFixed(1) + "%", "per player, all " + opps + " independent"],
      ["SPR after one call", spr > 0 ? spr.toFixed(1) : "0", ""],
    ] : [
      ["Bet", bet.toFixed(1), "of a " + pot0 + " pot"],
      ["Pot after a call", (pot0 + 2 * bet).toFixed(1), ""],
      ["Price he is laid", odds.toFixed(1) + "%", "equity he needs to call"],
      ["Bluff break-even", need.toFixed(1) + "%", "how often he must fold"],
      ["His minimum defence", mdf.toFixed(1) + "%", "how often he must not fold"],
      ["SPR on the next street", spr > 0 ? spr.toFixed(1) : "0", ""],
    ].filter(c => !(b.river && c[0].startsWith("SPR")));
    out.innerHTML = cells.map(c =>
      `<div class="szcell"><div class="szk">${c[0]}</div><div class="szv">${c[1]}</div>
       <div class="szs">${c[2]}</div></div>`).join("");
    const tot = pot0 + 2 * bet;
    bar.querySelector(".szp0").style.width = (100 * pot0 / tot) + "%";
    bar.querySelector(".szb").style.width = (100 * 2 * bet / tot) + "%";
  }
  rng.addEventListener("input", () => { frac = rng.value / 100; draw(); });
  draw();
  return w;
}

/* --- timeline: the whole hand as one track, before the first bet ----------
   { t:"timeline", title, h, nodes:[{s, act, pot, stack, note}], foot }      */
function timelineWidget(b){
  const w = el(`<div class="widget timeline"><h3>${b.title || "The plan, end to end"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));
  const maxPot = Math.max(...b.nodes.map(n => n.pot || 0)) || 1;
  const track = el(`<div class="tltrack"></div>`);
  const detail = el(`<div class="tldetail"><span class="sempty">Tap a street.</span></div>`);
  b.nodes.forEach((n, i) => {
    const node = el(`<button class="tlnode">
      <div class="tlpot" style="height:${Math.max(8, 100 * (n.pot || 0) / maxPot)}%"></div>
      <div class="tls">${n.s}</div>
      <div class="tlv">${n.pot}</div></button>`);
    node.addEventListener("click", () => {
      track.querySelectorAll(".tlnode").forEach(x => x.classList.remove("on"));
      node.classList.add("on");
      const spr = n.stack != null && n.pot ? (n.stack / n.pot) : null;
      detail.innerHTML = `<div class="tldl">${n.s} &middot; ${n.act || ""}</div>
        <div class="tldstat"><span><i>Pot</i>${n.pot}</span>
        ${n.stack != null ? `<span><i>Behind</i>${n.stack}</span>` : ""}
        ${spr != null ? `<span><i>SPR</i>${spr < 10 ? spr.toFixed(1) : Math.round(spr)}</span>` : ""}</div>
        <p>${n.note || ""}</p>`;
    });
    track.append(node);
    if (i < b.nodes.length - 1) track.append(el(`<div class="tlarrow">&rarr;</div>`));
  });
  w.append(track);
  w.append(detail);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));
  return w;
}

/* == blocks-v2 end == */

buildModIndex();







/* == curveplot start == */
/* --- curveplot: the equity distribution of a whole game, drawn ------------
   The canonical Omaha picture and the one this course was missing. Each line
   is the equity of a random hand of that size against one random hand of the
   same size, sorted from worst to best, so the curve IS the game's range.
   Drag anywhere to read the same percentile off all three at once, which is
   the only way to see that the curve flattens rather than shifts.

   { t:"curveplot", title, h, foot,
     series:[{ l, pts:[[percentile, equity], ...] }],
     marks:[{ pct, l }] }                                                   */
function ordinal(n){
  const t = n % 100;
  if (t >= 11 && t <= 13) return n + "th";
  return n + (["th","st","nd","rd"][n % 10] || "th");
}
function curvePlotWidget(b){
  const w = el(`<div class="widget curveplot"><h3>${b.title || "The shape of the game"}</h3></div>`);
  if (b.h) w.append(el(`<p>${b.h}</p>`));

  const W = 640, H = 300, PL = 44, PR = 14, PT = 12, PB = 30;
  const all = b.series.flatMap(s => s.pts.map(p => p[1]));
  const lo = Math.floor(Math.min(...all) / 5) * 5;
  const hi = Math.ceil(Math.max(...all) / 5) * 5;
  const x = p => PL + (W - PL - PR) * p / 100;
  const y = v => PT + (H - PT - PB) * (1 - (v - lo) / (hi - lo));

  /* A drag-to-read chart that only answers a pointer is a chart half the
     readers cannot use. It takes focus, and the arrow keys move the scan
     line, so the same numbers are reachable from the keyboard. */
  const svg = [`<svg viewBox="0 0 ${W} ${H}" class="cpsvg" tabindex="0"
    role="slider" aria-label="Equity distribution for four, five and six card
    Omaha. Left and right arrows move through the percentiles."
    aria-valuemin="0" aria-valuemax="100">`];
  /* grid */
  for (let v = lo; v <= hi; v += 5) {
    svg.push(`<line class="cpgrid" x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}"/>`);
    svg.push(`<text class="cpax" x="${PL - 8}" y="${y(v) + 4}" text-anchor="end">${v}%</text>`);
  }
  for (let p = 0; p <= 100; p += 25) {
    svg.push(`<text class="cpax" x="${x(p)}" y="${H - 8}" text-anchor="middle">${p}%</text>`);
  }
  /* the 50% equity line, which is where a hand stops being a favourite */
  if (lo < 50 && hi > 50)
    svg.push(`<line class="cphalf" x1="${PL}" x2="${W - PR}" y1="${y(50)}" y2="${y(50)}"/>`);
  b.series.forEach((s, i) => {
    const d = s.pts.map((p, k) => `${k ? "L" : "M"}${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join(" ");
    svg.push(`<path class="cpline c${i}" d="${d}"/>`);
  });
  svg.push(`<line class="cpscan" x1="0" x2="0" y1="${PT}" y2="${H - PB}"/>`);
  b.series.forEach((_s, i) => svg.push(`<circle class="cpdot c${i}" r="4" cx="-9" cy="-9"/>`));
  svg.push(`</svg>`);
  const box = el(`<div class="cpwrap">${svg.join("")}</div>`);
  w.append(box);

  const key = el(`<div class="cpkey"></div>`);
  b.series.forEach((s, i) => key.append(el(`<span class="c${i}"><i></i>${s.l}</span>`)));
  w.append(key);

  const read = el(`<div class="cpread" aria-live="polite"></div>`);
  w.append(read);
  if (b.foot) w.append(el(`<p class="wfoot">${b.foot}</p>`));

  const el_svg = box.querySelector("svg");
  const scan = box.querySelector(".cpscan");
  const dots = [...box.querySelectorAll(".cpdot")];

  function at(pct){
    pct = Math.max(0, Math.min(100, pct));
    scan.setAttribute("x1", x(pct)); scan.setAttribute("x2", x(pct));
    const vals = b.series.map((s, i) => {
      /* nearest sampled point; the series are dense so this is exact enough */
      let best = s.pts[0];
      for (const p of s.pts) if (Math.abs(p[0] - pct) < Math.abs(best[0] - pct)) best = p;
      dots[i].setAttribute("cx", x(best[0])); dots[i].setAttribute("cy", y(best[1]));
      return best[1];
    });
    el_svg.setAttribute("aria-valuenow", Math.round(pct));
    el_svg.setAttribute("aria-valuetext",
      ordinal(Math.round(pct)) + " percentile: "
      + b.series.map((s, i) => s.l + " " + vals[i].toFixed(1) + "%").join(", "));
    read.innerHTML =
      `<div class="cprl">A hand at the <b>${ordinal(Math.round(pct))}</b> percentile of its game</div>`
      + `<div class="cprv">` + b.series.map((s, i) =>
        `<span class="c${i}"><i>${s.l}</i>${vals[i].toFixed(1)}%</span>`).join("") + `</div>`
      + (vals.length > 1
        ? `<div class="cprg">Spread across the three: <b>${(Math.max(...vals) - Math.min(...vals)).toFixed(1)}</b> points</div>`
        : "");
  }
  const move = ev => {
    const r = el_svg.getBoundingClientRect();
    const px = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width * W;
    cur = Math.max(0, Math.min(100, (px - PL) / (W - PL - PR) * 100));
    at(cur);
  };
  let cur = b.start == null ? 90 : b.start;
  el_svg.addEventListener("keydown", (ev) => {
    const step = ev.shiftKey ? 10 : 1;
    let next = cur;
    if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") next = cur - step;
    else if (ev.key === "ArrowRight" || ev.key === "ArrowUp") next = cur + step;
    else if (ev.key === "Home") next = 0;
    else if (ev.key === "End") next = 100;
    else return;
    ev.preventDefault();
    cur = Math.max(0, Math.min(100, next));
    at(cur);
  });
  el_svg.addEventListener("pointermove", move);
  el_svg.addEventListener("pointerdown", move);
  el_svg.addEventListener("touchmove", ev => { ev.preventDefault(); move(ev); }, { passive: false });
  at(b.start == null ? 90 : b.start);
  return w;
}

/* == curveplot end == */

/* ---------- one lesson at a time ----------
   The server sends this script without the lesson text (app.py,
   _lite_course_js): LESSONS keeps every lesson's title, module and next
   link, the page carries its own lesson inline, and any other lesson is
   fetched as the reader moves to it. In this file as written every lesson
   is present and loadLesson never runs. */
const _lessonWait = {};
function loadLesson(id){
  if (_lessonWait[id]) return;
  _lessonWait[id] = true;
  fetch("/course/_lesson/" + id + ".json?v=" + encodeURIComponent(window.__OS_LV || ""))
    .then(r => { if (!r.ok) throw new Error("lesson " + r.status); return r.json(); })
    .then(b => { LESSONS[id].blocks = b; delete _lessonWait[id]; route(); })
    .catch(() => {
      delete _lessonWait[id];
      /* a full load always carries its own lesson; try that once, and never
         loop if even that comes back without it */
      let tried = "";
      try { tried = sessionStorage.osLessonReload || ""; sessionStorage.osLessonReload = id; } catch (e) {}
      if (tried !== id) { location.reload(); return; }
      const app = document.getElementById("app");
      if (app) app.innerHTML = `<p class="lede">This lesson did not load. Check the
        connection and <a href="${location.pathname}">try again</a>.</p>`;
    });
}

function route(){
  // real paths (/course/<slug>) are the canonical routes; old #m0l1
  // hashes redirect so early links keep working
  const h = (location.hash || "").replace("#", "");
  if (LESSONS[h]) { location.replace(lessonUrl(h)); return; }
  const m = location.pathname.match(/^\/course\/([a-z0-9-]+)/);
  const id = m ? SLUGS[m[1]] : null;
  /* the lesson text is not here yet: fetch it, keep what is on screen */
  if (id && LESSONS[id] && !LESSONS[id].blocks) { loadLesson(id); return; }
  /* app.py injects the lesson's text as a static #seo block so search engines
     see real content without running this script; once we have rendered the
     interactive version, the duplicate goes. */
  const seo = document.getElementById("seo");
  if (seo) seo.remove();
  if (id) {
    renderLesson(id);
    try { sessionStorage.removeItem("osLessonReload"); } catch (e) {}
    if (window.osGate) osGate.check();
  }
  else renderHome();
  window.scrollTo(0, 0);
}
/* ---------- theme toggle ---------- */
(function(){
  /* Three states, not two. The old toggle only swapped light and dark, so
     once you had touched it there was no way back to "follow whatever my
     machine is set to" short of clearing site data. Auto is the default
     and is now reachable again: light -> dark -> auto. */
  const btn = document.getElementById("theme-toggle");
  if (!btn) return;
  const root = document.documentElement;
  const ORDER = ["light", "dark", "auto"];
  const ICON = { light: "&#9789;", dark: "&#9788;", auto: "&#9681;" };
  const LABEL = {
    light: "Light theme. Click for dark.",
    dark: "Dark theme. Click to follow your system.",
    auto: "Following your system. Click for light."
  };
  const saved = () => {
    try {
      const v = localStorage.getItem("osCourseTheme");
      return (v === "dark" || v === "light") ? v : "auto";
    } catch (e) { return "auto"; }
  };
  const paint = () => {
    const st = saved();
    btn.innerHTML = ICON[st];
    btn.setAttribute("title", LABEL[st]);
    btn.setAttribute("aria-label", LABEL[st]);
  };
  btn.onclick = () => {
    const next = ORDER[(ORDER.indexOf(saved()) + 1) % ORDER.length];
    try {
      if (next === "auto") localStorage.removeItem("osCourseTheme");
      else localStorage.setItem("osCourseTheme", next);
    } catch (e) {}
    if (next === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", next);
    paint();
  };
  paint();
})();


/* ====================== instant navigation ==============================
   A lesson link used to cost a full document load of a 1,018KB page:
   203-427ms measured, to read a different key out of an object the browser
   already had. Same-document navigation instead, with a View Transition
   where the browser has one.
   ==================================================================== */
(function instantNav(){
  const isCourse = (href) => /^\/course(\/|$|\?|#)/.test(href || "");

  function go(href){
    const swap = () => {
      history.pushState({}, "", href);
      if (typeof glossClose === "function") glossClose();
      route();
    };
    const still = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && document.startViewTransition) document.startViewTransition(swap);
    else swap();
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
    if (a.origin && a.origin !== location.origin) return;
    const href = a.getAttribute("href");
    if (!isCourse(href)) return;          /* the trainer is a real page load */
    e.preventDefault();
    if (href === location.pathname) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    go(href);
  });

  window.addEventListener("popstate", () => {
    const still = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof glossClose === "function") glossClose();
    if (!still && document.startViewTransition) document.startViewTransition(route);
    else route();
  });
})();

window.addEventListener("hashchange", route);
route();

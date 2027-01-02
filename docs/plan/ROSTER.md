# Players and balls

<a id="players"></a>
## Players
All ten are bowlers. No jobs, no home country, no stories. Names, style, hand and release numbers stay as in `shared/data.js`; `fill`, `k`, `from`, `lv` and `d` go away.

Shown on screen: name, style, hand, speed (km/h), RPM. Not shown: axis rotation, tilt, difficulty, any description. People should find those out by throwing.

| Player | Style | Weight | Type | Outfit and look |
| --- | --- | --- | --- | --- |
| 톰 | 스트레이트 | 14 lb | club veteran | navy collared jersey, red side stripe, black trousers |
| 제임스 | 클래식 (아대) | 15 lb | senior tour | white and burgundy collared jersey, wrist support |
| 빅터 | 파워 스트로커, left | 16 lb | works team | black and red jersey, short beard |
| 에마 | 트위너, left | 14 lb | national team level | white and blue jersey, bob, glasses |
| 그레이스 | 백업 | 14 lb | university team | green jersey, red hair tied back |
| 오토 | 스피너 (UFO) | 12 lb | former club champion | two-tone retro bowling shirt, white moustache |
| 라이언 | 투핸드 | 15 lb | tour rookie | teal gradient jersey, short blond hair |
| 클로이 | 투핸드 옆회전, left | 14 lb | former youth team | purple and black jersey, hair up |
| 맥스 | 털어치기 크랭커 | 15 lb | veteran tour pro | black jersey with flames, arm tattoos |
| 타일러 | 덤리스 | 15 lb | league winner | orange and grey zip jersey, short hair, no beanie |
| 소피아 | 스피드 스트로커 | 14 lb | - | tall and slim, long brown hair tied high, coral and white diagonal jersey, white trousers |
| 헨리 | 소프트 크랭커 | 15 lb | - | big body with a round belly, short brown beard, sky-blue shirt with white flowers, beige trousers |
| 마야 | 투핸드 컨트롤, left | 14 lb | - | brown skin, short curly hair with a yellow headband, yellow jersey with navy lightning, navy trousers |
| 레오 | 풀롤러 | 15 lb | - | about 55, grey hair combed back, short grey beard, cream shirt with brown diamonds, brown trousers |
| 루시 | 파워 롤러, left | 14 lb | - | short and sturdy, black bob with fringe, pink and black checked jersey, black trousers, pink shoes |

All wear bowling shoes. Outfits carry no real team or maker marks. Weight is applied automatically and never shown. Otto moves from 11 to 12 lb because some balls start at 12. The character pipeline is in `tools/characters/`; use the supplied ready models and portraits for S4.4.

<a id="balls"></a>
## Balls
Tier names on screen: 하드볼, 우레탄, 엔트리, 미드 퍼포먼스, 어퍼 미드 퍼포먼스, 하이 퍼포먼스. A tier is behaviour, not quality; all balls are open from the start.

| Tier | Ball | Cover | RG / diff at 15 lb | Mass bias | Character to aim for |
| --- | --- | --- | --- | --- | --- |
| 하드볼 | Brunswick T Zone | polyester | 2.70 / .019 | none | almost straight |
| 하드볼 | Storm Ice | polyester | 2.69 / .006 | none | straightest |
| 우레탄 | Hammer Black Pearl Urethane | urethane pearl | 2.65 / .015 | none | early, smooth, small |
| 우레탄 | Hammer Purple Pearl Urethane | urethane pearl | 2.65 / .015 | none | a little more than Black Pearl |
| 엔트리 | Storm Tropical Surge | pearl | 2.58 / .024 | none | long, then a little |
| 엔트리 | Brunswick Rhino | pearl | 2.524 / .030 | none | even, small |
| 미드 퍼포먼스 | Hammer Arctic Vibe | hybrid (HK22 - CT Max) | 2.510 / .042 | none | the reference ball |
| 미드 퍼포먼스 | Hammer Hammerhead | solid | 2.481 / .048 | none | early and smooth |
| 어퍼 미드 퍼포먼스 | Bionic (Storm) | hybrid (NRG Hybrid Reactive) | 2.47 / .050 | none (symmetric core) | long, clear turn |
| 어퍼 미드 퍼포먼스 | Storm Phaze II | solid | 2.48 / .051 | none | strong through oil |
| 하이 퍼포먼스 | Storm Ion Max Pearl | pearl | 2.47 / .055 | .014 | sharpest at the end |
| 하이 퍼포먼스 | Hammer Black Widow Toxin | Toxin Hybrid design; original simulation values retained | 2.50 / .058 | .016 | earliest and largest |
| 하드볼 | Storm Lightning Storm Clear | clear polyester | 2.69 / .006 | none | same straight path as Ice |
| 우레탄 | Hammer Black Widow Urethane Pink Pearl | urethane pearl | 2.500 / .058 | .016 | early, smooth, more hook than Purple Pearl |
| 미드 퍼포먼스 | Brunswick Danger Zone Purple Ice | pearl reactive | 2.501 / .048 | none | long, then angular |
| 어퍼 미드 퍼포먼스 | Storm Hy-Road Pearl | pearl reactive | 2.57 / .046 | none | long and strong |
| 하이 퍼포먼스 | Storm Equinox | pearl reactive | 2.48 / .054 | .018 | long and sharply angular |

The original twelve have published RG/differential at 15 lb (S2 research pass, 2026-12-29). The five additions retain their original indices 12–16. Their `muO`, `muD`, and `lat` are estimated gameplay values, not manufacturer measurements: Lightning .030/.0506/.15 (identical to Ice), Black Widow Pink .030/.200/1.15, Danger Zone Purple Ice .025/.211/1.12, Hy-Road Pearl .026/.221/1.13, Equinox .021/.230/1.30. Lightning's other weight rows are estimates copied from Ice. Black Widow Pink, Danger Zone Purple Ice, Hy-Road Pearl and Equinox weight rows are sourced from the official pages or technical sheet below. The current shared `ballSpec` uses a 15 lb mass-bias value scaled by differential for other weights; the published per-weight mass-bias values are stored as the third entry of each new asymmetric weight row but that simulation remains an estimate.

New sources: [Black Widow Urethane](https://hammerbowling.com/products/black-widow-urethane), [Danger Zone Purple Ice](https://brunswickbowling.com/products/balls/current/danger-zone-purple-ice), [Hy-Road Pearl technical sheet](https://www.stormbowling.com/medias/8s_en_Hy-RoadPearl_2018.pdf), [Equinox](https://www.stormbowling.com/storm-equinox-bowling-ball). The supplied [Lightning Storm page](https://www.stormbowling.com/storm-lightning-storm-clear-bowling-ball) returned 404 in this pass; its 15 lb specification follows the owner's supplied figures.

Sources: [Storm Ice - BowlerX](https://www.bowlerx.com/storm-ice-storm-black-white-gold-bowling-ball/), [Hammer Black Pearl Urethane - bowlingthismonth](https://www.bowlingthismonth.com/bowling-ball-review/hammer-black-pearl-urethane/), [Hammer Arctic Vibe - carrydown](https://www.carrydown.com/balls/hammer-arctic-vibe/), [Storm Bionic - bowling.com](https://www.bowling.com/knowledge-hub/bowling-balls/ball-reviews/ball-review-storm-bionic), [Brunswick T Zone - bowlingindex](https://www.bowlingindex.com/brunswick-t-zone-deep-space.html).

S2.4 data provenance: the 15 lb RG/differential and the two asymmetric mass-bias values in the table above use these product sources, in ball order: [T Zone](https://www.bowlingindex.com/brunswick-t-zone-deep-space.html), [Ice](https://www.bowlerx.com/storm-ice-storm-black-white-gold-bowling-ball/), [Black Pearl Urethane](https://www.bowlingthismonth.com/bowling-ball-review/hammer-black-pearl-urethane/), [Purple Pearl Urethane](https://hammerbowling.com/products/purple-pearl-urethane), [Tropical Surge](https://www.stormbowling.com/storm-tropical-surge-bowling-ball-black-blue-pink), [Rhino](https://brunswickbowling.com/products/balls/current/rhino-red-black-gold-pearl), [Arctic Vibe](https://www.carrydown.com/balls/hammer-arctic-vibe/), [Hammerhead](https://www.bowwwl.com/bowling-ball-database/hammer), [Bionic](https://www.bowling.com/knowledge-hub/bowling-balls/ball-reviews/ball-review-storm-bionic), [Phaze II](https://www.stormbowling.com/storm-phaze-ii-bowling-ball), [Ion Max Pearl](https://www.stormbowling.com/storm-ion-max-pearl-bowling-ball), [Black Widow Toxin](https://www.bowwwl.com/bowling-ball-database/hammer/black-widow-toxin). The Hammerhead directory link and Purple Pearl-specific weight rows still need direct product tables; treat those weight rows as estimated.

The 12/14/16 lb RG and differential rows in `BALLS[].w` are **sourced only** for Black Pearl Urethane, Tropical Surge (12/14), Rhino, Hammerhead and Phaze II as listed below. Every other 12/14/16 lb row is **estimated** from the 15 lb entry: RG increases by .025 per pound below 15 and decreases by .010 at 16; differential is multiplied by `1-.08*(15-lb)` below 15 and by 1.04 at 16, rounded to .001. Purple Pearl's rows use that estimate, not the Black Pearl-specific table. At non-15 lb weights, asymmetric mass bias is **estimated** in proportion to differential. All cover friction (`muO`, `muD`) and lateral response (`lat`) are **estimated gameplay values**, tuned to separate hook and breakpoint; manufacturers do not publish these simulation coefficients. Player masses use the owner-approved weights above and 0.45359237 kg/lb.

Known per-weight variation (RG/diff), from the same sources as above or the earlier pass:
- Hammer Black Pearl Urethane: 16 lb 2.610/.030, 15 lb 2.650/.015, 14 lb 2.680/.013, 13 lb 2.631/.020, 12 lb 2.628/.026 (same core/diff pattern used for Purple Pearl Urethane, estimated, since Storm/Hammer urethane pearls from the same era commonly share a weight-block family - mark as estimated until a Purple Pearl-specific source is found).
- Storm Tropical Surge: 14 lb 2.60/.025, 12 lb 2.64/.020 (existing source).
- Brunswick Rhino: 16 lb 2.511/.030, 14 lb 2.540/.030, 12 lb 2.579/.030 (existing source).
- Storm Phaze II: 16 lb 2.48/.051, 14 lb 2.53/.050, 12 lb 2.65/.035 (existing source).
- Hammer Hammerhead: 16 lb 2.500/.039, 14 lb 2.510/.048, 12 lb 2.608/.040 (existing source).
- Remaining balls (T Zone, Ice, Arctic Vibe, Bionic, Ion Max Pearl, Black Widow Toxin): only the 15 lb spec was found in this pass; per-weight tables are not yet sourced. S2.4 should either find them or use the same "RG rises, differential falls as weight drops" pattern seen in the sourced balls above as an estimated approximation, marked as such.

Weights change the numbers. Known examples, RG / diff: Tropical Surge 14 lb 2.60/.025, 12 lb 2.64/.020; Rhino 16 lb 2.511/.030, 14 lb 2.540/.030, 12 lb 2.579/.030; Phaze II 16 lb 2.48/.051, 14 lb 2.53/.050, 12 lb 2.65/.035; Hammerhead 16 lb 2.500/.039, 14 lb 2.510/.048, 12 lb 2.608/.040.

The surface stays as shipped. No polishing or sanding, no visible oil ring on the ball.

<a id="designs"></a>
## Ball designs
On 2026-12-29 the owner said that he met the contacts of all three makers in person and that they allow the names and designs in this hobby project.
The makers permit these ball designs. Use the maker's own page first. Open the page, take the front picture in the largest size offered (Storm pages list it as "Ball Image" under Downloads), and check that name, colour and cover fit the table. Do not guess file addresses and do not take a look-alike.

| Ball | Colour to use | Page |
| --- | --- | --- |
| Brunswick T Zone | Indigo Swirl | https://brunswickbowling.com/products/balls/current/tzone-indigo-swirl |
| Storm Ice | Ice Storm Black/White/Gold | https://www.stormbowling.com/products/equipment/bowling-balls/bbpvwg-ice-storm-black-white-gold |
| Hammer Black Pearl Urethane | only one | https://hammerbowling.com/products/black-pearl-urethane |
| Hammer Purple Pearl Urethane | the original, not the 78D | https://hammerbowling.com/products/purple-pearl-urethane |
| Storm Tropical Surge | Black/Blue/Pink pearl | https://www.stormbowling.com/storm-tropical-surge-bowling-ball-black-blue-pink |
| Brunswick Rhino | Red/Black/Gold Pearl | https://brunswickbowling.com/products/balls/current/rhino-red-black-gold-pearl |
| Hammer Arctic Vibe | only one | https://hammerbowling.com/products/arctic-vibe |
| Hammer Hammerhead | the solid, not Hammerhead Pearl | not confirmed: look on hammerbowling.com, then https://www.bowwwl.com/bowling-ball-database/hammer |
| Storm Bionic | only one | https://www.stormbowling.com/storm-bionic-bowling-ball |
| Storm Phaze II | the solid, not the Pearl | https://www.stormbowling.com/storm-phaze-ii-bowling-ball |
| Storm Ion Max Pearl | only one | https://www.stormbowling.com/storm-ion-max-pearl-bowling-ball |
| Hammer Black Widow Toxin | Korean Toxin Hybrid: dark red, violet-blue and black, yellow spider and words; owner-supplied front photo | https://boko.co.kr/product/%ED%96%84%EB%A8%B8-%EB%B8%94%EB%9E%99%EC%9C%84%EB%8F%84%EC%9A%B0-%ED%86%A1%EC%8B%A0-%ED%95%98%EC%9D%B4%EB%B8%8C%EB%A6%AC%EB%93%9C-%EB%B3%BC%EB%A7%81%EA%B3%B5-%EC%86%8C%ED%94%84%ED%8A%B8%EB%B3%BC-%EB%B9%84%EB%8C%80%EC%B9%AD/1275/ |
| Storm Lightning Storm Clear | clear; official product page returned 404, use plain colour for now | https://www.stormbowling.com/storm-lightning-storm-clear-bowling-ball |
| Hammer Black Widow Urethane Pink Pearl | pink pearl, white spider logo | https://hammerbowling.com/products/black-widow-urethane |
| Brunswick Danger Zone Purple Ice | purple ice, red/white logo | https://brunswickbowling.com/products/balls/current/danger-zone-purple-ice |
| Storm Hy-Road Pearl | blue/purple; official technical PDF only, use plain colour until a front image is available | https://www.stormbowling.com/medias/8s_en_Hy-RoadPearl_2018.pdf |
| Storm Equinox | gold/deep violet/chromium | https://www.stormbowling.com/storm-equinox-bowling-ball |

If a site refuses the download, do not work around it. Say which ball is missing and give the owner the page, so he can save the picture into `Downloads/hookline-balls`.

## Use
- Files stay in the git-ignored `client/public/balls/` and reach the server only with the deploy. Check with `git check-ignore` and `git status` before each commit. Never commit a picture, also not inside a test capture: a capture for the repository uses the plain-colour balls.
- One front picture covers half a ball. Cut it to the circle, even out the studio highlight and the shading, and project it flat onto the front half and once more onto the back half, with a soft seam of about 10 degrees. Do not draw or generate logos or patterns.
- Turn the ball so the logo is not hidden by the finger holes. The holes in the game stay where they are.
- 1024 px at most, WebP, 1.5 MB for all twelve together. A missing picture falls back to plain colours without an error.
- List the source page of every picture in `docs/plan/BALL-CREDITS.md`.

Accept: the twelve balls side by side next to the makers' pictures, at rest and in four rolling positions, sent to the owner and not committed.

The twelve balls and their physics come with S2.4. Collecting and preparing the pictures can be done before that.

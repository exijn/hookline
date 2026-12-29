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

All wear bowling shoes. Outfits carry no real team or maker marks. Weight is applied automatically and never shown. Otto moves from 11 to 12 lb because some balls start at 12. The character pipeline is in `handoff/character-pipeline`.

<a id="balls"></a>
## Balls
Tier names on screen: 하드볼, 우레탄, 엔트리, 미드 퍼포먼스, 어퍼 미드 퍼포먼스, 하이 퍼포먼스. A tier is behaviour, not quality; all balls are open from the start.

| Tier | Ball | Cover | RG / diff at 15 lb | Mass bias | Character to aim for |
| --- | --- | --- | --- | --- | --- |
| 하드볼 | Brunswick T Zone | polyester | verify | none | almost straight |
| 하드볼 | Storm Ice | polyester | verify | none | straightest |
| 우레탄 | Hammer Black Pearl Urethane | urethane pearl | verify | none | early, smooth, small |
| 우레탄 | Hammer Purple Pearl Urethane | urethane pearl | 2.65 / .015 | none | a little more than Black Pearl |
| 엔트리 | Storm Tropical Surge | pearl | 2.58 / .024 | none | long, then a little |
| 엔트리 | Brunswick Rhino | pearl | 2.524 / .030 | none | even, small |
| 미드 퍼포먼스 | Hammer Arctic Vibe | verify | verify | none | the reference ball |
| 미드 퍼포먼스 | Hammer Hammerhead | solid | 2.481 / .048 | none | early and smooth |
| 어퍼 미드 퍼포먼스 | Bionic | verify | verify | verify | long, clear turn |
| 어퍼 미드 퍼포먼스 | Storm Phaze II | solid | 2.48 / .051 | none | strong through oil |
| 하이 퍼포먼스 | Storm Ion Max Pearl | pearl | 2.47 / .055 | .014 | sharpest at the end |
| 하이 퍼포먼스 | Hammer Black Widow Toxin | solid | 2.50 / .058 | .016 | earliest and largest |

"verify" means the planning session has no source at hand: find the maker's page, write the numbers and the link here. If no source exists, mark it estimated. Friction values are not published; choose them to get the character in the last column and say so.

Weights change the numbers. Known examples, RG / diff: Tropical Surge 14 lb 2.60/.025, 12 lb 2.64/.020; Rhino 16 lb 2.511/.030, 14 lb 2.540/.030, 12 lb 2.579/.030; Phaze II 16 lb 2.48/.051, 14 lb 2.53/.050, 12 lb 2.65/.035; Hammerhead 16 lb 2.500/.039, 14 lb 2.510/.048, 12 lb 2.608/.040.

The surface stays as shipped. No polishing or sanding, no visible oil ring on the ball.

<a id="designs"></a>
## Ball designs
On 2026-12-29 the owner said that he met the contacts of all three makers in person and that they allow the names and designs in this hobby project.
- Use the image files the owner puts into `Downloads/hookline-balls`. Do not draw or generate copies of logos or patterns.
- Keep them in a git-ignored folder (`client/public/balls/`) and send them only with the deploy. This repository is public.
- A ball without a file gets a plain colour of our own. The build and all tests pass without any file.

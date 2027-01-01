# Game elements

<a id="moments"></a>
## Moments
- **Deciding frames.** Removed (UI.30/UI.34, owner's decision) - the shared/rules.js#clutchLine line before a throw in the last two frames and the band that dimmed around it are gone from the live game.
- **Streak.** Screen 37. From the second strike in a row, the lane neon fills towards the pins; it goes out when the streak ends.
- **Split.** Name the pins left. Converting it gets the strike celebration.

<a id="challenge"></a>
## Bowler challenge
Screen 38. Beat the roster one after another, in roster order (PPL.1: 15 opponents since the five new bowlers, was ten). Each brings his own balls, a CPU level and one of the ten real oil patterns (PHYSICS.md#oil) - patterns repeat for the five new slots since there are only ten sourced patterns, so one answer does not always work twice as it used to with exactly ten opponents. A win earns a stamp. No stats, no unlocks of balls.

<a id="spares"></a>
## Spare challenge
Screen 39. Single pins (10, 7), then pairs, then washouts and splits. Three tries each. Fresh lane every time, so it trains aiming only. A script proves that every stage can be made by every player with 2 allowed balls.

<a id="records"></a>
## Result page and records
Screen 40. Offline records include strike, spare and pocket rate, best score, average, records against each nickname and challenge stamps. They use browser storage where available.

Online, the account ID is the name. The server stores the account holder’s wins, losses and best score under the rules in ACCOUNTS.md.

<a id="later"></a>
## Later
Four short reactions that can be sent only during the opponent's turn. Nice to have; drop it if time is short.

Best shot of the match and results per ball were built (S6.1) and then removed completely (UI.34, owner's decision) - nothing replaces the end-screen recap line; 내 기록 (score, wins, strike/spare/pocket rate) is unaffected.

<a id="cpu"></a>
## Random CPU opponent (UI.5)
- The player never picks the CPU bowler. When the match starts, draw uniformly from the nine players he did not pick. `pick[1] = 8` as a fixed opponent goes away.
- 다시 하기 draws again and never repeats the last opponent. Pause and resume keep him.
- Screen 18: the row of nine runs for about 1.2 s, stops on the drawn player, his portrait replaces the "?". Space or a click skips. Load his model behind it; if it is late, stay on this screen, never show an empty lane. With reduced motion, show the result at once.
- `Math.random` is fine here: it is not physics. Keep it out of `shared/`, and let tests set the draw.
- The level (쉬움, 보통, 어려움) decides the strength, not the bowler. Now: run the simulation for all ten CPU bowlers on every level and put the averages in the report. Do not tune now. S2.7 accept: on each level every one of the ten averages within 10 pins of that level's target.

Accept: 900 draws give each of the nine between 70 and 130 and never the player himself; 100 rematches have no repeat.

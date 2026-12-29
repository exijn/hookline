# Game elements

<a id="moments"></a>
## Moments
- **Deciding frames.** In the last two frames, one line before the throw when it is true: 스트라이크면 역전, 스페어면 승리, 8핀이면 동점. Computed by trying every result with the shared scoring code. The surrounding lights go down a little.
- **Streak.** From the second strike in a row, the lane neon fills towards the pins; it goes out when the streak ends.
- **Split.** Name the pins left. Converting it gets the strike celebration.

<a id="challenge"></a>
## Ten-bowler challenge
Beat the ten players one after another. Each brings his own balls, a CPU level and one of the ten real oil patterns (PHYSICS.md#oil) - one opponent per pattern - so one answer never works twice. A win earns a stamp. No stats, no unlocks of balls.

<a id="spares"></a>
## Spare challenge
Single pins (10, 7), then pairs, then washouts and splits. Three tries each. Fresh lane every time, so it trains aiming only. A script proves that every stage can be made by every player with 2 allowed balls.

<a id="records"></a>
## Result page and records
- Strike rate, spare rate, pocket rate. Best score, average, record against each nickname, challenge stamps.
- Stored in the browser. Everything works without storage.
- Nickname: 1 to 10 characters, no account, optional.

<a id="later"></a>
## Later
Best shot of the match, results per ball, four short reactions that can be sent only during the opponent's turn. Nice to have; drop them if time is short.

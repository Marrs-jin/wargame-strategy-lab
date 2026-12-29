# Wargame Strategy Lab

A strategy simulator I designed and directed, and Claude (Anthropic's AI model) built, as an example of working with an LLM.

**[▶ Try the simulator in your browser](https://marrs-jin.github.io/wargame-strategy-lab/)** · [Browse the demonstrations](#demonstrations)

## My goal

**To improve my own strategic thinking. To understand why some plans failed while others worked. To simulate an environment that I could not feasibly reconstruct in the real world enough times to get usable data out of.**

## What works on the public site

| Works | Does not work |
|---|---|
| The map, playback, battle logs and after-action summaries | Giving orders to Claude in plain words |
| Browsing and replaying the simulated games | Reviews of a game written by Claude |
| Running new games. One takes a little while, and a batch of 20 takes several minutes. | |
| Playing a faction by hand | |
| The command post's computed options and risks | |
| Findings, odds drill and strategy brief | |

The two missing features need Claude, which is only available when the page runs inside Claude. Anything saved stays in your own browser.

## Demonstrations

### Map and playback
Step through a game turn by turn. Arrows show moves, the side panel reports battles and territory changes, and it explains what the computer faction was working toward.

![World map with unit icons beside a turn report](screenshots/1-map.png)

### Command post
Take over a faction. Here on the public site it lists computed risks. Inside Claude, you can also give orders in plain words and discuss them.

![Command post listing risks next to the map](screenshots/2-command-post.png)

### Play by hand
Buy units, move, fight and place them yourself, from any turn.

![Buying units while playing the Soviet Union](screenshots/3-by-hand.png)

### Set up a game
Choose the faction and strategy to test, and how each opponent behaves. The same dice seed and setup give the same game.

![Game setup with faction temperaments](screenshots/4-new-game.png)

### All games
Filter the simulated games, compare how they ended and open any one on the map.

![Summary of outcomes across many games](screenshots/5-all-games.png)

### Findings
What the experiments showed, including which ideas improved the computer players and which did not.

![Table comparing Japan's plans](screenshots/6-findings.png)

### Odds drill
Guess an attacker's chance of winning, then check it.

![Odds drill with attacker and defender units](screenshots/7-odds-drill.png)

## What I contributed

- **The problem:** learn, practice and hone strategy by watching plans play out, then trying my own.
- **The requirements:** a visible map close to the original, computer factions with adjustable aggressive, balanced or defensive temperaments, randomness, and the ability to jump into a game at any turn.
- **The measure of success:** victory is what counts, more than score.
- **The testing:** I played it, reported what was wrong or confusing, and questioned the conclusions.

## Where I changed the design or disagreed

| What I saw or asked | What changed |
|---|---|
| Choosing strategies wasn't enough, but moving every unit was too much. I wanted a middle level of control. | A command post: I give direction in plain words, Claude works out the moves, and units I don't mention move in the spirit of the order. Claude may push back on bad orders. |
| I couldn't follow up on Claude's reply or add conditions without losing context. | One continuous conversation with standing conditions. |
| Claude kept garrisoning India when no enemy could reach it. The problem was the reasoning, not that one case: ask whether the enemy can hit a place, then defend the routes that would let them. | Reach is now computed exactly, routes and blocking sea zones are given to Claude, and I can set "no garrison" rules. This also exposed a bug that invented some invasion threats. |
| Taking over a game cut off the original. | Branches: the original is kept and play continues. |
| The computer should think several turns ahead, using strategic concepts and odds. | A planning AI. In 180 matched games with Japan, Allied wins rose from 25 to 71 and Axis wins fell from 18 to 7. |
| Unit counts alone didn't show what was in a space. | Unit icons with counts. |
| It was hard to read and follow. | After-action summaries, playback speed, report beside the map, clearer setup. |
| I wanted the AI's understanding of strategy presented to me, as if to a teacher, so I could check it. | A strategy brief, reviewed before the AI was improved. |

## How the strategic theory was developed

I told Claude to work from the general to the specific: study strategy in general, form a mental model, then read about Axis & Allies 1941, without taking what players said as truth. Claude presented the result to me as a brief, with sources and stated doubts, and then tested it in simulation.

### 1. Strategy in general

| Idea | Source | What Claude took from it for this game |
|---|---|---|
| A strategy is a diagnosis, a guiding policy and coherent action | [Rumelt, "The perils of bad strategy"](https://www.mckinsey.com/capabilities/strategy-and-corporate-finance/our-insights/the-perils-of-bad-strategy) | "Win the Pacific" is a wish. A strategy names the obstacle and lines up actions against it. |
| Defense is the stronger form, and attacks weaken as they advance | [Clausewitz, On War](https://gutenberg.org/files/1946/1946-h/1946-h.htm) | An attack must win before reinforcements arrive. |
| With aimed fire, strength grows roughly with the square of numbers | [Lanchester's model](https://www.sjsu.edu/faculty/watkins/war.htm) | Stacking up often beats attacking now: 10 infantry against 6 win about 70% of the time, 12 win 91%. |
| Decisive fleet battle (Mahan) versus use of sea lanes (Corbett) | [O'Lavin, Naval War College paper](https://apps.dtic.mil/sti/pdfs/ADA509453.pdf) | Control of the sea is a means, not the goal. |
| Commit when early gains compound, stay flexible under uncertainty | [Courtney, "Keeping Your Options Open"](https://www.mcgill.ca/economics/files/economics/keeping_your_options_open.pdf) | The Axis should commit early. The Allies can survive and let income do the work. |

### 2. This game

Claude's starting conclusions:

- The Axis begins roughly level in forces but behind in income (21 against 36), so it must turn force into territory early.
- The war is usually decided on the road to Moscow.
- Japan should help that happen, not fight a separate war with the United States.
- Ships cost a lot for the money in play. A player's [forum post](https://www.axisandallies.org/forums/topic/22729/thoughts-on-1941) makes this point. It is one opinion, checked against the arithmetic.

My own guess was that a Pacific focus fails because the islands pay little, leaving Japan in an economic war it cannot win. Claude agreed on the economic war but not on the islands: they are the best income near Japan. What failed was buying a battle fleet to chase the American one. This has led me to be more specific in language and check my world understanding vs. the game board, as I needed to differentiate between the islands next to Japan as opposed to the tiny islands separating Japan and the U.S., which show up on this map but are not actual land locations.

### 3. What testing changed

- With the first AI, which looked one round ahead, the Axis never won a game in which Moscow held, and the fleet-battle plan did worst.
- After the AI learned to plan several rounds ahead, the picture shifted. In 180 matched games with Japan, Allied wins rose from 25 to 71 and Axis wins fell from 18 to 7. Part of the earlier Axis advantage came from Allied computer players that rarely crossed the sea.
- Plans facing Asia still beat plans facing the Pacific.
- Some ideas made it into the AI: multi-turn campaigns, deeper look-ahead, and accepting even trades when richer. Others were dropped after testing, such as buying counter-units.

### 4. Limits

These conclusions describe this simulator, not expert human play. Claude read only the opening part of On War, little player advice exists for this small edition, and the computer factions do not coordinate with allies or bluff.

## Personalization

It is built around how I wanted to learn: direct in plain words or by hand, be told when an order is a mistake, fork a game to compare choices, and read why it turned out that way. I also adjusted the fleet warning text from inside the app.

## Features

- Five factions on a wrapped world map with unit icons
- Simulated games across nine strategies, with battle logs and summaries
- Stay-or-switch forks and saved branches
- Manual play from any turn
- Command post for plain-language orders (Claude only, see below)
- New games with adjustable opponents
- Seeded randomness, so a saved game replays the same way

## What I learned

As far as strategy, in this environment Japan does much better by being continually aggressive. I was unsure if, after an initial push, bunkering down would be advantageous, but here it was clear that helping Germany take Moscow or pushing UK/US out works better. Infantry have shown to be very useful, and ships are expensive enough that the Axis doesn’t regularly invest in them at the start.

What is also interesting is seeing the limitations of the system. I have yet to instill an idea of true “strategic thinking” into the system. Attacks of opportunity don't reliably account for what can hit back. Units will be purchased based on their value for cost, without considering their distance from meaningful fronts or their lack of ability to get there. Factories, as the places where new units appear, are not prioritized enough.

Likely because of this, the U.S. which has some of the most strategic decisions to make (few of its actions have payoffs on the turn immediately after, or even after that), is not very aggressive. Germany makes frequent gains.

It is clear that the simulation is heavily weighted towards biases in how the AI makes decisions, and in the rules of the system. Still, it has been useful in comparison between strategies in the system to check my assumptions, and as a visual aid in seeing and predicting the flow of battle and different agents' motivations.

## Run it

    cd docs && python3 -m http.server 8000

Then open http://localhost:8000. Tests: `node tests/test.js && node tests/testo.js`.

The command post and Claude-written reviews only work when the page runs inside Claude. Elsewhere, the rest of the simulator runs.

## Limits

- The computer factions are not expert players.
- Threat percentages are worst cases.
- Many of the bundled simulated games and summaries come from an earlier, weaker AI, so treat their conclusions with caution.

## AI diligence statement

I used Claude to research, write the code, run the simulations, analyze results and draft this README. I set the goal and requirements, tested the product by using it, challenged its reasoning and decided what to change. Claude's automated tests and self-checks are not an independent review, and I have not audited all of the code line by line. I am responsible for what is published here.

Format modeled on the [AI Diligence Statement](https://assets.claude.com/0e37fa9da01fab7a5478a2194d352027794c1b89.pdf) from the AI Fluency course (Dakan & Feller).

## Credits and notices

- Unofficial fan project based on the rules of Axis & Allies 1941. Not affiliated with or endorsed by Hasbro, Wizards of the Coast or Renegade Game Studios. All trademarks belong to their owners. No rulebook text or game artwork is intentionally included.
- Territory connections, values and starting setup were derived from the [World War II v6 1941 map for TripleA](https://triplea-game.org/map/world-war-ii-v6-1941), whose points also guided sea zone placement.
- Coastlines come from the world-atlas package, based on Natural Earth.
- The MIT license covers my and this project's original work only, not third-party material or trademarks.

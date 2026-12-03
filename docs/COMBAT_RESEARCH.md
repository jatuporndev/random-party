# Combat rules: sources and design decisions

Random Party's battle system follows the mechanical structure of Dokapon Kingdom. Every rule in `packages/core/src/combat/` is listed below with its origin:

- **REF**: documented Dokapon Kingdom behaviour, from fan wikis and guides (sources at the bottom).
- **ORIGINAL**: a Random Party design decision. It is tunable and is not presented as a Dokapon rule.
- **BRIEF**: decided by the project brief where the sources conflict or are silent.

## Battle flow

| Rule | Origin | Where |
|---|---|---|
| The challenger picks one of two face-down cards, First and Last. Whoever draws First attacks first. Initiative never uses SP. | REF | `battle.ts` `startBattle`, `pickCard` |
| Cards are drawn once per battle, not each round. | BRIEF. The wiki wording suggests a redraw every round; set `BATTLE_RULES.redrawCardsEachRound = true` to switch. | `rules.ts` |
| A round is the First side's exchange followed by the Last side's exchange. Roles swap after every exchange. | REF | `resolvePending` |
| If one side drops to 0 HP in the first exchange, the second exchange is skipped. | REF | `resolvePending` |
| One round happens per board turn. An unresolved battle pauses, and both fighters stay locked until a participant's next turn, when it resumes. | REF | `game.ts` `beginTurn` |
| A battle ends at 0 HP or on a successful Give Up. | REF | `resolvePending` |
| Battle-only statuses and stat changes are removed when the battle ends. | REF | `endBattle` |
| Commands are chosen simultaneously and in secret. | Sources are silent; this is what the card game implies. | `redact()`, hotseat hand-off screen |

## Command interactions (Guard multipliers)

These multiply the damage the defender takes. Lower is better for the defender. All values are REF.

| Offense \ Defense | Defend | Magic Defend | Counter | Asleep/Stunned |
|---|---|---|---|---|
| Attack | 1.0 | 1.4 | 1.8 | 2.0 |
| Magic | 1.4 | 1.0 | 1.8 | 2.0 |
| Strike | 1.6 | 1.7 | negated, and the striker takes counter damage | 2.5 |

- Counter fully negates a Strike regardless of SP, and it still hits back even if the Strike would have missed. (REF)
- A defender who chose Counter cannot dodge any attack. (REF)
- Offensive magic always hits. Its side effects (such as status ailments) apply only if the defender did not choose Magic Defend. (REF)
- The defender's equipped defensive magic always reduces magic damage, whatever command they chose. (REF)
- Battle Skills ignore SP accuracy, use a fixed success chance, and cannot be blocked. (REF) The individual skills and their numbers are ORIGINAL.
- Bosses switch to Counter automatically when you choose Strike. (REF: the wiki lists bosses and CPU players.) Random Party applies this to bosses only, so Strike stays useful against AI rivals. (ORIGINAL)

## Accuracy (REF)

`Accuracy % = AttackerSP / (AttackerSP + DefenderSP) × 100 + 25`, clamped to the range 50–100. This applies to Attack and Strike only.

## Damage formulas (REF, fan-documented)

| | Formula |
|---|---|
| Attack | `(AT×2.8 − DefDF×1.2) × Guard × Prof × Rand` |
| Strike | `((AT+MG+SP)×2.5 − (DefDF+DefMG+DefSP)) × Guard × Prof × Rand` |
| Counter (taken by the striker) | `((DefAT+DefMG+DefSP)×4 + (AtkAT−AtkDF)×2) × Prof(striker) × Rand` |
| Magic | `(MG×2.4 − DefMG) × SpellPower × (1 − DefMagicPower) × Guard × Rand` |

- `Rand` is exactly 0.95 or 1.05.
- `Prof` is 1.3 when the job matches the weapon type.
- Only the final result is rounded.
- ORIGINAL addition: every hit deals at least 1 damage.

## Give Up and defeat

- Give Up always succeeds in Kingdom, except against bosses. (REF)
- Giving up to a monster costs 1/4 of your gold. (REF)
- When a monster gives up, it awards no EXP or gold but drops its second drop. (REF)
- Losing to a player, by KO or Give Up, lets the winner choose:
  - Rob: all gold or a piece of equipment on a KO; half the gold or up to 3 items on a Give Up. (REF)
  - Forgive. (REF)
  - Not implemented yet: Give and Prank.
- Defeated by a monster: you respawn at the castle, and the outcome is weighted 70/25/5. (REF outcome types; the weights are ORIGINAL)
  - Cherubs: lose 1/4 of your gold, skip 1 turn.
  - Demons: lose 1/2 of your gold, skip 2 turns.
  - Grim Reaper: lose all your gold, skip 3 turns.
  - The exact turn counts are uncertain in the sources.

## Original systems (not Dokapon rules)

- Stat values, the EXP curve (`8L + 4L²`), item stats and spell powers.
- Movement: exactly N steps with no immediate backtracking, on a 1–6 die.
- Poison deals `2 × level` per turn and is never fatal. (REF says `level` per turn.)
- Trap, treasure and event tables.
- Monster AI profiles.
- Net-worth victory and the 1000G boss bounty.

## Sources

- https://dokapon.fandom.com/wiki/Battle
- https://dokapon.fandom.com/wiki/Damage_(Kingdom)
- https://dokapon.fandom.com/wiki/Battle_Commands
- https://dokapon.fandom.com/wiki/Counter
- https://dokapon.fandom.com/wiki/Strike
- https://dokapon.fandom.com/wiki/Give_Up
- https://dokapon.fandom.com/wiki/Death
- https://dokapon.fandom.com/wiki/Battle_Skill_(Kingdom)
- https://dokapon.fandom.com/wiki/Status_Ailment/Kingdom
- https://dokapon.fandom.com/wiki/Offensive_Magic_(Kingdom)
- https://dokapon.fandom.com/wiki/Defensive_Magic_(Kingdom)
- https://www.siliconera.com/dokapon-kingdom-a-party-gamerpg-hybrid-thats-not-much-of-a-party/ (battles resume on later turns)
- http://www.honestgamers.com/7737/wii/dokapon-kingdom/review.html (fighters stay locked in combat)

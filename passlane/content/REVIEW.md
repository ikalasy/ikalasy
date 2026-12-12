# Content accuracy review (second reviewer)

## Manual-text verification attempt (2026-12-12): NOT DONE, manual text not obtained

- Manual edition used: **none**. The intended source was the FMCSA copy of the 2005 model CDL manual ("2005 CDL Driver Manual", July 2014 revision), https://www.fmcsa.dot.gov/sites/fmcsa.dot.gov/files/docs/2005%20CDL%20Driver%20Manual%20-July%202014%20-%20FINAL.pdf. State reprints were also located (Maine https://www1.maine.gov/sos/licenses/cdlmanual.pdf, Rhode Island, Iowa, New Jersey, Utah, Massachusetts).
- Why it failed: the session's network did not allow these hosts. After www.fmcsa.dot.gov was added to the session's allowed hosts, the FMCSA server returned "Access Denied" to the plain download, and the web-fetch tool still could not resolve the host.
- Result: **0 of 471 questions were checked against manual text.** No question, key, explanation or section number was changed in this pass, because the rules forbid changing facts from memory. Everything below (the memory-only review and its "Needs human verification" list) is still **unverified**, and all 471 questions remain unchecked against the manual.
- To finish: obtain the manual PDF by hand (any of the URLs above), then check the "Needs human verification" list first, then each pack in full.

- Date: 2026-12-12
- Scope: all eight v1 packs in `content/src/*.txt` (471 questions): every answer key, every distractor, every explanation and every `S` section number.
- Reviewer: Team B worker 3, an AI model working independently of the two authors.

## Important limitation

This review was done by an AI model **from memory of the AAMVA/FMCSA model CDL manual, without the manual text open**. It catches errors that conflict with what the model remembers of the manual, but it cannot confirm wording, edition-specific numbers or section placement with certainty. **A qualified human must check every pack against the current edition of the model manual before release.** Start with the "Needs human verification" list below.

## Method

For each question: answered it before looking at the key and compared; checked every distractor for being arguably also correct; checked that the explanation states the same fact as the key, with the same numbers, and adds nothing the manual does not say; checked the section number; checked for CFR citations, state-specific rules, "official"/guarantee language, British spelling and wording that looks copied from a prep product. After each batch of edits: `node scripts/build-packs.mjs && node scripts/validate.mjs` (run from `content/`), and `npm test` at the end.

No answer key was found to be wrong. No question was deleted or added, so **no question ids changed**.

## Per-pack summary

| Pack | Reviewed | Changed | Deleted | Final count |
|---|---|---|---|---|
| General Knowledge (gk) | 122 | 1 | 0 | 122 |
| Air Brakes (ab) | 57 | 3 | 0 | 57 |
| Combination Vehicles (cv) | 55 | 5 | 0 | 55 |
| Hazardous Materials (hm) | 59 | 4 | 0 | 59 |
| Passenger Transport (pt) | 42 | 3 | 0 | 42 |
| Tanker Vehicles (tv) | 41 | 8 | 0 | 41 |
| Doubles and Triples (dt) | 41 | 3 | 0 | 41 |
| School Bus (sb) | 54 | 1 | 0 | 54 |
| **Total** | **471** | **28** | **0** | **471** |

"Changed" counts questions with any edit, including spelling-only edits.

## Changes made

### Content changes

| Pack | Question | What was wrong | What I did |
|---|---|---|---|
| gk-0041 | "By about how much should you reduce your speed on a wet road?" | Explanation gave a specific example ("55 mph to about 35 mph") that I could not confirm against the manual's exact wording (it may say 35 to 40 mph). | Removed the example; kept "reduce by about one-third". Key unchanged. |
| ab-0032 | "...the warning light and buzzer come on because one system has lost pressure. What should you do?" | Explanation claimed a dual system "has enough air to stop the vehicle safely if one half fails", which the manual does not say. The manual says one half not working fully means it takes longer to stop. | Rewrote explanation to say the front or rear brakes will not work fully, stopping takes longer, bring the vehicle to a safe stop and have it fixed. Key unchanged. |
| ab-0056 | "If your vehicle does not have automatic air tank drains, when should you drain the tanks?" | Section given as 5.4; daily draining is covered under air tank drains and the alcohol evaporator in 5.1. | Changed `S 5.4` to `S 5.1`. |
| hm-0045 | "How close to a placarded vehicle carrying explosives, oxidizers or flammable materials may you smoke?" | Explanation said "flammable materials in Classes 2, 3 or 4"; Class 2 as a whole is wrong (only Division 2.1 flammable gas is flammable). | Explanation now lists Class 1, Class 5, Class 3, Division 2.1 and Class 4. Key unchanged. |
| hm-0040 | "What is a 'safe haven'?" | Explanation said safe havens are "usually designated by local authorities"; the manual's definition is an area approved by government authorities (not only local). Distractor used British "car park". | Explanation now says "approved by government authorities"; distractor changed to "parking lot". |
| dt-0016 | "Before you back the converter dolly under the rear trailer, what should you make sure of?" | Distractor "That the shut-off valves at the rear of the first trailer are already fully closed" could be argued as true (they are often closed at that point and are opened later in the procedure). | Replaced with "That the dolly's safety chains are already hooked to the rear trailer" (chains are connected after the coupling is tested). |
| sb-0032 | "Why are students led toward the direction of oncoming traffic...?" | Explanation added a claim ("debris is thrown forward") that the manual does not state. | Explanation now repeats the manual's reason only: keeps students from being hit by debris if another vehicle collides with the bus. |

### Spelling-only changes (US spelling)

British spellings in prompts, choices and explanations were changed to US spelling with no change of meaning: `colour(s)` to `color(s)` (ab-0033, cv-0026, cv-0042, hm-0013, pt-0002, tv-0003, tv-0005, tv-0018, tv-0027, tv-0029), `centre` to `center` (cv-0001, cv-0002, dt-0017, pt-0027, tv-0031, tv-0035), `recognise` to `recognize` (cv-0011), `licences` to `licenses` (hm-0059), `radio aerial` to `radio antenna` (tv-0009, dt-0036), `queue to board` to `line up to board` (pt-0018).

## Needs human verification

Kept because I believe they are right, but each depends on exact manual wording, a number, or an edition. Check each against the current model manual.

| Id | Prompt | Keyed answer | Section | What to check |
|---|---|---|---|---|
| gk-0039 | At 55 mph on dry pavement with good brakes, about how far does a heavy vehicle travel in total before it stops? | About 420 feet | 2.6 | Manual figures 142 + 61 + 216 = 419 ft and "about the distance of a football field". Older editions may give a different braking distance; make sure the 300 ft distractor is not an edition's figure. ab-0049 ("over 450 feet" with 32 ft brake lag) depends on the same numbers. |
| gk-0118 | What is the least number of tie-downs you may use on any piece of flatbed cargo, however small it is? | Two | 3.3 | Manual says at least two tie-downs regardless of size; the current federal cargo securement rule allows one for short, light articles. Confirm the current manual edition still says two. |
| gk-0010 | How do you test that the parking brake will hold the vehicle? | Set it, then gently try to pull forward against it | 2.1 | Author flag. I agree with the key; confirm wording. |
| gk-0052 | You see a car ahead start to drift toward the freeway exit, then brake. What should you do? | Treat it as a hazard: slow down or change lanes if it is safe... | 2.8 | Author flag. Scenario is the authors' own, built from the hazard-clues material; confirm it fits 2.8. |
| gk-0094 | Which of these is a common cause of vehicle fires? | Under-inflated tires and dual tires that touch each other | 2.21 | Author flag. I agree; confirm list. |
| ab-0051 | ...about how long should each brake application last? | About 3 seconds | 5.4 | Confirm the "about 3 seconds" figure in the air brake section. |
| ab-0056 | If your vehicle does not have automatic air tank drains, when should you drain the tanks? | At the end of each working day | 5.1 (changed) | Confirm the section and "end of each working day" wording. |
| cv-0004 | What does a rearward amplification of 2.0 mean? | The rear trailer is twice as likely to turn over as the tractor | 6.1 | Author flag. I agree; confirm wording. |
| cv-0051..cv-0053 | Tractor protection valve, trailer emergency and service brake tests | as keyed | 6.5 | Author flag: these are in the combination vehicle brake check, which I place in 6.5; confirm. |
| hm-0012 | In what order are the parts of a hazardous material's basic description given? | ID number, proper shipping name, hazard class or division, packing group | 9.3 | **Edition-dependent.** Current rules put the ID number first; older manuals listed the proper shipping name first. Confirm the current manual uses the ID-first order. |
| hm-0015 | "Inhalation Hazard" on the shipping paper | Poison Inhalation Hazard or Poison Gas placards in addition to other placards | 9.3 | Author flag. Confirm wording. |
| hm-0021 | When may a "DANGEROUS" placard be used? | Instead of separate placards for 1,001 lb or more of two or more Table 2 categories | 9.3 | Author flag. Confirm the 2,205 lb (1,000 kg) one-facility exception in the explanation. |
| hm-0024 | "A" in column 1 of the Hazardous Materials Table | Regulated only when shipped by air, unless hazardous substance or waste | 9.3 | Author flag. Confirm wording. |
| hm-0032 | Which must not be loaded together? | Cyanides or cyanide mixtures and acids | 9.4 | Author flag. Confirm it is in the manual's mixed-loads list. |
| hm-0036 | Before you load or unload a flammable liquid from a cargo tank... | Engine off unless running a pump; ground before opening the filling hole | 9.5 | Confirm whether this sits in 9.5 (cargo tank loading) or 9.4. |
| hm-0045 | Smoking near a placarded vehicle | Not within 25 feet | 9.6 | Author flag on section. Also confirm the class list in the edited explanation. |
| pt-0009 (also pt-0010, pt-0015, which mention ORM-D in a choice or the prompt) | Which hazardous materials may a bus carry? | Small-arms ammunition labeled ORM-D, emergency hospital supplies and drugs | 4.2 | **Edition-dependent.** The ORM-D category has been phased out of the federal rules; newer manuals may use different wording. Confirm, and reword if the current manual no longer says ORM-D. **Integration update:** the answer choices and prompts of pt-0009, pt-0010 and pt-0015 no longer depend on the term ORM-D (ids unchanged); only the pt-0009 explanation mentions it, as the manual's older wording. Still confirm against the chosen edition. |
| pt-0011, pt-0016 | Bus hazmat limits | 500 lb total, 100 lb per class; 100 lb solid Class 6 | 4.2 | Author flag. I agree; confirm numbers. |
| pt-0004 | When must the red emergency door light be turned on? | At night, or whenever the outside lights are used | 4.1 | Confirm wording. |
| tv-0001, tv-0002 | Tank vehicle endorsement threshold / temporarily attached tanks | 1,000 gallons or more (each tank over 119 gal); yes for temporarily attached | 8 | **Edition-dependent.** Older manuals described the endorsement in terms of a permanently mounted tank of 119 gal or more or a portable tank of 1,000 gal or more. Confirm the current manual uses the aggregate 1,000 gal / over 119 gal per tank definition. |
| dt-0027, dt-0028 | Triples coupling and uncoupling order | as keyed | 7.2 | Author flag. I agree; confirm. |
| sb-0013 | How far behind a school bus can the blind spot extend? | Up to 400 feet or more | 10.1 | Confirm the figure. |
| sb-0024 | Students crossing should first walk to which point? | At least 10 feet in front of the right corner of the bumper | 10.2 | Confirm "at least" versus "approximately" 10 feet (the key is right either way, but match the wording). |
| sb-0034 | Before evacuating, what should you do to secure the bus? | Park or neutral, parking brake, engine off, key removed, hazard lights on | 10.3 | Author flag. I agree; confirm. |
| sb-0047 | When should the white roof-mounted strobe light be used? | When visibility is limited | 10.7 | Use is subject to state or local rules; confirm the question does not conflict with that. |

## Systematic concerns

1. **Edition drift.** Some facts in the model manual have changed with federal rule changes: the shipping-paper description order (hm-0012), ORM-D (pt-0009, pt-0010, pt-0015), the tank vehicle definition (tv-0001, tv-0002) and cargo tie-down minimums (gk-0118). The packs follow the newer wording where I know it. A human should pick one edition, record it in `content/README.md`, and check these questions against it.
2. **Section numbers.** Section numbers were placed from memory of the manual's layout. Most are certain at the level of the major section (2.x, 5.x and so on). The ones I was least sure of are listed above. A wrong section number does not make a key wrong, but it sends users to the wrong place.
3. **Generic "S 3" and "S 8".** gk-0109 uses `S 3` and tv-0001/tv-0002 use `S 8` because those facts are in the introductions of Sections 3 and 8, not in a subsection. That is valid but less precise.
4. **Style.** I found no CFR citations, no state-specific rules, and no "official" or guarantee language. Wording reads as original. I did not compare it against commercial prep products (none were available), so a human should spot-check this too.

## Commands run (from `content/`)

- `node scripts/build-packs.mjs && node scripts/validate.mjs` after the spelling batch: `total: 471 questions in 8 packs`, `OK: 8 packs, 471 questions, no errors`.
- Same after the content-fix batch: same result.
- `npm test`: 72 tests, 72 pass, 0 fail.

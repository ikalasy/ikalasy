# Content accuracy review

## Status

All 471 questions in the eight v1 packs were checked against the text of the FMCSA
"2005 CDL Driver Manual, July 2014" (the AAMVA/FMCSA model manual) on 2026-12-13.
The check was done by AI models reading the manual text, one pass per pack group.
For each question they checked the keyed answer, each distractor, the explanation and
the section reference against the passage in the manual.

No question was deleted or added, so no ids changed. Question ids are assigned by
position in `src/*.txt`, so a question the manual did not support was rewritten in place
on the same topic instead of being deleted.

| Pack | Checked | Confirmed as written | Corrected |
|---|---|---|---|
| General Knowledge (gk) | 122 | 96 (section references refined) | 26 |
| Air Brakes (ab) | 57 | 51 | 6 |
| Combination Vehicles (cv) | 55 | 52 | 3 |
| Doubles and Triples (dt) | 41 | 36 | 5 |
| Tanker Vehicles (tv) | 41 | 35 | 6 |
| Hazardous Materials (hm) | 59 | 40 | 19 |
| Passenger Transport (pt) | 42 | 39 | 3 |
| School Bus (sb) | 54 | 50 | 4 |

## What still needs a person

- **Edition.** The check used the July 2014 revision of the model manual. States publish
  their own editions and some differ in detail. Before selling into a state, compare the
  packs with that state's current manual. Items most likely to vary: `tv-0001`, `tv-0002`
  (tank endorsement thresholds), `pt-0009`, `pt-0010` (the manual still says "ORM-D",
  which federal rules have since dropped), `hm-0012` (order of items on a shipping paper),
  `gk-0039` (stopping distance figure), `gk-0118` (tie-downs).
- **No human has reviewed the content.** A person who knows the material should read a
  sample from each pack before release.
- **Rewritten questions.** These now ask something different from the first draft under
  the same id: `gk-0112` (now axle weight), `hm-0011` (how a packing group is written),
  `sb-0037` (gears at a railroad crossing), `dt-0027` (coupling the first trailer to the
  second). No released build exists, so no saved progress points at the old versions.

## Corrections made in the manual check

### General Knowledge
- Section references: every `S` line now names the most specific subsection. Outright
  wrong before: `gk-0102`, `gk-0103` (2.23 -> 2.11.2), `gk-0104` (2.23 -> 2.11.5),
  `gk-0106` to `gk-0108` (2.24, which does not exist -> 2.23.3), `gk-0069` (2.6 -> 2.6.2).
- `gk-0014`: the manual has no "pre-trip" inspection type; choice and explanation now use
  its terms.
- `gk-0038`: the manual says braking distance, not total stopping distance, is four times
  greater when speed doubles.
- `gk-0039`: removed "about the length of a football field", which the manual says of
  60 mph, not 55.
- `gk-0055`: children "may not see you", not "may run into the road".
- `gk-0087`: the manual's skid recovery has no "steer where you want to go" step.
- `gk-0102`, `gk-0103`: fatigue wording brought in line with 2.11.
- `gk-0112`: the manual never defines GVW; rewritten as an axle-weight definition (3.2.1).
- `gk-0113`: GVWR wording now matches the manual.
- `gk-0118`: "may use" -> "should have".
- `gk-0036`, `gk-0059`, `gk-0061`, `gk-0065`, `gk-0090`, `gk-0091`, `gk-0098`, `gk-0099`,
  `gk-0108`: explanations made claims the manual does not; rewritten from its text.

### Air Brakes
- `ab-0001`: source 5.1 -> 5. `ab-0056`: source 5.1 -> 5.4.
- `ab-0032`: key now "stop right away, park safely and have the air brake system fixed".
- `ab-0040`: explanation no longer adds "wheels chocked" and "engine off".
- `ab-0044`, `ab-0045`: test setup reworded to the manual's (governor cut-out, foot brake
  held one minute); keys (3 psi and 4 psi) unchanged.

### Combination Vehicles
- `cv-0004`: rearward amplification explained in the manual's terms.
- `cv-0036`: source 6.3 -> 5.4.
- `cv-0053`: an arguable distractor replaced.

### Doubles and Triples
- `dt-0009`: key now says not to get into a spot you cannot pull straight through.
- `dt-0010`: "must" -> "should".
- `dt-0027`: the manual does not say the second and third trailers are coupled first;
  rewritten.
- `dt-0030`, `dt-0031`: explanations reworded from the manual.

### Tanker Vehicles
- `tv-0001`, `tv-0002`: now state the Class A/B condition and the more-than-119-gallons
  rule as the manual does.
- `tv-0004`, `tv-0020`, `tv-0041`: explanations reworded from the manual.

### Hazardous Materials
- `hm-0007`: combustible liquids are not Class 3.
- `hm-0011`: rewritten (how a packing group is written).
- `hm-0014`: a spill "in a reportable quantity", not any spill.
- `hm-0021`: DANGEROUS placard conditions corrected; it is optional.
- `hm-0023`, `hm-0024`, `hm-0039`, `hm-0045`, `hm-0049`, `hm-0052`, `hm-0055`:
  explanations or wording brought in line with the manual.
- `hm-0027`: cylinders may lie down only if the relief valve is in the vapor space.
- `hm-0041`: "dual tires" -> "each tire".
- `hm-0044`: the 25-foot smoking rule's classes corrected (9.6.6).

### Passenger Transport
- `pt-0009`, `pt-0010`: wording now matches the manual's "labeled ORM-D".
- `pt-0025`: "School and mass transit buses".

### School Bus
- `sb-0033`: "upwind at least 300 feet". `sb-0036`: "service door".
- `sb-0037`: rewritten (low gear, no shifting while crossing; 10.4.3).
- `sb-0044`: explanation follows 10.5.2.

## Earlier reviews

Before the manual text was available, two authors and an independent reviewer (all AI
models) worked from memory of the manual. That pass found no wrong answer key and fixed
spelling, three explanations, one distractor and one section reference. The manual check
above supersedes it.

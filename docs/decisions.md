# Decision log · Librería Guindalera

Decisions by the project author, taken in phase 0 (model on paper). Each decision has its reason,
so it can be defended in the video and in the README. Those corrected after Claude's review say so.

## 1. What a customer is

- A customer is **one person: the reader who pays**.
- **Gifts** do not create a new customer; the recipient does not enter the CRM (a stranger we have
  no permission for anything).
- Accepted consequence: gifts contaminate the reader's tastes.

## 2. Sources

| Source | What it brings | Own identifier | Has email |
|---|---|---|---|
| Web: sign-ups (accounts and newsletter) | email, name, phone (sometimes), sign-up date, accepts newsletter | account number | Yes |
| Web: orders | order number, email, date, book, amount, gift? | order number | Yes |
| Till (POS) | receipt number, reader card number, cardholder phone, date, book, amount | receipt number / card number | **No** |
| Event registrations | name, phone, email (optional), event, attended?, accepts alerts | registration number | Sometimes |

- The web source is **extended with sign-ups without an order** so that the "Prospect" stage
  exists (author's decision).
- **Receipts without a reader card**: they cannot be attributed to anyone, so they **do not enter
  the CRM**, but they **are counted and shown** as "anonymous sales".
  - Correction: paying with a bank card does not identify the customer; only the reader card does.
    The anonymous volume is not "a small figure": it has to be measured.
  - Associated business action: encourage customers to identify themselves as members (reader card
    or web sign-up) before paying. That figure measures whether it works.
- Events: phone is mandatory and email optional. Author's assumption (unverified): people give
  their email before their phone because it feels less personal.

## 3. Consent

- **Consent table**, one row per person, channel, origin and date. Not a single yes/no box.
- If someone gives permission by email and by SMS, **email is used first**, as it is perceived as
  less intrusive.
- Having a contact detail does not give permission to use it: without consent for that channel,
  the channel is not used.
- Nobody without consent enters any audience, by any route through the interface (requirement of
  the brief).

## 4. Stages (calculated from the data, never written by hand)

| Stage | Rule |
|---|---|
| Prospect | No purchases |
| New | 1 purchase, less than 5 months ago |
| Lapsed | 1 purchase, 5 or more months ago |
| Occasional | More than 1 purchase, without becoming regular |
| Regular | 3 or more purchases in the last 6 months |
| Dormant | Was regular and has gone 9 or more months without buying |

- "Lapsed" and "Dormant" are different problems: the first never got hooked, the second got hooked
  and left. They need different actions.
- "Occasional" was added after the review: without it, someone with 2 purchases in 8 months did not
  fit any stage.
- "Was regular" is calculated as **3 or more purchases in total, at any time** (author's decision;
  it is the simplest option). A consequence that must be explainable: someone who bought 3 books
  spread over several years and has not bought for 9 months appears as Dormant even though they
  never bought frequently.

## 5. Identity rule: hard cases

| Case | Decision | Reason |
|---|---|---|
| A couple shares a reader card | One person: the cardholder | This encourages the other to get their own card. Accepted consequence: their purchases are attributed to the cardholder. |
| Same phone with two emails | Same person, **merged and flagged for review** | They may want different communications on each email, so **both are kept**. Risk: a shared phone (mother and daughter). |
| Same name, no email or phone in common | **Not merged**; goes to the review queue | There is no certainty. Two records for one person are better than one record mixing two people. |

## 6. Activation

| Choice | Role |
|---|---|
| Prospect with consent who has never bought | Segment 1 |
| ~~Buys only in the shop and we do not have their email~~ | Was segment 2. **Replaced on 11 Dec 2026** (see §8): only 12 of 134 people had consent. It remains as a till process and as a saved segment to follow its evolution. |
| Consented, no activity in 9 months | **Segment 2** since 11 Dec 2026 (author's decision, option B): reactivation with a defined end. 88 people. |
| The next volume of their series comes out | Journey trigger. Requires a catalogue with the series and volume number of each book. |

## 7. Answers to the open questions of the sketch

| Question | Decision |
|---|---|
| Several phones | All are kept (phone table) and all receive the same. |
| Consent per channel or per address | Per channel (email / SMS). |
| How we know someone "was regular" | 3 or more purchases in total (see section 4). |
| Anonymous receipts | They stay in the till source, unlinked; they are only counted. |
| Does registering for an event count? | Only **attendance** counts. |

**Contradiction found in the review and resolved by the author:** at first it was proposed that
anyone wanting different communications should create **two accounts**. With the identity rule
(pass 3: same phone with different emails → merged), those two accounts end up as one person, so it
did not work. **Final rule:** one person is one record; all their emails and phones receive the
same; anyone who wants fewer communications withdraws consent for a channel (email or SMS).

**Event attendance (confirmed interpretation):** it appears on the record and counts as activity
(someone who only goes to events is not considered inactive), but **stages depend only on
purchases**: someone who goes to events and never buys stays a "Prospect".

## Origin of the model

The sketch (`docs/model-sketch.md`) was drawn by Claude from the author's decisions; the author
reviewed it and decided to use it as the basis instead of redrawing it by hand. This has to be
declared in the AI log.

---

## 8. Findings during the build (11 Dec 2026)

Material for the AI log, the activation plan and the README. Each point says **what detected it**.

**Claude's errors detected by the tests or the review**
- Event times ("2024-03-18 19:00") were stored as UTC, not Madrid time (1–2 h error). Detected while preparing the load; fixed in `csv-a-sql.mjs` and in the loader, with a test.
- The control group test failed: it assumed a fair number of people would enter the trigger, and 3 people enter. It was not a code fault but an assumption: the test was changed to measure the split (~10%) across all people and series.
- The record code "LG-00220" was confused with the member card number "LG-100045". Detected by looking at a screenshot of the record. The CRM code is now "CRM-00220".
- The panel said every anonymous sale "is a person we do not know": false, it may be a member who did not show their card. Corrected.
- Web orders showed "00:00" because the source only has the day. Now only the date is shown.
- In dark mode the text inside the white cards was unreadable. Detected by the author on their own device; fixed and measured (WCAG contrast ≥ 4.5:1 on all pages).

**Technical decisions**
- Data load: without the secret key (the user chose not to provide it). The database downloads the invented CSVs from `/datos/*.csv` on the site itself with the `http` extension, which is installed only for the load and removed at the end (`supabase/seed/cargar_desde_web.sql`). Test: `tests/carga-web.test.mjs` (same rows as the seed, and repeating it does not duplicate).
- Independent check: `npm run verificar-supabase` compares Supabase with the local test database using only the publishable key, and checks that this key cannot write or run `resolver()` (HTTP 401). Result: everything matches.
- Record numbers in Supabase start at 8: the stage test in migration 0001 consumed 1–7 even though it was rolled back (sequences do not go back). It affects nothing; that is why the tests compare counts, not numbers.
- Translating a segment (JSON) into a query happens in the database (`audiencia(def)`, migration 0007), not on the website: consent is filtered "at the bottom of the query", as the guide asks, and there is no way to bypass it from the website.
- Indexes: Supabase's performance advisor suggests 11 indexes on foreign keys (INFO level). The full `v_lector` takes 54 ms; with 600 records they add nothing. Conscious decision: not adding them now.
- Deviation from the guide: normalisation and resolution in SQL (inside the database), not in TypeScript. Reason: they run where the data lives, incrementally and idempotently, and the publishable key cannot write.
- Language: everything on screen and in the documents is in English (author's decision, 12 Dec 2026). Database object names and comments inside the SQL and scripts stay in Spanish, because renaming them would mean rebuilding the database. Database values in Spanish (e.g. `otorgado`, `pendiente`) are translated only for display (`lib/formato.ts`, `TEXTOS_BD`).

**Business findings**
- **Segment 2 clashed with consent.** 134 people buy only in the shop and we do not have their email, but only **12** have any consent (SMS). The other 122 cannot be in any exportable audience: they can only be spoken to at the till.
- **The series trigger is small.** Crónicas del Relojero 5 (15 Dec): 17 bought volume 4 → 10 without consent, 4 with a record to review → 3 enter. The control group of a single launch proves nothing: it has to be measured across all of the year's launches. Reviewing the 4 flagged records before 15 December would widen the audience.
- **56% of till receipts (525 of 937) are anonymous.** It is the business's biggest data gap; it supports the "identify yourself as a member before paying" action.
- Only 40.6% of people (241 of 594) have contact consent: that is the real ceiling of any campaign.

**Resolved on 11 Dec 2026:** the author chose to replace segment 2 with "consented, no activity in 9 months" (88 people) and confirmed on Google Maps that "Librería Guindalera" does not exist. gitleaks found no secrets in the history.

**Resolved on 12 Dec 2026:** the author made the repository public (checked without logging in: repository, README and the SQL link on the quality screen all open; 18 commits visible).

**Pending**
- The author: review the AI log and write its section 4; rewrite `docs/decision.md` in their own words; verify the fixed book price law in the BOE before mentioning it.
- The author: test the URL in a private window on their phone.
- Video script: at the end, once everything else is finished.

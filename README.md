# Librería Guindalera · CRM

**Live site:** <https://ddm-six.vercel.app> (no login) · University project: **the business and
all the data are invented.**

## The business and the problem

Librería Guindalera is a neighbourhood bookshop in Madrid with a physical shop, a website and a
programme of author talks and book clubs. Its customers are spread across four places that do not
talk to each other: website sign-ups, web orders, the shop till (member card) and event
registrations. The same reader can count as three people, nobody knows who gave permission to
receive what, and every new release is sent to the whole list. This CRM merges the four sources
into **one record per person**, with their history, lifecycle stage and consents, and builds
audiences that only include people who may receive them.

## The model, in one diagram

```mermaid
flowchart LR
  A[Web sign-ups] --> R{Identity rule}
  P[Web orders] --> R
  T[Till · member card] --> R
  E[Event registrations] --> R
  R --> L[Reader · CRM-00123]
  L --- C[Consent per channel]
  L --- I[Purchases, attendance, sign-ups]
  L --> S[Segments: rules, not lists]
```

Tables, keys and relationships in detail: [docs/data-model.md](docs/data-model.md).

## The identity rule, in five lines

1. **Same email** → same person (1,533 rows).
2. **Same member card or same mobile** → same person (852).
3. **Same mobile but a different email** → merged, but **flagged for review** (13).
4. **Only the name matches** → **not merged**: two records and a pair in the review queue (58).
5. **Nothing matches** → new person (564).

Merging deletes nothing and can be undone. It can be seen on the *Identity and review* screen and
on every record, row by row.

## The six data-quality numbers

| | Figure | Out of |
|---|---:|---:|
| People with a usable email | 415 (69.9%) | 594 people |
| People with contact consent | 241 (40.6%) | 594 people |
| Rows recognised as someone already known | 2,398 (79.4%) | 3,020 linked rows |
| Unresolved source rows | 16 (0.5%) | 3,036 identifiable rows |
| People with no interaction in 24 months | 125 (21%) | 594 people |
| People who cannot be contacted on any channel | 353 (59.4%) | 594 people |

In addition, **525 of 937 till receipts (56%) were paid without a member card**: we do not know
whose they are. It is the bookshop's biggest data gap. Live figures on the *Data quality* screen.

## Activation

Two working segments and one trigger, explained in [docs/activation-plan.md](docs/activation-plan.md):
consented prospects who have never bought (84), consented people with no activity in 9 months (88),
and the "the next volume of your series is out" alert, with its control group.

## What I would build next

1. **Ask for the email at the till** when scanning the card of a member who has not given one, and
   encourage customers to identify themselves before paying: this opens up the most audience.
2. **Log sends** in the CRM, to suppress people who do not respond and to measure against the
   control group without doing it by hand.
3. **Resolve the review queue** from the screen (merge or dismiss each pair), recording who decided.

---

### For code reviewers

- Next.js 16 + TypeScript + Tailwind (on Vercel), Supabase (Postgres). The site only uses the
  **publishable** key; the database only lets it read and save segment definitions.
- `supabase/` schema and migrations (cleaning and the identity rule are written in SQL inside the
  database: they run where the data lives, repeatably). `scripts/` data generator and loaders.
  `app/` the screens. `docs/` decisions, data model, activation plan and AI log.
- Table, column and function names, and comments inside the SQL and scripts, are in Spanish
  (`lector` = reader, `etapa` = stage, `consentimiento` = consent, `segmento` = segment): renaming
  the database objects would mean rebuilding the database. Everything shown on screen is in English.
- Checks: `npm test` (38 tests on a local copy of the database, including the identity rule
  against the generator's "ground truth") and `npm run verificar-supabase` (the live database
  matches the local copy and the publishable key cannot write).
- Built with AI assistance (Claude Code), which wrote the code and commits under the author's
  direction: see [docs/ai-log.md](docs/ai-log.md).

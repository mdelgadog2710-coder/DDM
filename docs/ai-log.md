# AI log

> **DRAFT prepared by Claude.** Sections 1 and 2 are verifiable facts about the project.
> Sections 3 and 4 belong to the author: review them, correct them and write section 4 in your own words.

**How the work was done.** I cannot code. All the code, the SQL queries and the commits were
written by Claude (Claude Code), following the technical guide and my business decisions; that is
why the commits are signed by Claude. The data model sketch was also made by Claude, and I accepted
it instead of drawing it by hand. The decisions in section 3 are mine.

## 1. What I asked for and worked first time

- Setting up the project (Next.js, Supabase, Vercel) and connecting everything.
- Generating invented data with realistic defects and with the "ground truth" stored separately
  (`data/verdad.json`), so the identity rule could be checked against something.
- The cleaning functions (email, mobile, name, dates, amounts): they passed their tests.

## 2. What it got wrong with complete confidence, and how it was noticed

| Error | How it was noticed |
|---|---|
| The stages compared Madrid times with UTC times: an order at 00:30 on 1 June counted as 31 May, and two people ended up in the wrong stage | An automated test that recalculates the stages another way and compares them with the database: 2 discrepancies out of 368 |
| Event times were stored in UTC (19:00 became 20:00 or 21:00) | While preparing the real load; a test was added |
| The generator labelled complete phone numbers as "incomplete phone", put defects on the planted trap people and shared labels between rows | The tests against the ground truth gave figures that did not add up |
| 14-digit ISBNs; lines of the same receipt with different times | Review of the generated data |
| It created the Vercel project requiring a login on every URL | **I noticed it**: when I opened the site on my phone it asked me to log in |
| It wrote in the data model document that the 7 records mixing two people were all flagged for review. False: the 3 shared-email cases cannot be detected | When checking the sentence against the resolution report before handing it in |
| It assumed a fair number of people would enter the series trigger; 3 people enter | The control group test failed: with 3 people there is no control group |
| The record code (LG-00220) was confused with the member card number (LG-100045) | Looking at a screenshot of a record |
| The panel said every anonymous sale was "a person we do not know": it could be a member who did not show their card | Review of the panel text |
| When protecting the resolution function, it also removed the permission of the service role, which the load script needed | Checking the database permissions before loading |
| It only tested the site with the phone in light mode: in dark mode the background turned black and the text in the white cards was barely visible | **I saw it** looking at the site on my device. Then a contrast measurement on the 7 pages in dark mode (WCAG minimum of 4.5:1): everything above it |

**Lesson:** almost all of them were caught because there was something independent to compare
against (the generator's ground truth, a second way of calculating, a screenshot). What Claude
states with confidence is not proof of anything.

## 3. What I decided or corrected

- The business: a bookshop, because I know the sector. I proposed a real chain; Claude advised
  against it (it would mean impersonating an existing company) and I chose an invented bookshop.
- The stages and their thresholds (new 5 months, regular 3 purchases in 6 months, dormant 9 months).
- Not merging two records on name alone: "I cannot be 100% sure".
- A shared card belongs to the cardholder; email takes priority over SMS.
- I doubted that people would give their mobile before their email, and proposed encouraging
  customers to identify themselves as members before paying.
- The final rule "one person, one record": anyone who wants fewer messages withdraws consent for a
  channel (after the review showed that "creating two accounts" did not work).
- I changed the second segment when the data showed that only 12 people could receive it.
- I asked for the whole site and documentation to be in English, keeping the bookshop's name and
  Spanish names as they are.

## 4. One thing I understand now that I did not before

*(Write in your own words. Ideas to choose from: why a merge deletes nothing; why consent is
filtered in the database and not on the screen; why a control group of 3 people proves nothing.)*

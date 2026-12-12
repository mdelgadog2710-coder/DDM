# Activation plan · Librería Guindalera

Two segments that work in the CRM and one specified trigger. All figures are as of the CRM's
reference date (1 Dec 2026) and are recalculated live at <https://ddm-six.vercel.app/segments>.

**Rule common to everything:** no audience can include anyone who has not given consent.
This is not a checkbox on the screen: the database function that calculates any segment
(`audiencia`, in `supabase/migrations/0007_segmentos_calidad.sql`) always starts from
`v_audiencia_base`, which already excludes them. An automated test tries to request people
without consent and checks that the result is empty.

**What is exported:** CRM code, name, channel and the address for that channel. Nothing else.
No purchases, stage, spend or the other contact detail: a sending tool does not need them, and
every extra field is one more piece of personal data that could leak.

---

## Segment 1 · Consented prospects who have never bought

| | |
|---|---|
| Row of the brief's menu | *Prospect with consent who never bought* → conversion sequence |
| Rule | Stage = Prospect (0 purchases), on the consented audience |
| Size today | **84** of 129 prospects (the other 45 did not give consent) |
| Who they are | They signed up on the website or came to an event, but have not bought |
| Action | Three messages over three weeks: a welcome with the shop's recommendations, an invitation to the next book club or author talk, and a reminder. The incentive is the invitation, not a discount. |
| End | With their first order or receipt the person stops being a Prospect and leaves the segment automatically: nobody has to remove them by hand. |
| How we will know it worked | % making their first purchase within 60 days, group that receives vs. control group (1 in 10, fixed per person). |

## Segment 2 · Consented, no activity in 9 months

| | |
|---|---|
| Row of the brief's menu | *Consented, no interaction in nine months* → reactivation with a defined end |
| Rule | Days without activity (purchase or event attendance) ≥ 270, on the consented audience |
| Size today | **88** of 241 consented people |
| Who does NOT enter | People who never had any activity (47 consented people who only signed up): there is nothing to "reactivate"; they are already in segment 1 |
| Action | Two messages in 30 days: new releases in the genres they used to buy and an invitation to the next event |
| End and suppression | Anyone who neither buys nor comes to an event in the following 60 days stops receiving reactivation messages for 12 months. **Specified, not built:** the CRM does not yet log sends, so suppression would be applied in the sending tool. |
| How we will know it worked | % who buy again or attend an event within 60 days, send vs. control |

### Why this one and not "buys only in the shop and we do not have their email"

That was the original segment 2. When it was built, the data took it apart: **134** people buy
only in the shop without an email, but only **12** have any consent (SMS). The other 122 cannot be
in any audience. The idea is not lost: it becomes a **till process**, not a campaign (when scanning
the member card of someone without an email, ask for it and offer alerts about new volumes in their
series in exchange). It is still saved in the CRM as a segment, to watch it grow once the till
starts asking for the email.

---

## Trigger · The next volume of a series you follow comes out

| | |
|---|---|
| Row of the brief's menu | The closest is *Bought a product with a known replacement cycle*: here the "next product" and its date are known in advance |
| Event that starts it | The publication date of a book in a series (catalogue: `libro.saga`, `libro.tomo`, `libro.fecha_publicacion`) |
| Who enters | Anyone who bought volume N-1 and does not yet have volume N |
| Excluded | (1) No contact consent. (2) Records flagged for review: if a record mixes two people, the alert would reveal to one what the other bought. (3) Anyone who has already bought volume N. |
| Control group | 1 in 10, fixed per person and series (`en_grupo_control`, a hash: always the same result, no randomness or order of arrival). Does not receive the alert. |
| Message | On publication day: "Volume N is here", with the option to reserve it in the shop |
| How we will know it worked | % buying volume N within 30 days, send vs. control |

**Who would enter today** (view `v_disparador_saga`):

| Launch | Bought the previous volume | No consent | Record to review | Enter |
|---|---:|---:|---:|---:|
| Crónicas del Relojero 5 · 15 Dec 2026 | 17 | 10 | 4 | **3** |
| Inspectora Lasheras 6 · 20 Jan 2027 | 12 | 10 | 1 | **1** |

### The limit that has to be said out loud

With 3 people, the control group of a single launch cannot prove anything: there is nobody in it.
The effect can only be measured **by adding up all of the year's launches**, and even then the
difference has to be reported with its margin of error, not as a bare percentage. Two actions
improve this before any message does:

1. Review the 4 flagged records before 15 December (they are on *Identity and review*).
2. Get consent from people who buy series: in 20 of the 29 cases (person and launch) the reader
   has not given it.

---

## What real measurement would need

- Log sends (who received what and when) as one more interaction type. Without it there is no
  automatic suppression and no clean comparison.
- Compare send and control with a confidence interval (for example, a Wilson interval for each
  proportion). With audiences of under 100 people, the honest conclusion will often be "it cannot
  be known yet".

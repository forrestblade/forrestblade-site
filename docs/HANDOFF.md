# Your website: the owner's manual

**Site:** {{CLIENT_DOMAIN}}
**Prepared for:** {{CLIENT_NAME}}
**Handed off:** {{DATE}}
**Built by:** Forrest Blade · mail@forrestblade.com

Everything in this document is yours. The site does not depend on me to keep
running, and nothing in here requires a technical background. If you can use
email, you can run this website.

---

## 1. What you own (all of it)

Every account below is registered to **your** email address, not mine. I hold
no keys. Keep this table somewhere safe and share it with anyone who takes
over the site later.

| Thing | What it does | Where | Account email |
|---|---|---|---|
| Domain name | Your address on the internet | {{REGISTRAR}} | {{EMAIL}} |
| Hosting | Where the site lives | {{HOST}} | {{EMAIL}} |
| Website code | The site itself | {{REPO_LOCATION}} | {{EMAIL}} |
| Google Analytics 4 | Counts visits and leads | analytics.google.com | {{EMAIL}} |
| Google Tag Manager | The switchboard for measurement | tagmanager.google.com | {{EMAIL}} |
| Google Business Profile | Your listing on Google Maps | business.google.com | {{EMAIL}} |
| Form delivery | Gets contact messages to your inbox | {{FORM_TOOL}} | {{EMAIL}} |

**Renewal dates that matter:** the domain renews on {{DOMAIN_RENEWAL}} and
hosting on {{HOSTING_RENEWAL}}. If the domain lapses, the site and your email
can go down — set the renewal to auto-pay today if you haven't.

---

## 2. The weekly two minutes

Once a week, do these two things. That's the whole job.

1. **Send yourself a test message** through the contact form. It should land
   in {{INBOX}} within a minute or two. If it doesn't, see section 6.
2. **Open the site on your phone.** Front page, one other page. Thirty
   seconds. You're checking that it loads and looks right.

That's it. Everything else is monthly.

---

## 3. The monthly ten minutes: reading your numbers like an admin

Your site measures itself with Google Analytics 4 (GA4). The interface has a
hundred screens; you need three. I've already set up your property so the
trail below works — key events are marked, spam referrals are filtered, and
the snapshot shows what matters.

Go to **analytics.google.com** and pick a date range of the **last 30 days**
(top-right corner). Then answer these three questions:

### Question 1 — How many people found the site?

**Reports → Reports snapshot.** The big number ("Users") is real people, not
bots, not you. Don't obsess over the absolute number; watch whether it rises
or falls month over month. Write it down.

### Question 2 — Where did they come from?

**Reports → Acquisition → Traffic acquisition.** The table shows the source
of each visit in plain categories:

- **Organic search** — they googled something and found you. This grows
  slowly and is the healthiest kind.
- **Direct** — they typed your address or used a bookmark. Often people who
  saw your truck, sign, or card.
- **Organic social** — from your social posts.
- **Referral** — another website linked to you.
- **Paid** — ads, if you're running them.

This table is where ad money gets honest. If you boost a post and "organic
social" doesn't move, the boost didn't work. Now you know.

### Question 3 — How many became leads?

**Reports → Engagement → Key events**, or the "Key events" card on the
snapshot. Your site fires an event called **generate_lead** every time
someone submits the contact form. That number is the site doing its actual
job. Divide it by the Users number from Question 1 — if 200 people visit and
4 get in touch, you're converting at 2%, which is healthy for a local
service business.

### Write the three numbers down

Keep a note on your phone:

```
March: 214 visitors · mostly organic search · 5 leads
April: 232 visitors · social spike from the fair post · 7 leads
```

Twelve lines of that beats any dashboard. After a few months you'll know
your seasons, what marketing moves the numbers, and what to do more of.

### What each event means (your tracking plan)

These are the only things the site records — the full plan is public at
forrestblade.com/how-this-site-is-measured, and your copy is in the project
folder.

| Event | Fires when | Why you care |
|---|---|---|
| `generate_lead` | The contact form is submitted | This is a customer. The one that counts. |
| `cta_click` | Someone clicks a "contact" button | Interest — they reached for the handle. |
| `section_view` | A page section scrolls into view | Which parts of the page people actually reach. |
| `scroll_depth` | 50% / 90% of a page is read | Are people reading or bouncing. |
| `outbound_click` | A link away from your site | Where you're sending people. |

Nothing is recorded until a visitor accepts the cookie banner. That's not a
bug; it's the law working as intended, and your numbers are cleaner for it.

---

## 4. Changing things on the site

**Content you can change yourself:** {{SELF_SERVE_INSTRUCTIONS — e.g. hours,
photos, menu PDF: where and how}}.

**Everything else** (new pages, layout, features): the code lives at
{{REPO_LOCATION}} and any competent web developer can work on it — it's a
standard, boring, well-commented setup on purpose. If you'd like me to do
it, email me what you want; I'll reply with a fixed price and a date before
any work starts. No hourly meters.

---

## 5. Your Google Business Profile

Half of local search is the map pack, not the website. Once a month:

- Add one photo (a job, the shop, the team — phones are fine).
- Reply to every review, including the bad ones. Short and polite beats long.
- Check hours, especially around holidays.

---

## 6. When something looks broken

Work down the list — the fix is usually step 1 or 2:

1. **Form test didn't arrive?** Check spam first. Then check
   {{FORM_TOOL}}'s dashboard — messages are stored there even when email
   delivery hiccups, so nothing is lost.
2. **Site won't load?** Check {{HOST}}'s status page. Nearly always it's a
   brief host issue that resolves itself within the hour.
3. **Numbers look weird in GA4?** A sudden spike of visitors with zero
   engagement is usually a bot wave. It passes. Judge months, not days.
4. **Still stuck?** Email me: mail@forrestblade.com. If it's something I
   built wrong, the fix is free. Full stop.

---

## 7. Plain-words glossary

- **Domain** — your address (yourbusiness.com). You rent it yearly.
- **Hosting** — the computer your site lives on. You rent this too.
- **GA4** — Google's free visitor counter. Yours, on your account.
- **GTM (Tag Manager)** — the switchboard that connects the site to GA4.
  You'll likely never open it; it's documented so a future developer can.
- **Key event** — a visit that did the thing you wanted (a lead).
- **Organic** — people who found you without you paying for the click.

---

*You're the admin now. The site reports to you.*

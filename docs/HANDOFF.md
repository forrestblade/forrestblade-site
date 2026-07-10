# {{CLIENT_DOMAIN}} — owner's guide

**Prepared for:** {{CLIENT_NAME}}
**Date:** {{DATE}}
**Contact:** Forrest Blade · mail@forrestblade.com

This document explains how your website works, what accounts it uses, and
how to check that it's doing its job. None of it requires a technical
background. Keep it with your other business records, and pass it along to
whoever manages the site after you.

---

## 1. Accounts and ownership

Every account below is registered to your email address. I don't hold any
logins you'd need to recover.

| Account | Purpose | Where | Login email |
|---|---|---|---|
| Domain name | Your web address | {{REGISTRAR}} | {{EMAIL}} |
| Hosting | Where the site files live | {{HOST}} | {{EMAIL}} |
| Website code | The site itself | {{REPO_LOCATION}} | {{EMAIL}} |
| Google Analytics 4 | Visitor statistics | analytics.google.com | {{EMAIL}} |
| Google Tag Manager | Connects the site to Analytics | tagmanager.google.com | {{EMAIL}} |
| Google Business Profile | Your Google Maps listing | business.google.com | {{EMAIL}} |
| Form delivery | Sends contact form messages to your inbox | {{FORM_TOOL}} | {{EMAIL}} |

The domain renews on {{DOMAIN_RENEWAL}} and hosting on {{HOSTING_RENEWAL}}.
I'd recommend turning on auto-renew for both if it isn't already on — an
expired domain takes the site (and sometimes email) down with it.

---

## 2. Routine checks

Weekly, or whenever you think of it:

- Submit a test message through your own contact form. It should arrive at
  {{INBOX}} within a couple of minutes.
- Open the site on your phone and make sure it loads normally.

Monthly:

- Read your numbers in Analytics (section 3).
- Update your Google Business Profile (section 5).

---

## 3. Reading your numbers in GA4

Your site uses Google Analytics 4. It has a lot of screens; you only need a
few, and I've set your account up so the paths below work as described.

Sign in at **analytics.google.com** and set the date range (top right) to
the last 30 days.

**How many people visited?**
Go to *Reports → Reports snapshot*. "Users" is the number of real people
who visited. The month-to-month trend matters more than the number itself.

**Where did they come from?**
Go to *Reports → Acquisition → Traffic acquisition*. Each row is a source:

- *Organic search* — found you through Google
- *Direct* — typed the address or used a bookmark
- *Organic social* — came from your social media posts
- *Referral* — clicked a link on another website
- *Paid* — came from ads, if you run any

If you spend money or time promoting the business somewhere, this table
shows whether it brought anyone to the site.

**How many got in touch?**
Go to *Reports → Engagement → Key events*. The event named
`generate_lead` counts contact form submissions. Comparing it to your
visitor count gives you a feel for how the site is converting — for a local
service business, a few leads per couple hundred visitors is typical.

It's worth keeping a simple note each month with those three things:
visitors, main source, leads. After a few months the note becomes the most
useful report you have, because it shows your own seasons and which
marketing efforts actually moved anything.

**What the site records.** These are the only events the site sends to
Analytics. A copy of the full tracking plan is in your project folder.

| Event | When it fires |
|---|---|
| `generate_lead` | Someone submits the contact form |
| `cta_click` | Someone clicks a contact button |
| `section_view` | A section of a page scrolls into view |
| `scroll_depth` | A visitor reads past 50% / 90% of a page |
| `outbound_click` | Someone clicks a link that leaves your site |

Visitors are only counted after they accept the cookie banner, so your
numbers understate traffic somewhat. That's normal for a site with a real
consent banner, and it affects every month equally, so trends stay
meaningful.

---

## 4. Making changes to the site

Things you can update yourself: {{SELF_SERVE_INSTRUCTIONS — e.g. hours,
photos, menu PDF: where and how}}.

For anything else — new pages, layout changes, added features — the code is
at {{REPO_LOCATION}}. It's a standard setup with comments throughout, so
any web developer can work on it. If you'd like me to make the change,
email me a description and I'll reply with a price and a completion date
before any work starts.

---

## 5. Google Business Profile

For local businesses, the Google Maps listing brings in as many people as
the website does, so it's worth a few minutes a month:

- Add a recent photo now and then. Phone photos are fine.
- Reply to reviews, including negative ones. A short, courteous reply reads
  well to the next person browsing.
- Double-check your listed hours around holidays.

---

## 6. If something isn't working

1. **A form test didn't arrive.** Check your spam folder first. Messages
   are also stored in {{FORM_TOOL}}'s dashboard, so even if an email went
   missing, the message itself isn't lost.
2. **The site won't load.** Check {{HOST}}'s status page. Most outages are
   on the hosting side and resolve within the hour without any action.
3. **Analytics looks strange.** A one-day spike of visitors who don't do
   anything is usually automated traffic passing through. Look at the month
   rather than the day before drawing conclusions.
4. **Anything else**, or any of the above persisting: email me at
   mail@forrestblade.com. If something I set up isn't behaving the way this
   document says it should, I'll fix it at no charge.

---

## 7. Terms used in this document

- **Domain** — your web address (yourbusiness.com), rented yearly from a
  registrar.
- **Hosting** — the server your site's files live on, also rented.
- **GA4** — Google Analytics 4, the free visitor statistics tool.
- **Tag Manager (GTM)** — the tool that connects your site to Analytics.
  You won't need to open it; it's documented for whoever maintains the site
  in the future.
- **Key event** — a visit that resulted in something you care about, like a
  form submission.
- **Organic traffic** — visitors who found you without a paid ad.

/*
 * The words of the demo's community: the customers who write in it, the
 * discussion categories and threads, and the support tracker's labels and
 * issues. The shapes are in app/demo/community-types.ts. Threads and issues
 * are listed oldest first.
 */

import type { DemoCategory, DemoIssue, DemoLabel, DemoMember, DemoThread } from "./community-types";

export const DEMO_MEMBERS: DemoMember[] = [
  { key: "dale", name: "Dale Hutchins", email: "dale@hutchinsprecision.test" },
  { key: "rosa", name: "Rosa Villanueva", email: "rosa@villanuevacnc.test" },
  { key: "hank", name: "Hank Brodeur", email: "hank@brodeurtool.test" },
  { key: "mei", name: "Mei Tanaka", email: "mei@ridgelinemachining.test" },
  { key: "ted", name: "Ted Kowalczyk", email: "ted@kowalczykmfg.test" },
  { key: "lena", name: "Lena Achterberg", email: "lena@fourflutemachine.test" },
  { key: "omar", name: "Omar Haddad", email: "omar@haddadscrewmachine.test" },
  { key: "gwen", name: "Gwen Pruitt", email: "gwen@pruittandsons.test" },
  { key: "raj", name: "Raj Venkataraman", email: "raj@tricountyturning.test" },
  { key: "bea", name: "Bea Lundgren", email: "bea@lundgrenmillworks.test" },
  { key: "cole", name: "Cole Whitaker", email: "cole@whitakerfab.test" },
  { key: "nina", name: "Nina Sorokin", email: "nina@eastbaymachine.test" },
  { key: "saul", name: "Saul Mendez", email: "saul@mendezmold.test" },
  { key: "tess", name: "Tess Abernathy", email: "tess@coppercreekcnc.test" },
];

export const DEMO_CATEGORIES: DemoCategory[] = [
  {
    slug: "announcements",
    name: "Announcements",
    description: "Releases and notices from the SaaS team.",
  },
  {
    slug: "quoting",
    name: "Quoting",
    description: "Building a quote: operations, setup and run time, quantity breaks, approvals and the PDF.",
  },
  {
    slug: "rates-and-materials",
    name: "Rates and Materials",
    description: "Machine rates, setup rates, material prices and how shops keep their rate tables current.",
  },
  {
    slug: "integrations",
    name: "Integrations",
    description: "ERP export, CSV import and single sign-on.",
  },
  {
    slug: "ideas",
    name: "Ideas",
    description: "Changes you would like to see in the app, and why your shop needs them.",
  },
];

export const DEMO_LABELS: DemoLabel[] = [
  { name: "bug", color: "danger", description: "The app does something other than what it says." },
  { name: "feature request", color: "accent", description: "A change or addition to the app." },
  { name: "question", color: "info", description: "How to do something in the app." },
  { name: "billing", color: "warning", description: "Seats, invoices, renewals and refunds." },
  { name: "export", color: "neutral", description: "The ERP export and other CSV exports." },
  { name: "pdf", color: "neutral", description: "The layout and content of the quote PDF." },
  { name: "sso", color: "neutral", description: "Single sign-on on the Business plan." },
  { name: "needs repro", color: "warning", description: "We could not reproduce it yet and need more detail." },
];

export const DEMO_THREADS: DemoThread[] = [
  {
    category: "announcements",
    author: "maren",
    title: "Welcome, and how this community works",
    pinned: true,
    daysAgo: 330,
    body: `Welcome. This board is for the people who quote parts with the app: estimators, owners and office managers.

A few notes on how we run it:

1. **Discussions** are for how you quote. How you model setup, what breaks you offer, how you price anodize. Other shops answer here as often as we do.
2. **The support tracker** is for something that is wrong or missing in the app. One problem per issue. Priya reads every issue the day it comes in.
3. Anything with an invoice, a card or your customer list in it goes in a **private** issue. Only you and our staff read a private issue.
4. Post real numbers when you can. "Setup 1.5 hours, 4 minutes a part, quantity 10, 50, 250" gets a useful answer. "My price looks wrong" does not.

Theo answers billing questions. Priya and I answer the rest.`,
    replies: [
      {
        author: "dale",
        daysAgo: 328,
        body: "Good to have a place for this. We are a nine person shop, two estimators, mostly 6061 and 304 work for pump companies. I will post our setup question in Quoting.",
      },
      {
        author: "omar",
        daysAgo: 321,
        body: "Screw machine shop here, 14 spindles. Most of our quotes are 5,000 pieces and up, so expect questions about four decimal prices.",
        answers: [
          {
            author: "maren",
            daysAgo: 320.5,
            body: "Ask them. High volume turning is about a third of our customers.",
          },
        ],
      },
    ],
  },
  {
    category: "quoting",
    author: "dale",
    title: "How do you model setup time across quantity breaks?",
    daysAgo: 318,
    body: `We have always buried setup in the run time on our spreadsheet, which makes the quantity 10 price too low and the quantity 250 price too high.

In the app I entered one operation like this:

- Setup: 1.5 hours
- Run: 4 minutes a part
- Machine rate: $85 an hour
- Material: $2.10 a part (6061-T6, 1.5 inch round, 2.25 long)

Is the setup charged once per lot and divided by the quantity at each break? I want to be sure before I send the first quote from it.`,
    replies: [
      {
        author: "priya",
        daysAgo: 317.5,
        body: `Yes. Setup is a cost of the lot, so each quantity break divides it by its own quantity. Run time and material are costs of the part.

With your numbers, setup is 1.5 x $85 = $127.50 and run is 4/60 x $85 = $5.67 a part:

| Quantity | Setup per part | Run | Material | Unit price before markup |
|---|---|---|---|---|
| 10 | $12.75 | $5.67 | $2.10 | $20.52 |
| 50 | $2.55 | $5.67 | $2.10 | $10.32 |
| 100 | $1.28 | $5.67 | $2.10 | $9.04 |
| 250 | $0.51 | $5.67 | $2.10 | $8.28 |

Open the quote and click a break's unit price to see this breakdown for that break.`,
      },
      {
        author: "dale",
        daysAgo: 317,
        body: "That matches what I worked out by hand. Thank you. The click on the unit price is what I was missing.",
      },
      {
        author: "hank",
        daysAgo: 315,
        body: "One thing to watch: if the 250 lot will not run in one shift you have a second setup for the vise jaws next morning. We add a 0.3 hour setup on a second operation line called Restart for any lot over 6 hours of run time.",
        answers: [
          {
            author: "dale",
            daysAgo: 314.5,
            body: "Good point. Our 250 lot is 16.7 hours, so that is two restarts. Adding it.",
          },
        ],
      },
      {
        author: "ted",
        daysAgo: 268,
        body: "Late to this, but I had the same question and the per break breakdown answered it. What confused me was that the operations table shows setup once, with no quantity next to it.",
      },
      {
        author: "priya",
        daysAgo: 267,
        body: "Ted, the operations table now says \"per lot\" next to the setup column for that reason.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "rosa",
    title: "Machine rate: do you include the operator?",
    daysAgo: 309,
    body: "Setting up our rate table. For the vertical mills, is the rate you enter the machine alone or machine plus operator? We pay $31 an hour loaded for operators and one operator runs two machines on long jobs.",
    replies: [
      {
        author: "gwen",
        daysAgo: 308,
        body: "We put the operator in. $78 for the 3-axis mills, $72 for the lathes. Keeping labor separate made every quote a debate about how many machines the operator was tending that day.",
      },
      {
        author: "saul",
        daysAgo: 307.5,
        body: "Mold shop, so the opposite. Our CNC rate is machine only at $55 and we add a labor operation, because a lot of our hours are a toolmaker at a bench with no machine running.",
      },
      {
        author: "priya",
        daysAgo: 307,
        body: "The app does not care which you choose. A rate is dollars per hour for a row in the rate table. If you want a tended rate and an untended rate for the same mill, add two rows, for example \"VMC tended\" at $78 and \"VMC lights out\" at $48, and pick the row on each operation.",
      },
      {
        author: "rosa",
        daysAgo: 306,
        body: "Two rows it is. Thanks all.",
      },
    ],
  },
  {
    category: "quoting",
    author: "hank",
    title: "Minimum lot charge for small orders",
    daysAgo: 300,
    body: "We will not open a job for under $350. On the spreadsheet I typed that over the total by hand. Where does a minimum go in the app?",
    replies: [
      {
        author: "priya",
        daysAgo: 299.5,
        body: "Settings, Quoting, Minimum lot charge. Enter 350. On any quantity break where quantity x unit price comes out under $350, the quote shows the lot price as $350 and prints \"Minimum lot charge applies\" under that break. The breaks above the minimum are not changed.",
      },
      {
        author: "hank",
        daysAgo: 299,
        body: "Found it. Can I set a different minimum for one customer? We have one who sends 2 piece repair orders every week and we agreed on $200.",
        answers: [
          {
            author: "priya",
            daysAgo: 298.5,
            body: "Yes. Open the customer, Pricing, and enter 200 as that customer's minimum. The customer's minimum is used in place of the shop's on their quotes.",
          },
        ],
      },
      {
        author: "tess",
        daysAgo: 201,
        body: "For anyone who finds this later: the minimum was not applied when the quote had a single break at quantity 1. That is fixed now.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "mei",
    title: "6061-T6 bar went up 9%, how do I update every price at once?",
    daysAgo: 290,
    body: "Our supplier raised 6061-T6 round bar 9% effective the first of the month. I have 31 material rows that are 6061 in different diameters. Do I edit each one?",
    replies: [
      {
        author: "priya",
        daysAgo: 289.5,
        body: "No. In the material table, filter by grade 6061-T6, select all 31 rows, and choose Adjust price. Enter 9 and pick percent. You get a preview with the old and new price per pound for each row before you confirm.",
      },
      {
        author: "mei",
        daysAgo: 289,
        body: "Done in about a minute. Does that change quotes I already sent?",
        answers: [
          {
            author: "priya",
            daysAgo: 288.5,
            body: "No. A sent quote keeps the material price it was sent with. Drafts and new quotes use the new price.",
          },
        ],
      },
      {
        author: "cole",
        daysAgo: 270,
        body: "We export the table to CSV, change it in a spreadsheet and import it again. One warning for anyone in Europe: our file used a comma as the decimal mark and the import rejected it. That is fixed, see {{csv-import-rejects-rate-table-with-comma-decimals}}.",
      },
    ],
  },
  {
    category: "ideas",
    author: "ted",
    title: "Export accepted quotes to our ERP",
    daysAgo: 280,
    body: `When a customer accepts a quote, our office manager types the part number, revision, quantity and price into our ERP to open the job. She did 212 of those last year and we found 9 typing mistakes, two of them on price.

A CSV of accepted quotes that our ERP can import would remove that step. We do not need a live connection. A file once a day is enough.`,
    replies: [
      {
        author: "bea",
        daysAgo: 279,
        body: "Same here. One row per accepted line, with the customer PO number if they typed one on the accept page.",
      },
      {
        author: "maren",
        daysAgo: 278,
        body: "We hear this from most shops over five people. Tell us which columns your ERP import needs and whether it wants one row per quote or one row per part.",
      },
      {
        author: "ted",
        daysAgo: 277.5,
        body: "One row per part. Customer code, part number, revision, description, quantity, unit price, due date, PO number.",
      },
      {
        author: "maren",
        daysAgo: 150,
        body: "This is released on the Business plan. An accepted quote can be exported as CSV, one row per accepted line, from the Accepted list or on a daily schedule. The work was tracked in {{export-accepted-quotes-as-csv-for-erp}}.",
      },
    ],
  },
  {
    category: "quoting",
    author: "lena",
    title: "Outside processing: anodize is priced per lot, not per part",
    daysAgo: 268,
    body: `Our anodizer charges a $95 minimum per lot for Type II clear, or $1.10 a part, whichever is more. So for 10 parts it is $9.50 a part and for 250 parts it is $1.10 a part.

Right now I add it as an operation with a made up machine called Anodize, and I change the time on each break until the dollars come out. That is slow and I got it wrong once. How do other shops enter outside processing?`,
    replies: [
      {
        author: "gwen",
        daysAgo: 267,
        body: "Same trick here, a fake machine at $60 an hour. It does not work when the vendor has a minimum.",
      },
      {
        author: "omar",
        daysAgo: 266,
        body: "We put plating in the material cost per part and take the loss on small lots. Not proud of it.",
      },
      {
        author: "maren",
        daysAgo: 240,
        body: `There is now an outside processing line. You enter the vendor's price per part, the vendor's lot minimum and your markup. Each quantity break uses the larger of quantity x price per part and the minimum.

With Lena's numbers and a 15% markup, quantity 10 is $95.00 + 15% = $109.25 for the lot, and quantity 250 is $275.00 + 15% = $316.25. The request was {{outside-processing-line-for-anodize}}.`,
        answers: [
          {
            author: "lena",
            daysAgo: 239.5,
            body: "Moved our six anodize templates over this morning. The fake machine is deleted.",
          },
        ],
      },
    ],
  },
  {
    category: "quoting",
    author: "omar",
    title: "Scrap allowance: percent on material, or extra parts?",
    daysAgo: 258,
    body: "On a 5,000 piece brass job we plan on 3% scrap plus 25 setup pieces. Does the scrap allowance on a quote add to the material only, or does it add run time for the extra parts too?",
    replies: [
      {
        author: "priya",
        daysAgo: 257.5,
        body: "It adds parts. A 3% scrap allowance on a break of 5,000 makes the quote cost 5,150 parts of material and run time, and divides that cost by the 5,000 parts you sell. Setup pieces are a separate field on the operation, a count, so 25 there adds 25 more parts on that operation.",
      },
      {
        author: "omar",
        daysAgo: 257,
        body: "So 5,175 parts of material on the first op. That is what we do on paper. Good.",
      },
      {
        author: "raj",
        daysAgo: 255,
        body: "We set scrap by material on the material row, 2% for brass and aluminum, 5% for 17-4. The quote picks it up and I can still change it on one quote.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "gwen",
    title: "Hourly rate for a 5-axis mill compared with a 3-axis",
    daysAgo: 247,
    body: "We took delivery of our first 5-axis. What are shops charging per hour compared with a 3-axis vertical?",
    replies: [
      {
        author: "saul",
        daysAgo: 246.5,
        body: "$125 for the 5-axis, $80 for the 3-axis. Midwest, mold work.",
      },
      {
        author: "nina",
        daysAgo: 246,
        body: "$140 and $90. Our setup rate on the 5-axis is the same $140 because the programmer is standing at the machine.",
      },
      {
        author: "dale",
        daysAgo: 245,
        body: "Work the rate out from the payment, tooling and the hours you expect to sell. Ours came to $118 at 1,400 sold hours a year. At 900 hours it would need to be $160.",
      },
    ],
  },
  {
    category: "quoting",
    author: "raj",
    title: "Rounding unit prices to four decimals for high volume turned parts",
    daysAgo: 236,
    body: "A brass fitting we quote at 25,000 pieces costs out at $0.4137. The quote shows $0.41. On 25,000 pieces that rounding is $92.50 we do not bill. Is there a setting?",
    replies: [
      {
        author: "priya",
        daysAgo: 235,
        body: "Not yet, and it is being built now. Omar and Raj both asked. Follow {{unit-price-rounds-to-two-decimals}} and you will get a note when the setting is in the app.",
      },
      {
        author: "omar",
        daysAgo: 234.5,
        body: "Until then I quote these per hundred. $41.37 per 100 on the description line.",
      },
      {
        author: "priya",
        daysAgo: 219,
        body: "The setting is in. Settings, Quoting, Unit price decimals: 2, 3 or 4. You can also set it on one customer. The lot price is always quantity x the unit price shown, rounded to the cent.",
        answers: [
          {
            author: "raj",
            daysAgo: 218.5,
            body: "Set to 4 for our two fittings customers. $0.4137 x 25,000 = $10,342.50 on the PDF. Thank you.",
          },
        ],
      },
    ],
  },
  {
    category: "announcements",
    author: "priya",
    title: "PDF layout update: the logo, long quotes, and what your customer sees",
    locked: true,
    daysAgo: 226,
    body: `The quote PDF changed this week. Three things:

1. **Long quotes keep the logo.** A quote with more than 12 lines pushed the logo off the top of page one. Fixed in {{pdf-cuts-off-logo-over-12-lines}}.
2. **Machine rates are never printed.** For four days the PDF showed a Rate column with your hourly machine rate on each operation. That was our mistake, tracked in {{pdf-shows-internal-machine-rate}}. The column is removed. If you sent a quote between those dates, open it and choose Send again to replace the PDF behind the customer's link.
3. **Page numbers.** Every page prints "Page 2 of 3" at the bottom right.

Your customer sees the part, material, drawing and revision, the quantity breaks with unit and lot price, lead time, validity date and your terms. Setup time, run time and rates stay in the app.`,
    replies: [
      {
        author: "bea",
        daysAgo: 225.5,
        body: "Thank you for saying plainly what happened with the rate column. We sent two quotes in that window and have replaced both.",
      },
      {
        author: "priya",
        daysAgo: 225,
        body: "Locking this thread. If your PDF does not match what is described here, open an issue with the quote number.",
      },
    ],
  },
  {
    category: "integrations",
    author: "bea",
    title: "CSV columns for importing a rate table",
    daysAgo: 215,
    body: `I could not find the column list for the rate table import in one place, so here is what worked for us. The first row is the header.

\`\`\`csv
machine,rate_per_hour,setup_rate_per_hour,notes
VMC 3-axis,82.00,82.00,Two machines
VMC 5-axis,128.00,128.00,
CNC lathe,74.00,74.00,
Swiss lathe,96.00,110.00,Setup by lead only
Wire EDM,65.00,90.00,
Bench,48.00,,Deburr and assembly
\`\`\`

Notes from doing it twice:

1. An empty setup rate means "same as the rate per hour".
2. A machine name that already exists is updated. A new name is added. Nothing is deleted by an import.
3. No dollar signs and no thousands separators.

Is that right, Priya?`,
    replies: [
      {
        author: "priya",
        daysAgo: 214.5,
        body: "All three are right. Two additions. The file must be UTF-8, which matters if a machine name has an accent. And a comma as the decimal mark is accepted when the fields are separated by semicolons, since {{csv-import-rejects-rate-table-with-comma-decimals}}.",
      },
      {
        author: "ted",
        daysAgo: 213,
        body: "Does the import tell you what it changed?",
        answers: [
          {
            author: "priya",
            daysAgo: 212.5,
            body: "Yes. Before you confirm, it lists each row as added, updated with the old and new rate, or unchanged.",
          },
        ],
      },
      {
        author: "mei",
        daysAgo: 210,
        body: "Saving this. The empty setup rate rule is the one I got wrong.",
      },
    ],
  },
  {
    category: "quoting",
    author: "cole",
    title: "Quote validity: 30 days, or tied to the material quote?",
    daysAgo: 205,
    body: "Default validity in the app is 30 days. Our 304 plate supplier only holds a price for 10 days right now. What validity are you putting on quotes with a lot of material in them?",
    replies: [
      {
        author: "nina",
        daysAgo: 204.5,
        body: "15 days when material is more than 40% of the price, 30 otherwise.",
      },
      {
        author: "hank",
        daysAgo: 204,
        body: "30 days on everything, plus a line in the terms: \"Material priced at time of quote. Price subject to review if material cost changes more than 5% before order.\" We have used it twice in three years.",
      },
      {
        author: "priya",
        daysAgo: 203,
        body: "You can set validity on one quote without changing the default. Open the quote, Terms, Valid for. The accept link stops working at the end of the last valid day in your shop's time zone.",
      },
      {
        author: "cole",
        daysAgo: 202,
        body: "Going with 14 days on plate jobs and Hank's sentence in the terms.",
      },
    ],
  },
  {
    category: "ideas",
    author: "nina",
    title: "Let the customer pick the quantity when they accept",
    daysAgo: 195,
    body: "We send breaks at 25, 50 and 100. The customer clicks Accept and then emails us to say which quantity. Could the accept page ask?",
    replies: [
      {
        author: "priya",
        daysAgo: 194.5,
        body: "It does when the quote has more than one break. The accept page shows a row for each break and the customer picks one before the Accept button is enabled. Which quote was this? If it accepted with no quantity chosen, that is a bug.",
      },
      {
        author: "nina",
        daysAgo: 194,
        body: "My mistake. The buyer accepted from the PDF by replying to the email, and never opened the link. Is there a way to record that myself?",
        answers: [
          {
            author: "priya",
            daysAgo: 193.5,
            body: "Yes. Open the quote, choose Mark accepted, pick the break and type the PO number. The history shows that you recorded it and when.",
          },
        ],
      },
      {
        author: "tess",
        daysAgo: 190,
        body: "A quantity between two breaks would be useful too. Buyers ask for 60 when we quoted 50 and 100.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "saul",
    title: "Tool steel: price H13 and P20 by the pound, or by the block?",
    daysAgo: 186,
    body: "Our steel comes as sawn blocks quoted per block by the supplier, not per pound. The material table wants a price per pound. How are mold shops entering H13 and P20?",
    replies: [
      {
        author: "priya",
        daysAgo: 185,
        body: "Use the Purchased blank material type. It takes a price per piece and no weight. You type the supplier's block price on the quote, and the material table holds your markup for that type.",
      },
      {
        author: "saul",
        daysAgo: 184.5,
        body: "That is it. A 6 x 8 x 14 block of P20 at $412 plus 12%. Thanks.",
      },
    ],
  },
  {
    category: "integrations",
    author: "hank",
    title: "SSO setup notes for a small shop",
    daysAgo: 177,
    body: `We moved to Business for the two plant rate tables and turned on single sign-on while we were at it. Notes for the next shop, since none of us is an IT person:

1. Settings, Security, Single sign-on gives you two values to paste into your identity provider: the sign-in URL and the entity ID.
2. Your identity provider gives you a metadata URL. Paste that into the app.
3. The email address the provider sends must match the email on the estimator's seat, including capital letters in our case.
4. Keep one owner account on a password until SSO works, or you can lock yourself out. The app warns you about this.

Step 3 cost us an afternoon.`,
    replies: [
      {
        author: "priya",
        daysAgo: 176,
        body: "Thank you for writing this up. On step 3, the match should not depend on capital letters. I am looking at why it did for you.",
      },
      {
        author: "hank",
        daysAgo: 170,
        body: "The capital letter problem was the sign-in loop I reported in {{sso-login-loops-back-to-sign-in}}. Fixed now. Marcy@ and marcy@ both sign in.",
      },
      {
        author: "bea",
        daysAgo: 168,
        body: "Does SSO change the seat count? We have 4 estimators and 11 people in the company directory.",
        answers: [
          {
            author: "theo",
            daysAgo: 167.5,
            body: "No. You pay for estimator seats. A person in your directory who has no seat can sign in only if you invite them, and an approver who does not write quotes does not use a seat.",
          },
        ],
      },
      {
        author: "nina",
        daysAgo: 160,
        body: "Followed these four steps yesterday and it worked the first time. 20 minutes.",
      },
    ],
  },
  {
    category: "quoting",
    author: "tess",
    title: "Approvals: who approves when the owner is on vacation?",
    daysAgo: 168,
    body: "Our owner approves every quote over $5,000 in his head, and now in the app he approves all of them. He is away for two weeks in August. Can a second person approve?",
    replies: [
      {
        author: "priya",
        daysAgo: 167,
        body: "Yes. Settings, Approvals, Approvers takes a list of people. A quote waiting for approval can be approved by any one of them, and the history records who did. An approver does not need an estimator seat.",
      },
      {
        author: "tess",
        daysAgo: 166.5,
        body: "Added our shop foreman. Can he approve from his phone?",
        answers: [
          {
            author: "priya",
            daysAgo: 166,
            body: "Yes. The approval email has the part, the breaks, the margin on each break and an Approve button. It opens in a phone browser.",
          },
        ],
      },
      {
        author: "lena",
        daysAgo: 164,
        body: "We do the same with two approvers. One rule we added ourselves: the person who wrote the quote does not approve it, even if she is on the list.",
      },
    ],
  },
  {
    category: "quoting",
    author: "ines",
    title: "Expired quote links: what does the customer see?",
    daysAgo: 158,
    body: "A buyer told me our link \"did not work\". The quote was 41 days old with 30 day validity. What did she see, and can I turn the link on again without making a new quote?",
    replies: [
      {
        author: "priya",
        daysAgo: 157.5,
        body: "She saw a page with your logo that says the quote expired on the validity date, with the quote number and your shop's phone and email. The prices are not shown after expiry. To turn the link on again, open the quote and choose Extend validity. The link is the same, so her old email works.",
      },
      {
        author: "ines",
        daysAgo: 157,
        body: "Extended it by 14 days and she accepted within the hour. Does extending re-price the material?",
        answers: [
          {
            author: "priya",
            daysAgo: 156.5,
            body: "No. Extending keeps every price. If material has moved, choose Revise in place of Extend, which makes revision B with today's rates and shows you each cost that changed.",
          },
        ],
      },
      {
        author: "omar",
        daysAgo: 155,
        body: "There was a bug last year where links expired at midnight UTC, so a quote good through Friday died Thursday evening in our time zone. That was {{quote-link-expired-before-validity-date}} and it has been right since.",
      },
    ],
  },
  {
    category: "ideas",
    author: "mei",
    title: "Scrap allowance per operation",
    daysAgo: 149,
    body: `Our scrap is not even across a part. On a 17-4 shaft we lose almost nothing in turning and about 4% in grinding, after all the turning cost is already in the part. One scrap percent for the quote understates what a ground reject costs us.

I would like a scrap percent on each operation, so the quote knows a part scrapped at op 40 carries the cost of ops 10 to 30.`,
    replies: [
      {
        author: "raj",
        daysAgo: 148,
        body: "Agree in principle, but I would not keep it up to date on 60 quotes a week. One percent per quote is as much as I can maintain.",
      },
      {
        author: "priya",
        daysAgo: 147,
        body: "We looked at this in {{scrap-allowance-per-operation}} and decided against it for now. Most shops told us what Raj says. What you can do today: put the 4% on the quote and set setup pieces on the grind operation only. Those two together come within about 1% of a per operation model on the shaft you sent us.",
      },
      {
        author: "mei",
        daysAgo: 146,
        body: "Understood. I tried it on the shaft: $48.12 the long way on my spreadsheet, $47.80 your way. Close enough to quote from.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "ted",
    title: "Is your setup rate different from your run rate?",
    daysAgo: 140,
    body: "The rate table has a setup rate per hour next to the run rate. Who uses a different number, and why?",
    replies: [
      {
        author: "bea",
        daysAgo: 139,
        body: "Swiss lathes: $96 run, $110 setup. Only our lead does setups and he costs more than the operators.",
      },
      {
        author: "cole",
        daysAgo: 138.5,
        body: "Same number for both. Fewer arguments.",
      },
    ],
  },
  {
    category: "integrations",
    author: "dale",
    title: "ERP export: the column list and a sample row",
    daysAgo: 131,
    body: `Our ERP consultant asked for the exact columns of the accepted quote export. Posting what I gave him in case it saves someone a phone call.

| Column | Example | Notes |
|---|---|---|
| quote_number | Q-2291 | |
| quote_revision | B | Revision of the quote, not of the drawing |
| customer_code | HYDRO01 | The code on the customer record |
| po_number | 4500118732 | Empty if the buyer did not type one |
| part_number | 0044-1207 | |
| drawing_revision | D | |
| description | Manifold block | |
| material | 6061-T6 | |
| quantity | 100 | The break the customer accepted |
| unit_price | 18.4200 | Always four decimals |
| lot_price | 1842.00 | |
| accepted_on | 2026-08-14 | |
| lead_time_days | 15 | Working days |

One row per accepted line. Outside processing is included in the unit price and is not a row of its own.`,
    replies: [
      {
        author: "priya",
        daysAgo: 130.5,
        body: "That is the list. Columns are always in this order and new columns are only ever added at the end, so an import mapped by position keeps working.",
      },
      {
        author: "bea",
        daysAgo: 128,
        body: "Check your part numbers after the first import. Ours start with zeros and came through without them.",
      },
      {
        author: "priya",
        daysAgo: 120,
        body: "The zeros are fixed. Part numbers are written in quotes so a spreadsheet or an ERP import reads them as text. Details are in {{erp-export-drops-leading-zeros-in-part-numbers}}.",
        answers: [
          {
            author: "dale",
            daysAgo: 119.5,
            body: "Confirmed. 0044-1207 came into our ERP with both zeros this morning.",
          },
        ],
      },
      {
        author: "ted",
        daysAgo: 116,
        body: "Is there a way to get the file every night without clicking?",
        answers: [
          {
            author: "priya",
            daysAgo: 115.5,
            body: "Yes. Settings, Export, Schedule. It emails the day's accepted lines to an address you choose at 6 pm in your time zone. A day with no accepted quotes sends nothing.",
          },
        ],
      },
    ],
  },
  {
    category: "quoting",
    author: "lena",
    title: "Quantity breaks: which do you offer by default?",
    daysAgo: 122,
    body: "Curious what other shops put on a quote when the customer only asks for one quantity.",
    replies: [
      {
        author: "cole",
        daysAgo: 121.5,
        body: "What they asked for, plus double it.",
      },
      {
        author: "omar",
        daysAgo: 121,
        body: "1,000 / 5,000 / 10,000 / 25,000. Bar ends decide the rest.",
      },
      {
        author: "saul",
        daysAgo: 120.5,
        body: "One. It is a mold.",
      },
      {
        author: "gwen",
        daysAgo: 120,
        body: "10, 25, 50, 100. I saved those as the default breaks in Settings so every new quote starts with them.",
      },
      {
        author: "ines",
        daysAgo: 118,
        body: "The asked quantity and one break above it where the setup stops mattering. For most of our parts that is around 50.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "omar",
    title: "Heat treat minimum charges",
    daysAgo: 113,
    body: "Our heat treater went to a $175 furnace minimum for 4140 quench and temper. On a 20 piece order that is $8.75 a part before our markup. Are you passing the full minimum through or spreading it?",
    replies: [
      {
        author: "raj",
        daysAgo: 112,
        body: "Full pass through. The outside processing line does it: $0.85 a pound, $175 minimum, 10% markup. The small lot price shows the customer why they should order 100.",
      },
      {
        author: "tess",
        daysAgo: 111,
        body: "Pass through, and we batch two customers' parts in one furnace load when the spec matches. The quote still carries the full minimum.",
      },
      {
        author: "maren",
        daysAgo: 95,
        body: "Related: Tess asked for the vendor's lead time to print on the quote in {{heat-treat-lead-time-on-quote}}. We are not adding a field for that. Add the vendor's days to the quote's lead time, which is the number your customer cares about.",
      },
    ],
  },
  {
    category: "ideas",
    author: "gwen",
    title: "Part templates per customer",
    daysAgo: 104,
    body: "We have 140 templates and the list is getting long. Most belong to one of five customers. A filter by customer on the template list would help.",
    replies: [
      {
        author: "priya",
        daysAgo: 103,
        body: "The template list has a customer filter now, next to the search box. A template with no customer shows under \"Any customer\".",
      },
      {
        author: "gwen",
        daysAgo: 102.5,
        body: "That was quick. Tagged the big five this morning.",
      },
    ],
  },
  {
    category: "quoting",
    author: "raj",
    title: "How do you quote one part in two material options?",
    daysAgo: 95,
    body: "Customer wants the same bushing priced in 303 and in 316. Same drawing, same ops, different material and about 20% longer cycle in 316. Two quotes, or one?",
    replies: [
      {
        author: "ines",
        daysAgo: 94.5,
        body: "One quote, two lines. Duplicate the line, change the material, bump the run time. The buyer sees both on one PDF and accepts one line.",
      },
      {
        author: "priya",
        daysAgo: 94,
        body: "What Ines said. On the accept page each line has its own checkbox, so the customer can accept the 303 line and leave the 316 line. The line they did not accept is marked lost in the won and lost report unless you exclude it.",
      },
      {
        author: "raj",
        daysAgo: 93,
        body: "One quote, two lines. Sent.",
      },
    ],
  },
  {
    category: "integrations",
    author: "bea",
    title: "SSO: map directory groups to estimator and approver",
    daysAgo: 86,
    body: "We have a group in our directory called Estimating and one called Management. I would like members of Estimating to get an estimator seat and members of Management to be approvers, without me inviting each person. Is that possible?",
    replies: [
      {
        author: "priya",
        daysAgo: 82,
        body: "Not today. Roles are set in the app. Group mapping is planned and Dale asked for the same in {{sso-group-to-role-mapping}}. Add your group names there so we test with real ones.",
      },
      {
        author: "bea",
        daysAgo: 81.5,
        body: "Added. Thank you.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "cole",
    title: "Material prices: per pound, per foot, or per bar?",
    daysAgo: 77,
    body: `Our suppliers quote three ways:

- Plate: per pound
- Round bar: per foot
- Hex and specials: per 12 foot bar

The material table wants one unit. What do you all do?`,
    replies: [
      {
        author: "nina",
        daysAgo: 76.5,
        body: "Everything per pound. I convert once when the supplier's quote arrives. 1.5 inch 6061 round is 2.08 pounds a foot, so $7.90 a foot is $3.80 a pound.",
      },
      {
        author: "priya",
        daysAgo: 76,
        body: "Each material row has its own unit: per pound, per foot or per piece. For a 12 foot bar use per foot and divide the bar price by 12. The quote converts from the blank size you enter on the part.",
      },
      {
        author: "cole",
        daysAgo: 75,
        body: "I did not see the unit on the row. That removes my conversion sheet.",
      },
      {
        author: "omar",
        daysAgo: 74,
        body: "Per foot here, and remember the bar end. We lose 4 inches of every 12 foot bar in the feeder. I put that in as 3% scrap on the material row.",
      },
    ],
  },
  {
    category: "quoting",
    author: "nina",
    title: "Won and lost report: what counts as lost?",
    daysAgo: 68,
    body: "Our win rate in the report dropped from 38% to 29% in a month and nothing changed in the shop. What does the report count as a lost quote?",
    replies: [
      {
        author: "priya",
        daysAgo: 67.5,
        body: `A quote is lost when you mark it lost, or when it expires with no accepted line. A quote still inside its validity period is open and is not in the rate.

Your drop has a second cause. Until recently a revised quote was counted twice, once for revision A as lost and once for revision B. That was {{won-lost-report-counts-revised-quotes-twice}}. The report now counts a quote once, by its latest revision. Open the report again and your last three months will show the corrected rate.`,
      },
      {
        author: "nina",
        daysAgo: 67,
        body: "36% now. We revise a lot of quotes for one aerospace customer, which explains it.",
      },
      {
        author: "hank",
        daysAgo: 66,
        body: "Worth knowing: budgetary quotes drag the rate down. We mark those with the Budgetary checkbox so the report leaves them out.",
      },
    ],
  },
  {
    category: "ideas",
    author: "saul",
    title: "Show a STEP preview next to the drawing",
    daysAgo: 59,
    body: "Half our requests come with a STEP file and no drawing. I attach the STEP to the quote, but the approver cannot see the part without opening CAD. A simple rotating preview on the quote would let him approve from his phone.",
    replies: [
      {
        author: "tess",
        daysAgo: 58,
        body: "Yes please. Even a single picture of the part would do.",
      },
      {
        author: "maren",
        daysAgo: 26,
        body: "Saul opened {{step-file-preview-on-quote}} for this. We have not decided. Tell us on the issue whether a still picture is enough, because that is much less work than a preview you can rotate.",
      },
    ],
  },
  {
    category: "quoting",
    author: "tess",
    title: "First article and inspection time as an operation?",
    daysAgo: 50,
    body: "A new customer requires a first article report on every lot and 100% inspection of two bores. Where do you put that time?",
    replies: [
      {
        author: "lena",
        daysAgo: 49.5,
        body: "Two operations on a rate table row called Inspection at $65. First article is setup time only: 1.25 hours, zero run. The bore check is run time only: 1.5 minutes a part.",
      },
      {
        author: "dale",
        daysAgo: 49,
        body: "Same, and we print \"First article inspection report included\" in the line notes so the buyer sees what the small lot price is paying for.",
      },
      {
        author: "tess",
        daysAgo: 48,
        body: "Setup only for the first article is neat. It lands on the lot, which is where the cost is.",
      },
    ],
  },
  {
    category: "announcements",
    author: "maren",
    title: "Business plan: a rate table for each plant, and the price change log",
    daysAgo: 44,
    body: `Two additions to the Business plan this month.

**A rate table for each plant.** If you run more than one building, each plant has its own machine and setup rates. A quote belongs to one plant and uses that plant's rates. Changing the plant on a draft quote re-prices it and shows you each operation that changed.

**The price change log.** Every change to a rate, a material price or a sent quote's price is recorded with who made it, when, and the old and new value. Owners find it under Settings, Log. It cannot be edited.

Starter and Team are unchanged. Team keeps the revision history on each quote, which shows the cost changes between revisions of that quote.`,
    replies: [
      {
        author: "mei",
        daysAgo: 43,
        body: "We have been waiting for the plant tables. Our second building runs the same lathes at $6 an hour less because the lease is cheaper.",
      },
      {
        author: "lena",
        daysAgo: 42.5,
        body: "Can the log be exported? Our accountant asks for rate changes at year end.",
        answers: [
          {
            author: "maren",
            daysAgo: 42,
            body: "Not yet. You asked in {{price-change-log-export}} and we are building a CSV export of the log.",
          },
        ],
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "ines",
    title: "Plant rate tables: one plant runs a second shift",
    daysAgo: 36,
    body: "Our Northgate building runs two shifts and the annex runs one. The same model of mill costs us less per hour at Northgate because it sells twice the hours. With plant rate tables, is it reasonable to quote the same part at two prices depending on where it runs?",
    replies: [
      {
        author: "mei",
        daysAgo: 35.5,
        body: "We do. $74 at the main plant, $68 at the second. The estimator picks the plant that has capacity that month, and the customer never sees the plant.",
      },
      {
        author: "priya",
        daysAgo: 35,
        body: "That is the use the feature was built for. One caution from an early bug: a quote copied from one plant to the other kept the first plant's rates. That is fixed in {{rate-table-per-plant-not-applied-to-copied-quote}}, and a copy now asks which plant it is for.",
      },
      {
        author: "ines",
        daysAgo: 34,
        body: "Good to know. We copy quotes constantly.",
      },
    ],
  },
  {
    category: "integrations",
    author: "dale",
    title: "Did the export date format change?",
    daysAgo: 29,
    body: "Our nightly import failed on the accepted_on column. Monday's file has 2026-11-23 and Tuesday's has 11/24/2026. Nothing changed on our side.",
    replies: [
      {
        author: "priya",
        daysAgo: 28.5,
        body: "It should always be year-month-day. Bea reported the same in {{erp-export-wrong-date-format}}. It happens when the person who owns the export schedule changes their own date display setting, which should not affect a file. Until it is fixed, leave that person's date display on year-month-day and the file is right.",
      },
      {
        author: "dale",
        daysAgo: 28,
        body: "That is exactly what happened. Our office manager changed her display on Tuesday. Changed it back and last night's file imported.",
      },
    ],
  },
  {
    category: "quoting",
    author: "hank",
    title: "Penny differences between the lines and the PDF total",
    daysAgo: 22,
    body: "A buyer sent a quote back because the two lines add to $59.01 and our total says $59.00. He is right. Lines are $46.88 and $12.13. Anyone else?",
    replies: [
      {
        author: "cole",
        daysAgo: 21.5,
        body: "Yes, I reported it. It only happens with four decimal unit prices.",
      },
      {
        author: "priya",
        daysAgo: 21,
        body: "It is a bug and we are fixing it in {{quote-total-off-by-one-cent}}. The lot prices are $46.875 and $12.125 before rounding. Each line rounds up to the cent, and the total was adding the unrounded amounts. The total will be the sum of the lot prices as printed, so $59.01.",
      },
      {
        author: "hank",
        daysAgo: 20.5,
        body: "Thanks. I told the buyer $59.01 is the number.",
      },
    ],
  },
  {
    category: "ideas",
    author: "rosa",
    title: "Require approval only above a dollar amount",
    daysAgo: 15,
    body: "Approval on every quote slows down the $400 repair jobs. I would like approval only when the largest lot price on the quote is over $2,500, or when margin is under 25%.",
    replies: [
      {
        author: "maren",
        daysAgo: 14.5,
        body: "We are building the dollar amount now. Tess asked in {{approval-threshold-by-quote-value}}. A margin rule is not in the first version. Tell us on the issue if the dollar amount alone would be enough for your shop.",
      },
      {
        author: "rosa",
        daysAgo: 14,
        body: "Dollar amount alone covers 90% of it. Commented there.",
      },
    ],
  },
  {
    category: "rates-and-materials",
    author: "mei",
    title: "Run time under a minute: how do you enter 22 seconds?",
    daysAgo: 9,
    body: "Run time is in minutes. Our Swiss parts run 22 seconds. I enter 0.37 and it works, but I convert every cycle time from the setup sheet by hand.",
    replies: [
      {
        author: "omar",
        daysAgo: 8.5,
        body: "Same. I keep a card on my monitor: 15 s = 0.25, 20 s = 0.33, 30 s = 0.50, 45 s = 0.75.",
      },
      {
        author: "priya",
        daysAgo: 8,
        body: "Mei, you asked for a seconds option in {{run-time-in-seconds-not-minutes}} and it is a fair request. Until it is decided, the run time field accepts 22s as typed and converts it to 0.3667 minutes when you leave the field.",
        answers: [
          {
            author: "mei",
            daysAgo: 7.5,
            body: "I did not know it took 22s. That covers me for now.",
          },
        ],
      },
    ],
  },
  {
    category: "quoting",
    author: "omar",
    title: "Customer wants the setup charge on its own line",
    daysAgo: 5,
    body: "A new customer's purchasing rules say non-recurring charges must be a separate line from the piece price. They want \"Setup: $285.00\" once, and a piece price that is the same at every quantity. Can the PDF do that?",
    replies: [
      {
        author: "priya",
        daysAgo: 4.5,
        body: "Not as a setting yet. Ines asked for it in {{setup-charge-as-separate-line}}. What works today: set the setup time on the operations to zero, and add a second line to the quote with the description Setup charge, quantity 1, priced at $285.00. The piece price is then the same at every break.",
      },
    ],
  },
  {
    category: "integrations",
    author: "gwen",
    title: "Is anyone exporting one row per quantity break?",
    daysAgo: 2.5,
    body: "Our ERP wants every quoted break in its price table, not only the one the customer accepted. So for a quote at 10, 25, 50 and 100, four rows. The export gives me the accepted break only. Has anyone found a way, before I ask for a change?",
    replies: [],
  },
  {
    category: "rates-and-materials",
    author: "raj",
    title: "Scrap factor for titanium 6Al-4V",
    daysAgo: 1.2,
    body: "First titanium job. 6Al-4V bar at $38 a pound, 40 pieces, turned and milled. What scrap percent and how many setup pieces are you carrying on titanium? At that material price I do not want to guess.",
    replies: [],
  },
  {
    category: "quoting",
    author: "bea",
    title: "PDF: can the quantity break table go above the notes?",
    daysAgo: 0.3,
    body: "Our line notes run long because of certification requirements, and the price table ends up on page two. Buyers want the prices on page one. Is the order of the sections on the PDF something I can change?",
    replies: [],
  },
];

export const DEMO_ISSUES: DemoIssue[] = [
  {
    key: "pdf-cuts-off-logo-over-12-lines",
    author: "dale",
    title: "PDF cuts off the logo when the quote has more than 12 lines",
    daysAgo: 298,
    labels: ["bug", "pdf"],
    assignee: "priya",
    body: `Quote Q-0412 has 14 lines. On the PDF the top half of our logo is missing on page one. The same quote with 12 lines prints the logo correctly.

Steps:

1. Open a quote with 12 lines and download the PDF. Logo is complete.
2. Add a 13th line and download again. The logo is cut at the top edge of the page.`,
    comments: [
      {
        author: "priya",
        daysAgo: 297,
        body: "Reproduced with 13 lines. The line table grows upward into the header on page one when it should continue on page two. Working on it.",
      },
      {
        author: "dale",
        daysAgo: 296,
        body: "Thanks. For now I am splitting long quotes in two.",
      },
      {
        author: "priya",
        daysAgo: 289,
        body: "Fixed. Lines past the 12th continue on page two and the header keeps its height. I downloaded Q-0412 again and the logo is complete.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 297 },
      { status: "resolved", by: "priya", daysAgo: 289 },
      { status: "closed", by: "priya", daysAgo: 282, closeReason: "completed" },
    ],
  },
  {
    key: "quantity-break-250-shows-100-price",
    author: "rosa",
    title: "Quantity break at 250 shows the 100 price",
    daysAgo: 291,
    labels: ["bug"],
    assignee: "priya",
    body: "Breaks at 25, 50, 100 and 250. The 250 column shows $12.40, the same as 100. The breakdown for 250 says $11.84, which is what I expect. I added the 250 break after the other three.",
    comments: [
      {
        author: "priya",
        daysAgo: 290.5,
        body: "I see it. A break added after the first save shows the price of the break before it until the quote is saved again. The breakdown is right and the column is wrong. Save the quote once more and it shows $11.84.",
      },
      {
        author: "rosa",
        daysAgo: 290,
        body: "Saving again fixed the display. I nearly sent it at $12.40.",
      },
      {
        author: "priya",
        daysAgo: 286,
        body: "Fixed. A new break is priced as soon as you leave the quantity field.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 290.5 },
      { status: "resolved", by: "priya", daysAgo: 286 },
      { status: "closed", by: "priya", daysAgo: 280, closeReason: "completed" },
    ],
  },
  {
    key: "charged-twice-for-march-renewal",
    author: "hank",
    title: "Charged twice for the March renewal",
    daysAgo: 284,
    isPrivate: true,
    labels: ["billing"],
    body: "Our card statement shows two charges of $180 on March 3 for the Team plan, two seats. We should have one.",
    comments: [
      {
        author: "theo",
        daysAgo: 283.5,
        body: "You are right. The first charge timed out on our side and was retried, and both went through. I refunded the second $180 today. Your bank will show it in 3 to 5 business days.",
      },
      {
        author: "hank",
        daysAgo: 281,
        body: "Refund arrived. Thanks for the quick answer.",
      },
    ],
    steps: [
      { status: "inProgress", by: "theo", daysAgo: 283.5 },
      { status: "closed", by: "theo", daysAgo: 280.5, closeReason: "completed" },
    ],
  },
  {
    key: "csv-import-rejects-rate-table-with-comma-decimals",
    author: "mei",
    title: "CSV import rejects a rate table with comma decimals",
    daysAgo: 277,
    labels: ["bug"],
    assignee: "priya",
    body: `Our sister shop in Germany sent their rate table. The import fails with "rate_per_hour is not a number" on every row.

\`\`\`csv
machine;rate_per_hour;setup_rate_per_hour
Drehmaschine 1;74,50;74,50
Fraese 3-Achs;82,00;82,00
\`\`\``,
    comments: [
      {
        author: "priya",
        daysAgo: 276,
        body: "The import only read a period as the decimal mark. I am changing it to accept a comma when the fields are separated by semicolons, which is how a spreadsheet saves CSV in most of Europe.",
      },
      {
        author: "mei",
        daysAgo: 275.5,
        body: "That is the format. I replaced the commas by hand for now.",
      },
      {
        author: "priya",
        daysAgo: 268,
        body: "Released. Your original file imports with both rows at 74.50 and 82.00.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 276 },
      { status: "resolved", by: "priya", daysAgo: 268 },
      { status: "closed", by: "priya", daysAgo: 262, closeReason: "completed" },
    ],
  },
  {
    key: "setup-time-not-spread-across-quantity-breaks",
    author: "ted",
    title: "Setup time does not look spread across the quantity breaks",
    daysAgo: 270,
    labels: ["question"],
    assignee: "priya",
    body: "I entered 2 hours of setup and the operations table shows 2 hours with no quantity. I expected to see the setup per part at each break. Is the setup being charged on every part?",
    comments: [
      {
        author: "priya",
        daysAgo: 269.5,
        body: "No. Setup is charged once per lot. Each break divides it by its quantity. The operations table shows the lot's setup, and the per part amount is in the breakdown you get by clicking a break's unit price. I agree the table does not say so. I am adding \"per lot\" to the setup column heading.",
      },
      {
        author: "ted",
        daysAgo: 269,
        body: "Found the breakdown. $17.00 a part at 10 and $1.70 at 100. That is right.",
      },
    ],
    steps: [
      { status: "resolved", by: "priya", daysAgo: 269.5 },
      { status: "closed", by: "priya", daysAgo: 263, closeReason: "completed" },
    ],
  },
  {
    key: "add-second-estimator-seat-mid-cycle",
    author: "lena",
    title: "What do we pay if we add a second estimator seat mid cycle?",
    daysAgo: 262,
    isPrivate: true,
    labels: ["billing", "question"],
    body: "We are on Team with one seat, renewing on the 18th. A second estimator starts Monday the 4th. Do we pay a full month for her seat?",
    comments: [
      {
        author: "theo",
        daysAgo: 261.5,
        body: "No. A seat added mid cycle is charged for the days left in the cycle. From the 4th to the 18th is 14 days of a 30 day cycle, so $90 x 14/30 = $42.00 today, then $180 for two seats on the 18th.",
      },
      {
        author: "lena",
        daysAgo: 261,
        body: "Clear. Adding the seat Monday.",
      },
    ],
    steps: [{ status: "closed", by: "theo", daysAgo: 260, closeReason: "completed" }],
  },
  {
    key: "quote-link-expired-before-validity-date",
    author: "omar",
    title: "Quote link expired the evening before the validity date",
    daysAgo: 255,
    labels: ["bug"],
    assignee: "priya",
    body: "Quote Q-0877 is valid through Friday. The customer opened the link Thursday at 6:10 pm Central and got the expired page. I extended it by hand so he could accept.",
    comments: [
      {
        author: "priya",
        daysAgo: 254.5,
        body: "The link was expiring at the start of the validity date in UTC, which is 6 pm Thursday in Central time. It should expire at the end of the validity date in your shop's time zone. Fixing it.",
      },
      {
        author: "omar",
        daysAgo: 254,
        body: "That lines up to the minute.",
      },
      {
        author: "priya",
        daysAgo: 249,
        body: "Fixed. A quote valid through Friday now accepts until 11:59 pm Friday in the time zone set under Settings, Shop.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 254.5 },
      { status: "resolved", by: "priya", daysAgo: 249 },
      { status: "closed", by: "priya", daysAgo: 243, closeReason: "completed" },
    ],
  },
  {
    key: "outside-processing-line-for-anodize",
    author: "gwen",
    title: "Outside processing line with a vendor minimum, for anodize and plating",
    daysAgo: 248,
    labels: ["feature request"],
    assignee: "maren",
    body: `We send out anodize, black oxide and passivation. Each vendor has a price per part and a lot minimum. Today we fake it with a machine at an hourly rate, which cannot express a minimum.

What we need on a quote line:

1. Vendor price per part (or per pound)
2. Vendor lot minimum
3. Our markup percent
4. Each quantity break uses whichever of 1 and 2 is larger`,
    comments: [
      {
        author: "maren",
        daysAgo: 247,
        body: "This is the request we get most. We are building it as its own line type on the quote, with the four things you list.",
      },
      {
        author: "lena",
        daysAgo: 246,
        body: "We need this too. Type II clear, $95 minimum, $1.10 a part.",
      },
      {
        author: "gwen",
        daysAgo: 245,
        body: "One more: the vendor's days should add to our lead time, or at least be visible to the estimator.",
      },
      {
        author: "maren",
        daysAgo: 221,
        body: "Released. Add line, Outside processing. Price per part or per pound, lot minimum, markup. The estimator sees a vendor days field. It is not printed on the PDF.",
      },
    ],
    steps: [
      { status: "inProgress", by: "maren", daysAgo: 247 },
      { status: "resolved", by: "maren", daysAgo: 221 },
      { status: "closed", by: "maren", daysAgo: 214, closeReason: "completed" },
    ],
  },
  {
    key: "unit-price-rounds-to-two-decimals",
    author: "raj",
    title: "Unit price rounds to two decimals, we need four",
    daysAgo: 240,
    labels: ["feature request"],
    assignee: "priya",
    body: "On 25,000 pieces at a cost of $0.4137 the quote shows $0.41 and a lot price of $10,250.00. The real number is $10,342.50. Please allow three or four decimals on the unit price.",
    comments: [
      {
        author: "priya",
        daysAgo: 239,
        body: "Agreed. We are adding a setting for 2, 3 or 4 decimals, for the shop and for one customer. The lot price will be quantity x the unit price as shown.",
      },
      {
        author: "omar",
        daysAgo: 238,
        body: "We need this as well. Nearly everything we make is under a dollar.",
      },
      {
        author: "priya",
        daysAgo: 219,
        body: "Released. Settings, Quoting, Unit price decimals.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 239 },
      { status: "closed", by: "priya", daysAgo: 219, closeReason: "completed" },
    ],
  },
  {
    key: "pdf-shows-internal-machine-rate",
    author: "bea",
    title: "PDF shows our internal machine rate to the customer",
    daysAgo: 232,
    labels: ["bug", "pdf"],
    assignee: "priya",
    body: "The PDF I downloaded this morning has a Rate column in the operations section showing $96.00 and $110.00. Those are our hourly rates. A customer must never see them. Last week's PDFs did not have this column.",
    comments: [
      {
        author: "priya",
        daysAgo: 231.8,
        body: "This is serious and it is ours. The column came in four days ago with the layout change for {{pdf-cuts-off-logo-over-12-lines}}. I have turned the column off for every shop as of ten minutes ago. Next I am finding every quote sent in those four days so we can tell each shop.",
      },
      {
        author: "bea",
        daysAgo: 231.5,
        body: "Thank you. We sent two quotes in that time. How do I replace the PDF the customer already has a link to?",
      },
      {
        author: "priya",
        daysAgo: 228,
        body: "Open each quote and choose Send again. The link stays the same and serves the new PDF. The operations section is now built from a list of customer fields only, so a new internal field cannot print unless we add it to that list. 37 quotes across 11 shops were affected and each shop has an email from Maren.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 231.8 },
      { status: "resolved", by: "priya", daysAgo: 228 },
      { status: "closed", by: "priya", daysAgo: 222, closeReason: "completed" },
    ],
  },
  {
    key: "invoice-missing-our-tax-id",
    author: "cole",
    title: "Invoice is missing our tax ID",
    daysAgo: 225,
    isPrivate: true,
    labels: ["billing"],
    body: "Our bookkeeper needs our tax ID printed on your invoices to us. Invoice 2026-0311 does not have it. Where do I enter it?",
    comments: [
      {
        author: "theo",
        daysAgo: 224,
        body: "Settings, Billing, Invoice details has a Tax ID field. I entered the number from your email and issued invoice 2026-0311 again with it. New invoices will carry it.",
      },
      {
        author: "cole",
        daysAgo: 223.5,
        body: "Got the new copy. Thanks.",
      },
    ],
    steps: [{ status: "closed", by: "theo", daysAgo: 223, closeReason: "completed" }],
  },
  {
    key: "four-decimal-unit-prices",
    author: "nina",
    title: "Four decimal unit prices",
    daysAgo: 218,
    labels: ["feature request"],
    assignee: "priya",
    body: "We quote small pins at $0.0825 each. Two decimals shows $0.08.",
    comments: [
      {
        author: "priya",
        daysAgo: 217.5,
        body: "This is a duplicate of {{unit-price-rounds-to-two-decimals}}, which is being released this week. I will close this one. You will find the setting under Settings, Quoting.",
      },
    ],
    steps: [{ status: "closed", by: "priya", daysAgo: 217.5, closeReason: "duplicate" }],
  },
  {
    key: "dark-mode",
    author: "saul",
    title: "Dark mode",
    daysAgo: 210,
    labels: ["feature request"],
    body: "I quote at night. A dark theme would be easier on the eyes.",
    comments: [
      {
        author: "maren",
        daysAgo: 208,
        body: "We are not planning a dark theme this year. The work on our list is all quoting: outside processing, approvals and the export. I am closing this so the tracker shows what we intend to build.",
      },
    ],
    steps: [{ status: "closed", by: "maren", daysAgo: 208, closeReason: "notPlanned" }],
  },
  {
    key: "minimum-lot-charge-ignored-at-quantity-1",
    author: "tess",
    title: "Minimum lot charge ignored on a quote with one break at quantity 1",
    daysAgo: 203,
    labels: ["bug"],
    assignee: "priya",
    body: "Shop minimum is $300. A repair quote with a single break at quantity 1 shows a lot price of $142.60 and no minimum note. With breaks at 1 and 5, the quantity 1 break shows $300 as it should.",
    comments: [
      {
        author: "priya",
        daysAgo: 202.5,
        body: "Reproduced. With one break the minimum check is skipped. It is not related to the setup division described in {{setup-time-not-spread-across-quantity-breaks}}. The $142.60 is the right cost and only the minimum is missing.",
      },
      {
        author: "tess",
        daysAgo: 202,
        body: "I add a second break at 2 and delete it before sending, for now.",
      },
      {
        author: "priya",
        daysAgo: 197,
        body: "Fixed. A single break is checked against the minimum. Your repair quote shows $300.00 with the note.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 202.5 },
      { status: "resolved", by: "priya", daysAgo: 197 },
      { status: "closed", by: "priya", daysAgo: 190, closeReason: "completed" },
    ],
  },
  {
    key: "approval-email-goes-to-estimator-not-approver",
    author: "ines",
    title: "Approval email goes to the estimator, not the approver",
    daysAgo: 196,
    labels: ["bug"],
    assignee: "priya",
    body: "When I submit a quote for approval, I get the approval email myself. Our owner, who is the only approver, gets nothing. He has to open the app and look for waiting quotes.",
    comments: [
      {
        author: "priya",
        daysAgo: 195.5,
        body: "I see why. Your owner's account has notifications set to \"Quotes I wrote\", and the approval email was filtered by that setting and then fell back to the author. An approval request must go to every approver whatever that setting says.",
      },
      {
        author: "ines",
        daysAgo: 195,
        body: "That is his setting, yes.",
      },
      {
        author: "priya",
        daysAgo: 192,
        body: "Fixed. Approval requests go to every approver on the list and never to the author.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 195.5 },
      { status: "resolved", by: "priya", daysAgo: 192 },
      { status: "closed", by: "priya", daysAgo: 186, closeReason: "completed" },
    ],
  },
  {
    key: "export-accepted-quotes-as-csv-for-erp",
    author: "dale",
    title: "Export accepted quotes as CSV for our ERP",
    daysAgo: 189,
    labels: ["feature request", "export"],
    assignee: "maren",
    body: `Opening this so the request from the Ideas board has a place to be tracked. We want a CSV of accepted quote lines that our ERP imports to open jobs.

Columns we need at minimum:

\`\`\`csv
quote_number,customer_code,po_number,part_number,drawing_revision,quantity,unit_price,accepted_on
\`\`\``,
    comments: [
      {
        author: "maren",
        daysAgo: 188,
        body: "We are building this for the Business plan. One row per accepted line. We will add description, material, lot price and lead time to your list.",
      },
      {
        author: "bea",
        daysAgo: 187,
        body: "Please include the quote's own revision as well as the drawing revision. We revise quotes more often than drawings.",
      },
      {
        author: "ted",
        daysAgo: 185,
        body: "And a way to get the file on a schedule. Our office manager will forget to click.",
      },
      {
        author: "maren",
        daysAgo: 152,
        body: "Released on Business. Export from the Accepted list, or set a daily schedule under Settings, Export. Both revisions are columns.",
      },
    ],
    steps: [
      { status: "inProgress", by: "maren", daysAgo: 188 },
      { status: "resolved", by: "maren", daysAgo: 152 },
      { status: "closed", by: "maren", daysAgo: 145, closeReason: "completed" },
    ],
  },
  {
    key: "refund-for-unused-seat",
    author: "rosa",
    title: "Refund for a seat we removed two days after renewal",
    daysAgo: 182,
    isPrivate: true,
    labels: ["billing"],
    body: "An estimator left on the 3rd. We renewed on the 1st with three seats and removed his seat on the 3rd. Can we get the $90 back for the month?",
    comments: [
      {
        author: "theo",
        daysAgo: 181,
        body: "Yes. A seat removed in the first 7 days of a cycle is refunded in full. I refunded $90.00 to the card ending 4471. Your next renewal is for two seats.",
      },
      {
        author: "rosa",
        daysAgo: 180.5,
        body: "Thank you, Theo.",
      },
    ],
    steps: [{ status: "closed", by: "theo", daysAgo: 180, closeReason: "completed" }],
  },
  {
    key: "sso-login-loops-back-to-sign-in",
    author: "hank",
    title: "SSO login loops back to the sign-in page",
    daysAgo: 175,
    labels: ["bug", "sso"],
    assignee: "priya",
    body: "After turning on single sign-on, two of our four estimators sign in at the identity provider and land back on the app's sign-in page. No error. The other two get in.",
    comments: [
      {
        author: "priya",
        daysAgo: 174.5,
        body: "What do the two who fail have in common? Please compare the email on their seat with the email in your directory, character for character.",
      },
      {
        author: "hank",
        daysAgo: 174,
        body: "Their directory emails start with a capital letter. Darryl@ and Marcy@. The seats are lowercase.",
      },
      {
        author: "priya",
        daysAgo: 171,
        body: "That was it. The match compared capital letters, found no seat, and sent them back to sign in with no message. Emails are now compared without regard to capitals, and a sign-in with no matching seat shows a page that says so and names the address the provider sent.",
      },
      {
        author: "hank",
        daysAgo: 170.5,
        body: "All four are in.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 174.5 },
      { status: "resolved", by: "priya", daysAgo: 171 },
      { status: "closed", by: "priya", daysAgo: 165, closeReason: "completed" },
    ],
  },
  {
    key: "scrap-allowance-per-operation",
    author: "mei",
    title: "Scrap allowance on each operation",
    daysAgo: 168,
    labels: ["feature request"],
    body: "Scrap is one percent for the quote. Our losses happen late, in grinding and in outside heat treat. A percent on each operation would cost a late reject at what it has already cost us to make.",
    comments: [
      {
        author: "maren",
        daysAgo: 166,
        body: "I asked eight shops about this. Seven said they would not maintain a percent per operation and one said they would for ground parts only. For the late reject, setup pieces on the late operation gets close. We are not building this now.",
      },
      {
        author: "mei",
        daysAgo: 165,
        body: "Fair. I may bring it up again on the Ideas board with numbers from a real part.",
      },
    ],
    steps: [{ status: "closed", by: "maren", daysAgo: 160, closeReason: "notPlanned" }],
  },
  {
    key: "material-price-update-does-not-touch-open-quotes",
    author: "ted",
    title: "Material price update did not change my open quotes",
    daysAgo: 161,
    labels: ["question"],
    assignee: "priya",
    body: "I raised 304 bar from $2.95 to $3.20 a pound. Draft quotes picked it up. Six quotes that are sent and not yet accepted still show the old price. Is that intended?",
    comments: [
      {
        author: "priya",
        daysAgo: 160.5,
        body: "Yes. A sent quote is an offer your customer already has, so its prices do not change until you revise it. The material table has a button for this case: Quotes using this material lists the six, and you can revise them one at a time or all together. Each becomes a new revision with the cost change in its history.",
      },
      {
        author: "ted",
        daysAgo: 160,
        body: "Revised four and left two where the customer is about to order. Good.",
      },
    ],
    steps: [{ status: "resolved", by: "priya", daysAgo: 159.5 }],
  },
  {
    key: "send-accepted-quotes-to-our-erp",
    author: "lena",
    title: "Send accepted quotes to our ERP",
    daysAgo: 154,
    labels: ["feature request", "export"],
    assignee: "priya",
    body: "We type every accepted quote into our ERP by hand. Any kind of export would help.",
    comments: [
      {
        author: "priya",
        daysAgo: 153.5,
        body: "This duplicates {{export-accepted-quotes-as-csv-for-erp}}, which is being released on the Business plan this week. Closing this one. The column list is on that issue.",
      },
    ],
    steps: [{ status: "closed", by: "priya", daysAgo: 153.5, closeReason: "duplicate" }],
  },
  {
    key: "mobile-app-for-shop-floor",
    author: "omar",
    title: "Mobile app for the shop floor",
    daysAgo: 147,
    labels: ["feature request"],
    body: "Our foreman would like to look up a quote's operations from the floor on his phone. Is an app planned?",
    comments: [
      {
        author: "maren",
        daysAgo: 145,
        body: "No separate app is planned. The quote page and the approval page both work in a phone browser, and the operations list is readable there. If a page is hard to use on a phone, open a bug with the page and the phone and we will fix that page.",
      },
    ],
    steps: [{ status: "closed", by: "maren", daysAgo: 145, closeReason: "notPlanned" }],
  },
  {
    key: "revision-history-missing-cost-change-on-rate-edit",
    author: "gwen",
    title: "Revision history is missing the cost change when a rate was edited",
    daysAgo: 140,
    labels: ["bug"],
    assignee: "priya",
    body: "Revision B of Q-1530 is $0.62 a part higher than revision A. The history lists a material change of +$0.21 and nothing else. The other $0.41 came from the lathe rate going from $72 to $76 between the two revisions, and that is not listed.",
    comments: [
      {
        author: "priya",
        daysAgo: 139.5,
        body: "Reproduced. The history compared what the estimator changed on the quote and did not compare the rate table values the two revisions were priced with. The costs are right and the list is incomplete.",
      },
      {
        author: "gwen",
        daysAgo: 139,
        body: "Our owner reads that list before approving a revision, so it matters to us.",
      },
      {
        author: "priya",
        daysAgo: 134,
        body: "Fixed. The history for Q-1530 revision B now lists: material +$0.21, CNC lathe rate $72.00 to $76.00, +$0.41. Older revisions were recalculated too.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 139.5 },
      { status: "resolved", by: "priya", daysAgo: 134 },
    ],
  },
  {
    key: "import-our-old-quotes-from-spreadsheet",
    author: "raj",
    title: "Can you import our old quotes from a spreadsheet?",
    daysAgo: 133,
    isPrivate: true,
    labels: ["question"],
    assignee: "priya",
    body: "I have 2,300 quotes from the last six years in one spreadsheet, a row per quote with customer, part number, quantity and price. I have attached it. Can they be loaded as quotes so the won and lost report has history?",
    comments: [
      {
        author: "priya",
        daysAgo: 132,
        body: "I looked at the file. The rows have a price and no operations, material or rates, so they cannot become quotes that can be revised or re-priced. Loading them as quotes would put 2,300 records in your list that behave differently from every other quote.",
      },
      {
        author: "raj",
        daysAgo: 131.5,
        body: "Understood. Is there any way to keep the prices handy?",
      },
      {
        author: "priya",
        daysAgo: 131,
        body: "Yes. Attach the spreadsheet to each of your top customers under Customer, Files, and it is one click away when you quote them. I have deleted the copy you attached here.",
      },
    ],
    steps: [{ status: "closed", by: "priya", daysAgo: 130.8, closeReason: "notPlanned" }],
  },
  {
    key: "erp-export-drops-leading-zeros-in-part-numbers",
    author: "bea",
    title: "ERP export drops leading zeros in part numbers",
    daysAgo: 126,
    labels: ["bug", "export"],
    assignee: "priya",
    body: "Part number 0044-1207 arrives in our ERP as 44-1207. Part 000815 arrives as 815. The export file looks right in a text editor, so I am not sure whose problem this is.",
    comments: [
      {
        author: "priya",
        daysAgo: 125.5,
        body: "It is ours to solve. The file from {{export-accepted-quotes-as-csv-for-erp}} writes part numbers without quotes, and many imports read an unquoted 000815 as the number 815. I am changing part_number, po_number and customer_code to be written in quotes so they are read as text.",
      },
      {
        author: "dale",
        daysAgo: 125,
        body: "We see this too. About a third of our part numbers start with a zero.",
      },
      {
        author: "priya",
        daysAgo: 121,
        body: "Released. Those three columns are quoted in every export. Bea, last night's scheduled file has \"0044-1207\".",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 125.5 },
      { status: "resolved", by: "priya", daysAgo: 121 },
    ],
  },
  {
    key: "pdf-terms-and-conditions-page",
    author: "cole",
    title: "A terms and conditions page at the end of the PDF",
    daysAgo: 119,
    labels: ["feature request", "pdf"],
    body: "Our terms are a full page. The Terms box on the quote holds about 600 characters. I would like to upload our one page terms as a PDF and have it added as the last page of every quote.",
    comments: [
      {
        author: "maren",
        daysAgo: 117,
        body: "Reasonable. We have not scheduled it. Two questions so we build the right thing: is it one terms page for the shop, or different terms for some customers? And does the page count in \"Page 2 of 3\"?",
      },
      {
        author: "cole",
        daysAgo: 116.5,
        body: "One for the shop. Yes, count it.",
      },
      {
        author: "hank",
        daysAgo: 90,
        body: "We would use this. One page for the shop is enough for us too.",
      },
    ],
    steps: [],
  },
  {
    key: "downgrade-team-to-starter-keeps-templates",
    author: "nina",
    title: "If we downgrade from Team to Starter, do we keep our templates?",
    daysAgo: 112,
    isPrivate: true,
    labels: ["billing", "question"],
    body: "Our second estimator retired and I am the only one quoting. Starter would cover me. What happens to our 58 shared templates and the approval step?",
    comments: [
      {
        author: "theo",
        daysAgo: 111,
        body: "Your templates stay and you can use and edit them. On Starter they belong to your one seat. Approval is turned off, so a quote goes straight from draft to sent. Revision history on existing quotes stays readable, and new revisions will not record the cost changes. The change takes effect at your renewal on the 9th and the price goes from $180 to $60 a month.",
      },
      {
        author: "nina",
        daysAgo: 110.5,
        body: "That works. Please switch us at renewal.",
      },
    ],
    steps: [{ status: "resolved", by: "theo", daysAgo: 110 }],
  },
  {
    key: "template-operations-lose-order-when-copied",
    author: "saul",
    title: "Template operations lose their order when the template is copied",
    daysAgo: 105,
    labels: ["bug"],
    assignee: "priya",
    body: "I copied the template \"Core insert, P20\" to make an H13 version. The original has ops 10 Rough, 20 Heat treat, 30 Finish, 40 EDM, 50 Polish. The copy lists them 10, 30, 50, 20, 40.",
    comments: [
      {
        author: "priya",
        daysAgo: 104.5,
        body: "Reproduced with your template. The copy puts machine operations first and outside processing lines after them, then numbers the rest. Heat treat is an outside processing line, which is why it moved.",
      },
      {
        author: "saul",
        daysAgo: 104,
        body: "The order matters on ours. Finish after heat treat is the point.",
      },
      {
        author: "priya",
        daysAgo: 100,
        body: "Fixed. A copy keeps the order of the original. I corrected the order on your H13 copy as well.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 104.5 },
      { status: "resolved", by: "priya", daysAgo: 100 },
    ],
  },
  {
    key: "heat-treat-lead-time-on-quote",
    author: "tess",
    title: "Print the heat treat vendor's lead time on the quote",
    daysAgo: 98,
    labels: ["feature request"],
    body: "Our heat treater is running 8 working days. Customers ask why a simple part is quoted at 4 weeks. I would like the PDF to say \"includes 8 days outside heat treat\".",
    comments: [
      {
        author: "maren",
        daysAgo: 96,
        body: "We are not adding a printed vendor lead time. Most shops told us they do not want to show a customer which steps go outside. The estimator sees vendor days on the outside processing line, and you can type that sentence in the line notes for the customers you want to tell.",
      },
      {
        author: "tess",
        daysAgo: 95.5,
        body: "Line notes will do.",
      },
    ],
    steps: [{ status: "closed", by: "maren", daysAgo: 95.2, closeReason: "notPlanned" }],
  },
  {
    key: "won-lost-report-counts-revised-quotes-twice",
    author: "ines",
    title: "Won and lost report counts revised quotes twice",
    daysAgo: 91,
    labels: ["bug"],
    assignee: "priya",
    body: "For one customer the report says 22 quotes, 9 won, 13 lost. I count 15 quotes for them. Seven of the 15 were revised once, and each of those looks to be counted as a lost revision A plus revision B.",
    comments: [
      {
        author: "priya",
        daysAgo: 90.5,
        body: "Your count is right: 15 quotes, 7 revised, 22 rows. A superseded revision was being counted as lost. A quote should count once, by its latest revision.",
      },
      {
        author: "ines",
        daysAgo: 90,
        body: "So the real figure for them is 9 of 15.",
      },
      {
        author: "priya",
        daysAgo: 85,
        body: "Fixed. The report shows 15 quotes, 9 won, 6 lost for that customer, 60%. The correction applies to past months as well.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 90.5 },
      { status: "resolved", by: "priya", daysAgo: 85 },
    ],
  },
  {
    key: "sso-group-to-role-mapping",
    author: "dale",
    title: "Map SSO groups to the estimator and approver roles",
    daysAgo: 84,
    labels: ["feature request", "sso"],
    assignee: "priya",
    body: "When someone joins our Estimating group in the directory, I would like them to get an estimator seat on first sign-in. When they leave the group, the seat should be released. Today I do both by hand in the app.",
    comments: [
      {
        author: "priya",
        daysAgo: 83,
        body: "Planned. It builds on the email match we fixed in {{sso-login-loops-back-to-sign-in}}. One decision for you: when a group has more members than you have seats, should sign-in be refused, or should a seat be added and billed? We lean toward refusing, with a message to the owner.",
      },
      {
        author: "dale",
        daysAgo: 82.6,
        body: "Refuse. I do not want a seat bought by a directory change.",
      },
      {
        author: "bea",
        daysAgo: 82.5,
        body: "Same answer from us. Our groups are named Estimating and Management.",
      },
      {
        author: "priya",
        daysAgo: 40,
        body: "Progress: group names can be entered under Settings, Security, and sign-in assigns the role. Releasing a seat when someone leaves a group is the part still being built.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 60 }],
  },
  {
    key: "annual-billing-invoice-shows-monthly-price",
    author: "rosa",
    title: "Annual billing invoice shows the monthly price",
    daysAgo: 78,
    isPrivate: true,
    labels: ["billing"],
    assignee: "maren",
    body: "We switched to annual billing for two Team seats. The invoice lists \"2 seats x $90.00\" and a total of $1,800.00. The total is what we agreed, but the line does not multiply out and our accountant rejected it.",
    comments: [
      {
        author: "theo",
        daysAgo: 77,
        body: "The total is correct and the line is wrong. It should read \"2 seats x $900.00 per year\". Annual is ten months' price for twelve months. I am correcting the invoice template and will send you a new copy.",
      },
      {
        author: "rosa",
        daysAgo: 75.5,
        body: "New copy received and accepted by the accountant.",
      },
    ],
    steps: [
      { status: "inProgress", by: "theo", daysAgo: 77 },
      { status: "resolved", by: "theo", daysAgo: 75 },
    ],
  },
  {
    key: "assign-roles-from-sso-groups",
    author: "hank",
    title: "Assign roles from SSO groups",
    daysAgo: 72,
    labels: ["feature request", "sso"],
    assignee: "priya",
    body: "New hires sign in with SSO and then wait for me to give them a role. Could the role come from their directory group?",
    comments: [
      {
        author: "priya",
        daysAgo: 71.5,
        body: "Yes, and it is being built. This is a duplicate of {{sso-group-to-role-mapping}}, so I am closing this one. Please add your group names on that issue.",
      },
    ],
    steps: [{ status: "closed", by: "priya", daysAgo: 71.5, closeReason: "duplicate" }],
  },
  {
    key: "rate-table-per-plant-not-applied-to-copied-quote",
    author: "mei",
    title: "Plant rate table not applied to a copied quote",
    daysAgo: 66,
    labels: ["bug"],
    assignee: "priya",
    body: "I copied a main plant quote and set the copy's plant to Plant 2. The lathe operations still price at $74, the main plant rate. Plant 2's lathe rate is $68. A new quote made directly in Plant 2 prices at $68.",
    comments: [
      {
        author: "priya",
        daysAgo: 65.5,
        body: "Reproduced. A copy keeps the rates of the quote it came from, and changing the plant afterwards did not re-price it. Changing the plant on any draft should re-price every operation.",
      },
      {
        author: "mei",
        daysAgo: 65,
        body: "I have three copies like this in draft. None sent, luckily.",
      },
      {
        author: "priya",
        daysAgo: 61,
        body: "Fixed. Copy now asks which plant the new quote is for, and changing the plant on a draft re-prices it and lists each operation that changed. Your three drafts are re-priced at $68.",
      },
    ],
    steps: [
      { status: "inProgress", by: "priya", daysAgo: 65.5 },
      { status: "resolved", by: "priya", daysAgo: 61 },
    ],
  },
  {
    key: "pdf-quantity-break-table-wraps-on-letter",
    author: "ted",
    title: "PDF quantity break table wraps when there are more than six breaks",
    daysAgo: 60,
    labels: ["bug", "pdf"],
    assignee: "priya",
    body: "A quote with eight breaks (10, 25, 50, 100, 250, 500, 1,000, 2,500) prints the last two columns on a second row with no quantity heading above them. On Letter paper, portrait.",
    comments: [
      {
        author: "priya",
        daysAgo: 59,
        body: "I can reproduce it with seven or more breaks. The page layout was rewritten for {{pdf-cuts-off-logo-over-12-lines}} and the break table was left at a fixed six columns. The plan is to print breaks as rows when there are more than six: quantity, unit price, lot price.",
      },
      {
        author: "ted",
        daysAgo: 58,
        body: "Rows would be easier to read at eight breaks anyway.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 52 }],
  },
  {
    key: "price-change-log-export",
    author: "lena",
    title: "Export the price change log as CSV",
    daysAgo: 55,
    labels: ["feature request", "export"],
    assignee: "maren",
    body: "Our accountant wants every rate and material price change for the year in one file. The log shows them on screen, 50 to a page. We had 412 changes this year.",
    comments: [
      {
        author: "maren",
        daysAgo: 54,
        body: "We will add an export to the log with a date range. Columns: date, person, what changed, old value, new value, and the quote number when the change was to a sent quote.",
      },
      {
        author: "lena",
        daysAgo: 53,
        body: "Those columns are what she asked for. Year end is our deadline.",
      },
    ],
    steps: [{ status: "inProgress", by: "maren", daysAgo: 30 }],
  },
  {
    key: "card-declined-but-seats-still-active",
    author: "omar",
    title: "Card was declined, are our seats still active?",
    daysAgo: 50,
    isPrivate: true,
    labels: ["billing"],
    body: "I got an email that our renewal payment failed. The bank replaced our card last week. We have four people quoting today. Are we about to be locked out?",
    comments: [
      {
        author: "theo",
        daysAgo: 49.5,
        body: "No. After a failed payment the seats stay active for 10 days and we try the card again on days 3 and 7. Enter the new card under Settings, Billing, Payment method and the renewal is charged right away.",
      },
      {
        author: "omar",
        daysAgo: 49,
        body: "New card entered. I see the payment went through.",
      },
    ],
    steps: [{ status: "resolved", by: "theo", daysAgo: 48.5 }],
  },
  {
    key: "csv-import-of-material-prices-by-grade",
    author: "gwen",
    title: "CSV import of material prices by grade",
    daysAgo: 46,
    labels: ["feature request"],
    assignee: "priya",
    body: `The rate table imports from CSV. The material table does not. Our supplier sends a price sheet each month and I retype about 80 rows.

\`\`\`csv
grade,form,size,unit,price
6061-T6,round,1.500,lb,3.80
6061-T6,plate,0.750,lb,3.65
304,round,2.000,lb,3.20
4140 HT,round,1.250,lb,1.95
\`\`\``,
    comments: [
      {
        author: "priya",
        daysAgo: 45,
        body: "We will build it on the rate table import, with the same preview of added, updated and unchanged rows, and the decimal handling from {{csv-import-rejects-rate-table-with-comma-decimals}}. Your five columns are the ones we planned. Rows are matched on grade, form and size.",
      },
      {
        author: "cole",
        daysAgo: 44,
        body: "We would use this monthly. Please let unit be ft as well as lb.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 33 }],
  },
  {
    key: "customer-accept-link-asks-for-login",
    author: "raj",
    title: "Customer says the accept link asks for a login",
    daysAgo: 42,
    labels: ["bug", "needs repro"],
    assignee: "priya",
    body: "A buyer at one of our customers says the link in our quote email takes her to a sign-in page. Other customers accept without any login. Quote Q-2044.",
    comments: [
      {
        author: "priya",
        daysAgo: 41.5,
        body: "I opened the link for Q-2044 from three networks and it shows the accept page with no sign-in. Could she be clicking the \"View in the app\" link at the bottom of the copy that went to you, forwarded to her? That link is for estimators and does ask for a login.",
      },
      {
        author: "raj",
        daysAgo: 41,
        body: "Possible. I did forward her my copy when she said the first email went to spam.",
      },
      {
        author: "priya",
        daysAgo: 40,
        body: "That would explain it. Please ask her to use the link from the original email, or choose Send again on the quote. If she still sees a sign-in page, send me the address in her browser's address bar.",
      },
    ],
    steps: [{ status: "waitingOnCustomer", by: "priya", daysAgo: 40 }],
  },
  {
    key: "erp-export-wrong-date-format",
    author: "bea",
    title: "ERP export has the wrong date format on some days",
    daysAgo: 38,
    labels: ["bug", "export"],
    assignee: "priya",
    body: "accepted_on is 2026-11-12 in most files and 11/13/2026 in the file from the 13th. Our import rejects the second form.",
    comments: [
      {
        author: "priya",
        daysAgo: 37,
        body: "Found the cause. The scheduled export is written with the date display setting of the person who owns the schedule, and that person changed their setting on the 13th. A file should not depend on anyone's display setting. As with the part number fix in {{erp-export-drops-leading-zeros-in-part-numbers}}, the export will write one fixed form: year-month-day.",
      },
      {
        author: "bea",
        daysAgo: 36.5,
        body: "Our office manager did change hers that day. She has set it back, so we are fine until the fix.",
      },
    ],
    steps: [],
  },
  {
    key: "quote-total-off-by-one-cent",
    author: "cole",
    title: "Quote total is off by one cent from the sum of the lines",
    daysAgo: 34,
    labels: ["bug"],
    assignee: "priya",
    body: "Two lines with four decimal unit prices. Line 1: 250 x $0.1875 = $46.88. Line 2: 50 x $0.2425 = $12.13. The lines add to $59.01. The total on the quote and the PDF is $59.00.",
    comments: [
      {
        author: "priya",
        daysAgo: 33.5,
        body: "Reproduced. Before rounding the lot prices are $46.875 and $12.125. Each line rounds to the cent, and the total adds the unrounded amounts and then rounds. This only shows up since {{unit-price-rounds-to-two-decimals}} allowed four decimals. The total will be changed to add the lot prices as printed.",
      },
      {
        author: "cole",
        daysAgo: 33,
        body: "Agreed that the printed lines should be what gets added.",
      },
      {
        author: "hank",
        daysAgo: 22,
        body: "We see this too. A buyer sent one of ours back over the cent.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 33.5 }],
  },
  {
    key: "sso-user-deactivated-still-has-seat",
    author: "nina",
    title: "Estimator deactivated in our directory still holds a paid seat",
    daysAgo: 30,
    isPrivate: true,
    labels: ["sso", "billing"],
    assignee: "maren",
    body: "An estimator left on the 2nd and IT disabled her directory account the same day. She cannot sign in, but she still shows as a seat and we were billed for five seats on the 10th. I expected four.",
    comments: [
      {
        author: "maren",
        daysAgo: 29.5,
        body: "Disabling someone in your directory stops their sign-in and does not remove their seat, because the app is not told. You remove the seat under Settings, Seats. I agree that is easy to miss and we should have warned you about a seat with no sign-in for 30 days.",
      },
      {
        author: "nina",
        daysAgo: 29,
        body: "I have removed the seat now. Can the charge for her seat on the 10th be returned?",
      },
      {
        author: "maren",
        daysAgo: 28,
        body: "Yes. Theo can refund the $120 for that seat. He needs to know whether it goes back to the card on file or as a credit on your next invoice. Which do you prefer?",
      },
    ],
    steps: [{ status: "waitingOnCustomer", by: "maren", daysAgo: 28 }],
  },
  {
    key: "step-file-preview-on-quote",
    author: "saul",
    title: "Show a preview of an attached STEP file on the quote",
    daysAgo: 27,
    labels: ["feature request"],
    body: "When a STEP file is attached and there is no drawing, the approver has nothing to look at. A picture of the part on the quote page and in the approval email would let him judge the price.",
    comments: [
      {
        author: "maren",
        daysAgo: 26.5,
        body: "Not decided yet. A still picture from one angle is a few weeks of work. A view you can rotate is several months. Which would your approver need?",
      },
      {
        author: "tess",
        daysAgo: 25,
        body: "A still picture is enough for us.",
      },
    ],
    steps: [],
  },
  {
    key: "approval-threshold-by-quote-value",
    author: "tess",
    title: "Require approval only above a quote value",
    daysAgo: 24,
    labels: ["feature request"],
    assignee: "maren",
    body: "Every quote waits for approval, including $300 repair jobs. We would like approval only when the largest lot price on the quote is above an amount we set. $5,000 for us.",
    comments: [
      {
        author: "maren",
        daysAgo: 23,
        body: "We are building this. Settings, Approvals will have \"Require approval when the largest lot price is over\" with an amount. Left empty, every quote needs approval as it does today. A quote under the amount records \"Approval not required\" in its history.",
      },
      {
        author: "tess",
        daysAgo: 22.5,
        body: "That is what we want, including the history line.",
      },
      {
        author: "rosa",
        daysAgo: 14,
        body: "The dollar amount would cover us too. $2,500 here. A margin rule can wait.",
      },
    ],
    steps: [{ status: "inProgress", by: "maren", daysAgo: 20 }],
  },
  {
    key: "setup-charge-as-separate-line",
    author: "ines",
    title: "Print the setup charge as a separate line on the PDF",
    daysAgo: 21,
    labels: ["feature request", "pdf"],
    body: `Two of our customers require non-recurring charges on their own line. They want:

| Line | Quantity | Price |
|---|---|---|
| Setup charge | 1 | $285.00 |
| Part 7731-02 rev C | 25 / 50 / 100 | $14.20 each at every quantity |

The app divides setup across the quantity at each break, as explained in {{setup-time-not-spread-across-quantity-breaks}}. I would like a setting on the quote, or on the customer, that prints setup once and leaves it out of the piece price.`,
    comments: [
      {
        author: "priya",
        daysAgo: 20,
        body: "Understood, and you are the third shop to ask. It is not scheduled yet. Until it is: set the setup time on the operations to zero and add a line called Setup charge at quantity 1 for $285.00.",
      },
    ],
    steps: [],
  },
  {
    key: "our-customer-list-import-has-duplicates",
    author: "dale",
    title: "Our customer list import created duplicates",
    daysAgo: 18,
    isPrivate: true,
    labels: ["question"],
    assignee: "priya",
    body: "I imported 340 customers from our ERP's export. The app now has 371. Some customers appear twice, for example \"Hydro Dynamics Inc\" and \"Hydro Dynamics, Inc.\" with the same customer code HYDRO01.",
    comments: [
      {
        author: "priya",
        daysAgo: 17.5,
        body: "The import matches on the customer name, and 31 of your rows had a name that differs by punctuation from a customer you had already typed in. Matching on customer code would have caught all 31. I can merge them for you by code. Each pair keeps the quotes of both and the name from your ERP file.",
      },
      {
        author: "dale",
        daysAgo: 17,
        body: "Please do. The ERP name is the right one.",
      },
      {
        author: "priya",
        daysAgo: 16.5,
        body: "Before I merge: three codes in your file are used by two different companies each: PREC02, VALV01 and MID003. I do not want to merge two real customers. Can you tell me which company owns each of those three codes?",
      },
    ],
    steps: [{ status: "waitingOnCustomer", by: "priya", daysAgo: 16.5 }],
  },
  {
    key: "pdf-drawing-revision-missing-in-header",
    author: "rosa",
    title: "PDF header is missing the drawing revision on page two",
    daysAgo: 16,
    labels: ["bug", "pdf"],
    assignee: "priya",
    body: "Page one prints \"Drawing 88-2140 rev F\". The header on page two prints \"Drawing 88-2140\" with no revision. A buyer filed page two alone and asked which revision we quoted.",
    comments: [
      {
        author: "priya",
        daysAgo: 15.5,
        body: "Confirmed. The short header used from page two on leaves out the revision. It will print the drawing number and revision on every page.",
      },
      {
        author: "rosa",
        daysAgo: 15,
        body: "Thank you. The quote number on every page is helpful too, please keep that.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 15.5 }],
  },
  {
    key: "receipt-for-october-not-emailed",
    author: "hank",
    title: "Receipt for October was not emailed",
    daysAgo: 14,
    isPrivate: true,
    labels: ["billing"],
    body: "We get a receipt by email each month. Nothing came for October and the charge is on our statement.",
    comments: [
      {
        author: "theo",
        daysAgo: 13.5,
        body: "The October receipt was sent on the 3rd to accounts@ at your domain, and that message bounced. September's went to the same address and was delivered. Has that mailbox been closed? Tell me the address you want receipts sent to and I will send October again.",
      },
    ],
    steps: [{ status: "waitingOnCustomer", by: "theo", daysAgo: 13.5 }],
  },
  {
    key: "run-time-in-seconds-not-minutes",
    author: "mei",
    title: "Enter run time in seconds, not minutes",
    daysAgo: 12,
    labels: ["feature request"],
    body: "Swiss and screw machine cycle times are in seconds on every setup sheet we own. I would like a setting that makes the run time field seconds for the shop, or for one machine in the rate table.",
    comments: [
      {
        author: "lena",
        daysAgo: 11,
        body: "Per machine would be right for us. Seconds on the lathes, minutes on the mills.",
      },
    ],
    steps: [],
  },
  {
    key: "rate-import-skips-rows-silently",
    author: "ted",
    title: "Rate table import skips rows without saying so",
    daysAgo: 10,
    labels: ["bug", "needs repro"],
    assignee: "priya",
    body: "I imported a rate table with 22 machines. The preview said 19 updated. Three machines kept their old rates and the preview did not list them as unchanged or as errors.",
    comments: [
      {
        author: "priya",
        daysAgo: 9.5,
        body: "I could not reproduce this with a 22 row file of my own. Every row was listed. The decimal handling from {{csv-import-rejects-rate-table-with-comma-decimals}} is the only place the import drops anything, and that case reports an error. So something in your file is different.",
      },
      {
        author: "ted",
        daysAgo: 9.2,
        body: "The three are Mill 4, Mill 5 and Lathe 2, if that helps.",
      },
      {
        author: "priya",
        daysAgo: 9,
        body: "It might. Please attach the exact CSV you imported, not a copy saved again from a spreadsheet. I suspect those three names have a space at the end in the file, and I need the file to confirm it.",
      },
    ],
    steps: [{ status: "waitingOnCustomer", by: "priya", daysAgo: 9 }],
  },
  {
    key: "wrong-price-sent-on-quote-q-1182",
    author: "lena",
    title: "Quote Q-1182 went to the customer with the wrong price",
    daysAgo: 8,
    isPrivate: true,
    labels: ["bug"],
    assignee: "priya",
    body: "Q-1182 for our customer's housing, part 5520-A rev B, was approved at $64.10 each for 50. The PDF the customer received says $61.35. They have already issued a PO at $61.35. That is $137.50 on the lot. I need to know how this happened before I talk to them.",
    comments: [
      {
        author: "priya",
        daysAgo: 7.8,
        body: "I have the history open. The quote was approved at 2:14 pm at $64.10. At 2:16 pm the 5-axis rate for your plant was changed from $128 to $118 in the rate table, and at 2:17 pm the quote was sent. The send re-priced the draft with the new rate, which gives $61.35. An approved quote must be sent at the approved price, so this is our bug.",
      },
      {
        author: "lena",
        daysAgo: 7.5,
        body: "The rate change was me, correcting a typing mistake from that morning. So $61.35 is the right price for the part and $64.10 was approved on a wrong rate. I can live with the PO. I still want this closed off.",
      },
      {
        author: "priya",
        daysAgo: 7,
        body: "Agreed. The change being made: approval locks the prices on the quote. If a rate changes between approval and sending, the quote goes back to waiting for approval and the approver sees the old and new price.",
      },
    ],
    steps: [{ status: "inProgress", by: "priya", daysAgo: 7.8 }],
  },
  {
    key: "quantity-break-order-changes-after-save",
    author: "omar",
    title: "Quantity breaks change order after saving",
    daysAgo: 7,
    labels: ["bug", "needs repro"],
    body: "I entered breaks as 1,000, 5,000, 10,000, 2,500. After saving they show as 1,000, 10,000, 2,500, 5,000. It looks like they are sorted as text. It has happened on two quotes this week and not on others.",
    comments: [
      {
        author: "saul",
        daysAgo: 6,
        body: "We see this too, only when a quantity is typed with a comma in it.",
      },
    ],
    steps: [],
  },
  {
    key: "seat-count-on-invoice-does-not-match",
    author: "gwen",
    title: "Seat count on the invoice does not match our seats",
    daysAgo: 6,
    isPrivate: true,
    labels: ["billing"],
    body: "Invoice 2026-1204 bills four Team seats. Settings, Seats shows three people. We removed one seat on the 28th of last month, before the renewal on the 1st.",
    comments: [],
    steps: [],
  },
  {
    key: "export-button-greyed-out-on-accepted-quote",
    author: "raj",
    title: "Export button is greyed out on an accepted quote",
    daysAgo: 5,
    labels: ["bug", "export"],
    assignee: "priya",
    body: "Q-2210 was accepted yesterday. On the Accepted list its Export button is grey and cannot be clicked. The other 14 accepted quotes export normally. Q-2210 is the only one I marked accepted myself, with the PO number from the buyer's email.",
    comments: [
      {
        author: "priya",
        daysAgo: 4.5,
        body: "That detail is the cause. A quote marked accepted by an estimator has no accepted break stored when the quote has a single break, and the export needs one. I can see it on Q-2210. Looking at the fix now.",
      },
    ],
    steps: [],
  },
  {
    key: "material-markup-by-customer",
    author: "bea",
    title: "Material markup by customer",
    daysAgo: 4,
    labels: ["feature request"],
    body: "Our material markup is 15%. Two customers have contracts that cap material markup at 8%. Today I change the markup on every quote for them and sometimes forget. A markup on the customer record, like the customer minimum lot charge, would fix it.",
    comments: [
      {
        author: "gwen",
        daysAgo: 3.5,
        body: "Same situation with one customer at cost plus 10%.",
      },
    ],
    steps: [],
  },
  {
    key: "sso-certificate-renewal-warning",
    author: "cole",
    title: "Will we be warned before the SSO certificate expires?",
    daysAgo: 3,
    labels: ["question", "sso"],
    assignee: "priya",
    body: "Our IT contractor says the signing certificate from our identity provider expires in February. Does the app warn us, and what happens to sign-in on the day if nobody acts?",
    comments: [],
    steps: [],
  },
  {
    key: "change-billing-contact-email",
    author: "nina",
    title: "Change the billing contact email",
    daysAgo: 2.2,
    isPrivate: true,
    labels: ["billing"],
    body: "Invoices go to me. Please send them to our bookkeeper in future, at books@ on our domain. I could not find where to change it.",
    comments: [],
    steps: [],
  },
  {
    key: "pdf-currency-symbol-for-cad",
    author: "saul",
    title: "PDF currency label for Canadian dollar quotes",
    daysAgo: 1.5,
    labels: ["feature request", "pdf"],
    body: "We quote one customer in Canadian dollars. The PDF prints $ with nothing to say which dollar. I would like \"CAD\" printed next to each price, or once in the header, when the quote's currency is not our shop's currency.",
    comments: [],
    steps: [],
  },
  {
    key: "template-shared-with-wrong-plant",
    author: "tess",
    title: "A template made for one plant shows up in the other plant",
    daysAgo: 1,
    isPrivate: true,
    labels: ["bug"],
    body: "The template \"Valve body 2 inch, 316\" was built for our Copper Creek plant with that plant's horizontal mill. Estimators at our second plant see it in their list and used it yesterday for quote Q-0931 for one of our pump customers. Their plant has no horizontal mill, so the quote priced an operation on a machine they do not have.",
    comments: [],
    steps: [],
  },
  {
    key: "tax-exempt-certificate-upload",
    author: "ines",
    title: "Where do we send our tax exemption certificate?",
    daysAgo: 0.2,
    isPrivate: true,
    labels: ["billing"],
    body: "Northgate Machine is exempt from sales tax on software in our state. Yesterday's invoice has $14.40 of tax on it. Where do I upload the certificate, and can that invoice be corrected?",
    comments: [],
    steps: [],
  },
];

# Intent: the Accountable MVP

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## Proposed outcome

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

The everyday workflow starts with reviewing the dashboard, following up with inbound leads and existing customers, recording conversations and progressing deals through the pipeline. The salesperson should be able to manage these relationships and opportunities in Accountable throughout a realistic sales day without needing a separate spreadsheet.

### Five sections

- **Dashboard**, the landing page: how sales are going at a glance. Deals won and revenue won month by month for the last 12 months, based on the actual close dates of won deals, the open pipeline and its expected revenue (each deal's value times its probability of close), a tapered historical sales funnel showing how much value has reached each stage through Won, recent activity, and the follow-ups that are coming up or overdue. The funnel counts each active deal through the furthest stage it has ever reached, including deals that later move backwards, are reopened or are lost. The pipeline figures cover all open deals. It should be visually stunning, with at least a line chart, a bar chart and a visual of the pipeline. The selected design and exact chart calculations are defined in spec.md.
- **Organizations**: the companies we do business with. Open one to see its contacts and deals.
- **Contacts**: the people we deal with, including leads and customers, with a filter by status. Open one to see their organization and a timeline of everything that has happened with them.
- **Deals**: the potential sales, with each one's stage, value and close date. Open one to see its details and its timeline. A deal still open after its expected close date stands out, in the table and on its pipeline card.
- **Pipeline**: the deals as cards on a board, one column per stage. Drag a card to another column to change the deal's stage, or within a column to change its place; a card can be dropped anywhere in a column, and it stays where it was dropped. A new deal can be added straight into a column, at that stage. The board shows the total value and expected revenue of the deals still open, each column shows its own, and the figures change as soon as a card moves.

Every table has a search box, columns you can sort by clicking their headings, a way to add a new record, and edit and delete on each row. That's how we add a new deal, a new lead or a new customer. Deleting asks first, and says what will happen to the records linked to the one being deleted.

Deleting an organization, contact, deal or activity marks the record as deleted in the database and preserves its data, links and history. It is removed from the active lists and selection options. Linked records remain available and their links to deleted records are clearly identified. The salesperson can view the retained record and history through those links and reassign links to active records when editing. Deleting one record does not delete its linked records or clear their links. Deleted deals are excluded from dashboard totals and the pipeline. Deleted activities remain identifiable in linked timelines and are excluded from recent activity and active follow-up tasks on the dashboard. Follow-ups belonging to a deleted contact or deal remain actionable unless the activity itself is marked deleted or done.

From any active contact or deal you can log an activity (a note, call or email) and give it a follow-up date. A follow-up shows on the dashboard as a task until it's marked done or deleted. Activities can be edited and deleted too. If a deal has a main contact, an activity logged on the deal also appears in that contact's timeline, using the same activity record. When a deal moves to another stage, including Won or Lost, an entry such as "Moved from Proposal to Negotiation" appears in its timeline and in the dashboard's recent activity by itself.

### Four kinds of record

- **Organization**: a company we do business with. Name, website, industry and notes. An organization has many contacts and many deals.
- **Contact**: a person we deal with. Name, email, phone, job title, the organization they belong to, and a status (lead, qualified or customer). Every new contact must belong to an existing, active organization. A lead is a contact with the lead status, so there's no separate list of leads.
- **Deal**: a potential sale. Name, the organization, an optional main contact, its stage (New, Qualified, Proposal, Negotiation, Won or Lost), its value in US dollars, its probability of close, and its expected or actual close date. Every new deal must be linked to an active organization. If a main contact is selected, the contact must be active. Stage probabilities are New (10%), Qualified (25%), Proposal (50%), Negotiation (75%), Won (100%) and Lost (0%). A deal takes its stage's probability when created or moved, and a probability set by hand is kept until the stage changes. When a deal enters Won or Lost, including when it is created in one of those stages, its actual close date is set to today. A closed deal can be reopened in an open stage, at which point the salesperson must choose a new expected close date and the deal takes the new stage's probability.
- **Activity**: something that happened, or needs to happen, with a contact or deal. Type (note, call or email), the contact or deal it relates to, a description and when it happened, and optionally a follow-up date and whether it's done.

### Sample data

Accountable comes with realistic sample data, so every screen looks alive the first time it starts: organizations across several industries, contacts at every status, deals at every stage (including deals won and lost over the past months, deals expected to close in the months ahead and a few running late), and activities with some follow-ups due soon and some overdue.

### Look and feel

The look follows Accountable's brand guidelines, which take priority over any general design guidance. The MVP is light mode, designed for a laptop or desktop screen.

## Affected users and systems

- One salesperson at a small business, using Accountable on their own computer every day to manage inbound leads and ongoing customer relationships. The rest of the sales team joins later.
- No other systems are involved yet.

## Constraints

- The technology in `docs/TECH_STACK.md`.
- The MVP is intended for a small personal CRM dataset of a few hundred records. Data integrity and an easy, reliable everyday workflow take priority when making trade-offs.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.
- Not in the MVP: sign-in, user accounts or several users; a dark mode or a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Success criteria

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and marked deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first. For all four record types, deletion keeps the saved data, linked records and history, removes the deleted item from active views, and clearly identifies existing links to it. Linked records remain usable and can be reassigned. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. Creating a contact requires an active organization. A deal can be created with or without a main contact, and must have an active organization.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close to the agreed stage default, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out. Marking a deal Won or Lost sets today's date as its actual close date, and reopening it requires a new expected close date.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of stage. If the deal has a main contact, a deal activity also appears on that contact's timeline, as one shared record. Activities can be edited and marked deleted. Follow-ups show on the dashboard as upcoming or overdue until they're marked done or deleted, even if a linked contact or deal is marked deleted.
6. The dashboard's monthly wins and revenue match won deals' actual close dates over the last 12 months. Its pipeline totals match all open deals and their weighted expected revenue. The dashboard reflects changes, including when a deal is marked won or deleted or a follow-up is added, completed or deleted.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before it's called done, someone has used it end to end in a real browser, the way a salesperson would: every section and every action above, each screen checked by eye, with no errors in the browser's console. Passing tests is necessary, but it isn't enough.
9. A first-time salesperson can find their way around and discover the core workflow within a few minutes without training. The salesperson can carry out a realistic working day without a separate spreadsheet, trust that their changes and customer history are still there afterward, and demonstrate the polished app to a real small business.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what are for a later intent.
- Making Accountable available to people beyond the computer it runs on is for later too.

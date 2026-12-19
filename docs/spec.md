# Accountable MVP specification

Accountable helps a small business keep track of its customers, sales and follow-ups in one place. It begins as a sales CRM for one salesperson and will eventually grow into a broader business management system, including ERP.

## Concerns resolved in design review

1. **Contacts and companies.** Every deal belongs to a company and can have a main contact there. If a person moves to another company, create a new contact and mark their old record No longer relevant, keeping its history.
2. **Activity history.** A change of main contact affects future activities. Earlier conversations stay with the original contact. The deal keeps its complete timeline.
3. **Deleted records.** Keep all deleted records and their relationships in the database. They disappear from active lists and totals, but linked history remains readable and existing follow-ups can still be completed. A database administrator can access retained records.
4. **Close dates.** Won and Lost deals initially close on today's date, which can be corrected to a past or current date. Reopening requires a newly chosen expected close date.
5. **Probabilities.** Moving a deal to a new stage sets that stage's default probability. The salesperson can adjust it in open stages. Won stays at 100% and Lost stays at 0%.

The detailed implementation assumptions and approved visual design are in Part 2. Performance measurements and platform verification will be settled during the next stages.

## The product

The salesperson starts their day by reviewing sales and outstanding follow-ups. They can add leads, manage existing customer relationships, record conversations and track opportunities as they progress. Everything they save is available when they return to Accountable.

The five main areas support that working day.

- **Dashboard** gives a clear overview of sales results, current opportunities and upcoming or overdue work, with a historical sales funnel that shows how much deal value has reached each stage from New through Won.
- **Organizations** keeps the companies the business deals with, together with their contacts and deals.
- **Contacts** manages the people involved in those relationships, from new leads to existing customers, and shows their activity history.
- **Deals** tracks each potential sale, including its value, progress, probability and close date.
- **Pipeline** presents deals visually so the salesperson can move them through the sales process and see the financial effect immediately.

Organizations, contacts, deals and activities are the four main record types. A lead is simply a contact whose status is Lead.

## MVP scope and success

The MVP serves one general small-business salesperson with a few hundred records. It runs locally on a laptop or desktop, works offline after setup, and opens with realistic sample data. Data integrity, easy everyday work and a polished professional interface are the priorities. Every screen uses the Accountable brand in light mode.

Success means a first-time user can find their way around within a few minutes, work through a realistic sales day without a separate spreadsheet and trust that their customer history and changes will be there when they return. The finished app should also be suitable for demonstrating to a small business.

Sign-in, accounts, shared data between users, public hosting, phone layouts, dark mode, AI features, email/calendar/phone integrations, additional currencies, extra reports, tags, custom fields, configurable pipeline stages, importing/exporting and a deleted-record archive or restore UI are outside scope. Supabase and Render are future technology choices.

## Reading the rest of the specification

Part 1 defines the testable product requirements. Part 2 describes the architecture, data, interface and verification design. The agreed [intent](intent.md) governs product behavior and the [technology stack](TECH_STACK.md) governs technology choices. The owner selected [mockup 4](mockups/04-combined.html) as the visual reference for the Dashboard and Pipeline.

# Part 1 — Requirements

## 1. Terms and definitions

| Term | Definition |
| --- | --- |
| Today | The current calendar date in the local time zone of the computer running Accountable. |
| Active record | A record with no deletion timestamp. |
| Deleted record | A record with a deletion timestamp. All of its stored fields and references remain in the database. |
| Relevant contact | An active contact with the relevance marker set to Relevant. An active contact can also be No longer relevant. |
| Eligible main contact | A relevant active contact belonging to the deal's active organization. Eligibility is checked when making a new assignment. |
| Existing retained link | A stored reference to a record, including one marked deleted or a former contact. The referenced ID stays unchanged until deliberately replaced or cleared. |
| Open deal | A deal in New, Qualified, Proposal or Negotiation. Only active open deals count toward the current pipeline metrics. |
| Closed deal | A deal in Won or Lost. |
| Late deal | An active open deal whose expected close date is strictly before today. |
| Open pipeline value | Sum of all active open deal values, regardless of expected close date. |
| Weighted value | Deal value in cents multiplied by probability divided by 100, rounded half up to the nearest cent for that deal. |
| Expected revenue | Sum of the weighted values of all active open deals. |
| Furthest stage reached | The highest-ranked stage in New, Qualified, Proposal, Negotiation, Won that a deal has ever occupied. Every deal starts with at least New for reporting purposes. |
| Cumulative funnel value | Sum of the current unweighted values of active deals that have reached the given stage or any later stage through Won at any time. |
| Month won | Calendar month of the current actual close date of an active deal currently in Won. |
| Outstanding follow-up | An active user activity with a follow-up date whose done flag is false. |
| Overdue / due today / upcoming | Follow-up date before / equal to / after today, respectively. All three are outstanding tasks until completed or deleted. |
| Stage change | A system-generated Activity linked to the deal, recording a successful change between different stages. |
| Sales status | Contact's Lead, Qualified or Customer status. Independent of relevance and deal stage. |

## 2. Navigation and application shell

- **APP-01.** The landing page is the Dashboard at `/`. Persistent navigation shows Dashboard, Organizations, Contacts, Deals and Pipeline in that order, with an unmistakable selected state.
- **APP-02.** The section routes are `/organizations`, `/contacts`, `/deals`, and `/pipeline`. Record detail routes are `/organizations/:id`, `/contacts/:id`, and `/deals/:id`. Direct navigation, browser refresh, back and forward work for those routes.
- **APP-03.** Each section has its own page title and a prominent primary action when a record can be added there. Users can return to the parent section or previous record from detail pages. Preserve the previous list's search, sort and filters when returning.
- **APP-04.** When opening a known deleted ID from an existing link, show its retained historical detail and deletion status. When a record ID or route does not exist, show a clear message and a way to return to the appropriate section.
- **APP-05.** An unavailable backend produces a recoverable error with instructions to check that Accountable is running and a Retry action. If valid data was already displayed, indicate that it might be out of date while retaining it. An error must never appear as an empty successful list.
- **APP-06.** The application uses the Accountable brand in light mode and follows the selected mockup 4. Layout and information hierarchy support everyday CRM work at laptop and desktop sizes. Display all USD amounts with the `$` prefix, thousands separators and two decimal places. Chart axes may use abbreviated dollar amounts, with exact amounts in tooltips. Use this same formatting in summaries, tables, details, Pipeline cards and charts, and show a dollar prefix in monetary input fields.
- **APP-07.** A first-time salesperson can find the five sections and discover the actions to add a contact, add a deal, log a follow-up, and move a deal within a few minutes without training. Verify this with a person using the completed browser application.

## 3. Shared record tables and forms

### Tables

- **TAB-01.** All active organization, contact and deal tables, including related-record tables on active details, contain a Search field, sortable data column headings, an Add action, and visible row actions for Edit and Delete. Opening the record name goes to its detail page.
- **TAB-02.** Search updates as the user types, ignores letter case and matches meaningful displayed field values including names, visible relationship names, contact details, statuses and formatted amounts or dates when present. Trim leading and trailing search whitespace. Multiple filters apply together with search. Clearing search leaves any selected filters in place.
- **TAB-03.** Clicking a data heading toggles ascending and descending order and displays the direction. Names and text sort case-insensitively. Dates, counts, probabilities and money sort by their underlying values. Blank values sort last in either direction and record ID breaks ties in ascending order. The action column is fixed.
- **TAB-04.** All active rows are available for search and sort. This dataset needs no server-side paging. The primary table's query, sort direction and filters are preserved in its address so the view survives browser refresh and returning from detail. Related tables preserve their own independent controls.
- **TAB-05.** The initial sort and exact visible fields for the primary tables follow the table below. Compatible related tables reuse their columns and default sort.
- **TAB-06.** The Contacts status filter includes All, Lead, Qualified, Customer and defaults to All. Its separate relevance filter includes All, Relevant, No longer relevant, defaulting to All. Both apply at the same time as search.
- **TAB-07.** An empty active collection shows a message and its Add action. A zero-results search or filter displays a different message with a Clear search or Reset filters action, retaining the ability to add. Both retain table headings and context.
- **TAB-08.** A loading view and fetch failure have explicit states. Existing visible data remains usable for reading during a refresh. Saved mutations update the current table and all affected views without requiring the user to reload the page.
- **TAB-09.** A deleted record is absent from the active table even if its ID was previously visited or selected. An active row with a deleted referenced record shows the retained name and suffix Deleted. A main contact marked No longer relevant shows that label. Both references remain clickable (DEL-03).

| Table | Columns in display order | Default sort |
| --- | --- | --- |
| Organizations | Name, Website, Industry, Contacts, Deals, Actions | Name A–Z |
| Contacts | Name, Organization, Job title, Work email, Phone, Status, Relevance, Actions | Name A–Z |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Close date, Actions | Most recently created first |

Organization counts are counts of active contacts and active deals, respectively. The deal date column displays the expected date in an open stage and actual date in a closed stage. The optional main contact displays an em dash when absent.

### Forms

- **FORM-01.** Add and Edit use the same record form in a focused dialog. Add starts with the documented defaults and relevant context from its entry point. Edit starts with the saved values. Save changes commits validated input. Cancel closes without modifying the record or its related data.
- **FORM-02.** Required and optional fields follow the table below. Show visible labels and indicate required fields. Empty optional text is treated as null after trimming. Name and activity description cannot be blank or whitespace only. Two records can share a name.
- **FORM-03.** Work email is optional and is checked for valid address format when provided. The work email is for the contact's current organization. Website is optional and must be an HTTP or HTTPS URL when provided. Accept a hostname without a scheme and normalize it to HTTPS. Phone is text and preserves international prefixes and punctuation.
- **FORM-04.** A deal value must be provided as a nonnegative amount in USD with up to two fractional digits. Probability is an integer from 0 to 100. Open expected dates may be past, current or future. A corrected actual date must be no later than today. Calendar values cannot be blank when the current transition or stage requires them. Date behavior for deals follows DEAL-01 through DEAL-07.
- **FORM-05.** Organization and main-contact selectors are searchable by name (and work email for contacts). Selection options exclude deleted records and exclude no-longer-relevant contacts from new main-contact assignments. Existing retained links are shown even when they are ineligible for a new selection. An optional main contact can always be explicitly cleared.
- **FORM-06.** If the salesperson has no eligible organization for a new deal or contact, explain that an active organization is required and provide a way to open Organizations. An empty main-contact picker still allows creating a deal without a contact. Choose the deal's organization before selecting a main contact.
- **FORM-07.** Frontend field validation helps before submission. Backend validation independently enforces the same rules. Show errors next to the relevant field in plain language and retain the user's entries when a save fails. Backend failure also produces a short operation-level error. Never report success before persistence has been confirmed.
- **FORM-08.** Prevent duplicate submission while a write is in progress. On success, close the form, refresh affected data and show a brief saved message. On failure, leave the form open with entered values. When editing from a table or detail, return to that context. A successful direct creation appears in its appropriate table, or at the end of its preselected Pipeline column.

| Record | Required fields | Optional fields | Defaults and conditional fields |
| --- | --- | --- | --- |
| Organization | Name | Website, Industry, Notes | Empty text |
| Contact | Name, Organization, Status, Relevance | Work email, Phone, Job title | Lead, Relevant |
| Deal | Name, Organization, Stage, Value | Main contact | New unless the context specifies a stage. Stage default probability. Expected close date required when open. Actual close date assigned by the system on entering a closed stage. |
| User activity | Type, Description, Occurrence time, source Contact or Deal | Follow-up date | Note, now, done false. The source is set by the detail page. |

### Relationship and employer rules

- **REL-01.** A new contact and a new deal each require an active, existing organization. A deal's optional newly assigned main contact must be eligible at the time of saving. Neither record can be saved with a missing organization.
- **REL-02.** Selecting an organization in the deal form limits new main-contact choices to its active relevant contacts. Changing a deal's organization requires clearing its former main contact or selecting one belonging to the new organization before saving. There is no silent reassignment or automatic record deletion.
- **REL-03.** A person moving to a different employer is represented by a new contact at that employer. Keep the former contact's organization and work email and mark it No longer relevant. The previous contact's name may equal the new record's name. Existing activity attribution and deal links remain intact.
- **REL-04.** The relevance marker can be corrected in the contact edit form and is independent of Lead, Qualified or Customer. Marking No longer relevant excludes the contact from future main-contact choices while preserving its record, contact status, activities and current deal references.
- **REL-05.** The salesperson may correct a contact's organization when entered incorrectly or reassign a contact whose organization was deleted. Reject the correction if an active deal would consequently reference a main contact at a different organization. Present the affected deals and let the salesperson first clear or replace their main-contact links. Deleted deal records and their history remain retained.
- **REL-06.** Unrelated edits and deal stage moves are allowed when an existing organization or main-contact reference is deleted, or the main contact is no longer relevant. Deliberate replacement links must satisfy current eligibility. Existing historical activities retain their original reference IDs (ACT-03).

## 4. Organizations, Contacts and Deals details

### Organizations

- **ORG-01.** The Organizations section offers the primary table and a form for name, website, industry and notes.
- **ORG-02.** The organization detail page shows its stored details, website link if present and notes, with Edit and Delete actions. It lists separate active Contacts and Deals tables, with navigable names and the shared table behaviors.
- **ORG-03.** Add contact and Add deal from an active organization's related tables preselect that organization. For deleted organizations, retained details and linked records are read-only views. The user can visit a linked active record to edit or reassign it.

### Contacts

- **CON-01.** The Contacts section provides the primary table, status and relevance filters, and the contact form that includes the relevance control. Work email, organization, job title, phone, status and current relevance appear on the detail page.
- **CON-02.** The contact detail page links to its organization and has Edit, Delete and Log activity actions. It shows a table of active deals where the contact is currently the main contact, and its Activity timeline (ACT-01 through ACT-07). Historical activity remains visible even after the contact ceases to be the deal's current main contact.
- **CON-03.** Add deal from the contact detail preselects its organization and the contact only when both records are active and the contact is relevant. If the contact is no longer relevant with an active organization, preselect the organization and leave main contact blank. If the organization is deleted, explain the required reassignment before creating a deal for that contact.
- **CON-04.** A deleted contact can be opened through a retained reference. The contact's original data and timeline stay readable and are labeled Deleted. New activities cannot be logged directly on the deleted contact. Active follow-up tasks belonging to it remain actionable (TASK-04).

### Deals

- **DEAL-01.** The Deals section lists stage, organization, optional main contact, value, probability, and applicable close date. A late deal has a visible Overdue label and alert color accent next to its date. The detail page shows the same values, links to organization/main contact, and the full deal Activity timeline, with Edit, Delete and Log activity actions. Historical deal details are read-only and labeled Deleted.
- **DEAL-02.** A newly created deal uses the selected stage's default probability. The main Deals Add action starts at New and the Pipeline column Add action starts at its column's stage. Every open deal has an expected close date. Every closed deal has an actual close date.
- **DEAL-03.** The stages, their order and probabilities are fixed as below. Editing an open deal in its current stage allows a manual probability override, which persists through any unrelated edit or same-stage reorder. The UI displays Won and Lost probabilities read-only and the backend enforces them.
- **DEAL-04.** All stage transitions, regardless of entry point, follow the transition table below. In particular, changing stage resets probability and records exactly one stage change Activity with the previous and destination stages. Retain the recorded stages for historical funnel reporting. A same-stage reorder or unrelated edit creates no stage change Activity.
- **DEAL-05.** Entering Won or Lost (including creating directly in those stages) assigns today's actual close date. If an expected close date was already saved, retain it as historical data. A deal created directly in a closed stage starts without an expected date. Creating directly in a closed stage records no transition because there was no previous stage.
- **DEAL-06.** On a closed deal's edit form, if it remains in that same closed stage, allow correcting its actual date to any past or current date. Changing unrelated fields keeps the saved actual date. Date correction alone creates no stage change Activity and keeps the fixed probability. Revise any affected dashboard month totals.
- **DEAL-07.** Reopening a closed deal in an open stage requires an explicitly selected new expected close date before the save. Start that date field empty. The salesperson may deliberately choose any valid expected date. Clear the stored current actual date, retain earlier stage-change entries and apply the new stage's probability atomically. Cancel leaves all fields, card position and history unchanged.
- **DEAL-08.** Moving between stages or closing a deal never changes a contact's sales status. Editing the contact's Lead, Qualified or Customer status is an explicit action in the contact form.

| Stage | Probability when created or entered | Outcome |
| --- | ---: | --- |
| New | 10% | Open |
| Qualified | 25% | Open |
| Proposal | 50% | Open |
| Negotiation | 75% | Open |
| Won | 100%, fixed | Closed |
| Lost | 0%, fixed | Closed |

| Action | Probability after action | Date rules | Stage change Activity |
| --- | --- | --- | --- |
| Create in open stage | Default for stage | Expected date required, actual empty | None |
| Create in closed stage | Fixed 100% or 0% | Actual today, expected null | None |
| Edit without stage change | Saved or explicit override in an open stage, fixed in a closed stage | Allow appropriate valid date edit | None |
| Reorder within current stage | Unchanged | Unchanged | None |
| Open to a different open stage | Destination default | Keep expected date unless the edit explicitly supplies a new one | One |
| Open to Won or Lost | Destination fixed value | Actual today, retain prior expected | One |
| Won to Lost or Lost to Won | Destination fixed value | Actual today, retain prior expected | One |
| Closed to any open stage | Destination default | Explicit new expected date, clear actual | One |

## 5. Soft deletion and historical access

- **DEL-01.** Deleting an organization, contact, deal or activity requires confirmation. Name the record, state that it leaves active views, and explain the consequences for linked records and tasks. Cancel changes nothing.
- **DEL-02.** On confirmation, mark the record deleted by writing its deletion timestamp. Retain the record, other saved fields, references and activity history in SQLite. Deletion never removes or clears links on other records and never marks related records deleted. A repeated request for an already deleted record succeeds without altering its original deletion timestamp.
- **DEL-03.** Active lists and new-record selection options exclude deleted records. Any surviving reference (for example, an active deal's organization) shows the original record name with a Deleted label and opens the retained detail. The record's retained values and relationships remain available for reading through those references. An otherwise unreachable deleted record is still accessible by a database administrator directly in SQLite.
- **DEL-04.** Active related records remain accessible and independently editable when their organization, contact or deal is marked deleted. The salesperson can replace retained relationship values with eligible records. They can clear a deal's optional main contact.
- **DEL-05.** Deleted deals disappear from the Pipeline and all Dashboard deal metrics, including prior monthly wins and revenue. Deleting their organization or main contact leaves the deal itself active and its metrics unchanged.
- **DEL-06.** Deleted activities remain in their linked timelines, visibly labeled Deleted with their original data and references. They are read-only and excluded from Dashboard recent activity and outstanding tasks. This applies to user-logged activities and system stage change Activities. A deleted stage change still records a stage that its deal reached, so it remains part of historical funnel calculations for active deals.
- **DEL-07.** Active activities remain eligible for the Dashboard recent feed and their outstanding follow-ups remain actionable even if the linked parent organization, contact or deal is deleted. Show the deleted reference on the active activity or task. The deleted record itself contributes no metric or standalone dashboard entry.
- **DEL-08.** Successful deletion refreshes affected active tables, board, totals, timelines and tasks. Deleting from a record detail returns to its active table. A rejected delete or cancelled confirmation leaves the previous view and data unchanged. Deleted details omit parent editing, creation and deletion actions, but users can navigate to and edit linked active records, and outstanding task actions operate on the active activities.

| Record being marked deleted | Confirmation and result |
| --- | --- |
| Organization | Name it and give counts of active linked contacts and deals. Explain they remain available, with their organization link labeled Deleted. |
| Contact | Name it and give counts of active deals where it is main contact and active linked activities. Explain links, history and outstanding activities remain. |
| Deal | Name it and give counts of active linked activities and outstanding tasks. Explain the deal leaves the Pipeline and Dashboard totals, while history and tasks remain. |
| Activity | Show type and a short description. Explain that it remains marked Deleted in linked timelines and leaves recent activity or outstanding tasks. |

Counts reflect current linked data at the time the confirmation opens. The explicit database reset is defined separately in RUN-04.

## 6. Activity and follow-up behavior

- **ACT-01.** Every active contact and active deal detail has a Log activity action. Users can add a Note, Call or Email, with a description, occurrence date and time (default now), and optional follow-up date. Creating an activity directly against a deleted contact or deal is invalid.
- **ACT-02.** Contact activities store the contact reference. Deal activities store the deal reference and its main-contact reference, if present when the activity is saved. The backend derives the main-contact link from the current deal. When the deal has no main contact, the activity belongs to the deal timeline alone.
- **ACT-03.** Store one activity row so both timelines reference the same ID. Changing the main contact affects future activity attribution. Historical activities retain their original contact ID, including contacts now irrelevant or deleted. If an existing deal still points to a former or deleted contact, its logged activity preserves that stored link until the salesperson reassigns or clears it. For example, Jane's past call stays with Jane when Alex becomes the main contact, and Alex's subsequent call is associated with Alex.
- **ACT-04.** A successful change to a different deal stage creates one Stage change Activity with the deal ID, no contact ID, the previous and destination stages, a system timestamp and description of the form “Moved from Proposal to Negotiation”. It appears on the deal timeline and recent activity feed. Its type, previous and destination stages, timestamp and description are system-managed and cannot be edited or assigned a follow-up. It can be marked deleted under DEL-06.
- **ACT-05.** Deal and contact timelines list their stored matching activities newest first by occurrence timestamp, then activity ID descending. Each item shows the type, local date/time, text, related contact/deal links, and follow-up date and completion state where applicable. A shared record appears once in each relevant timeline and once in the recent activity feed. All entries remain available in the timeline as it scrolls.
- **ACT-06.** Active user activities support Edit and Delete from every timeline in which they appear. Edit allows type (Note, Call or Email), description, occurrence time and follow-up date or completion state, preserving the original reference IDs. The other timeline and Dashboard immediately reflect the same saved activity. Deleted entries expose no write actions.
- **ACT-07.** Use a labeled placeholder for a timeline with no entries and offer Log activity for an active parent. Retained details show their activities, including deleted entries, with historical data readable.

- **TASK-01.** An active user activity with a follow-up date and done=false is an outstanding task. Once done or deleted, it leaves the active task list. Date-only comparison to the server's local Today determines overdue, due today and upcoming status. A task due today is still outstanding.
- **TASK-02.** The Dashboard lists every outstanding task, ordered by earliest follow-up date and then ascending activity ID. Each item shows what needs doing, its date, related record links, status and Mark done action. Overdue and due-today items are distinguished with text. Upcoming tasks remain visible below them.
- **TASK-03.** Mark done updates the original activity in place. Its historical timeline entry remains and shows Done. The user can mark a completed follow-up pending again from the activity edit form or timeline control. Changing a completed task's date preserves completion unless explicitly reset. Clearing the follow-up date sets done=false.
- **TASK-04.** Tasks on an active activity are still actionable when a parent record is deleted or a contact becomes irrelevant. Their link shows the parent status and opens the retained record. Dashboard task actions provide completion, Edit and Delete even when the parent is deleted.
- **TASK-05.** Delete follow-up marks its underlying activity deleted after a confirmation that explains this. Its history remains visible in relevant timelines; only the outstanding task or recent entry is removed. Changes made to follow-up date, completion or deletion are reflected in the Dashboard without a reload.

## 7. Pipeline

- **PIPE-01.** The board has six columns in order New, Qualified, Proposal, Negotiation, Won, Lost. Every active deal is displayed in its current stage, including closed ones. Deleted deals have no card.
- **PIPE-02.** Board summary shows open pipeline value and expected revenue. Each open column shows its active deal count, total value and expected revenue. Won and Lost show their own closed deal counts and unweighted value. Closed deals never contribute to the board's open summary.
- **PIPE-03.** A card shows deal name, organization, value, probability and expected or actual close date according to stage. It opens the deal detail on click. An overdue date on an open deal includes an Overdue label and alert accent. A clearly identifiable drag area allows moving without accidentally opening the detail.
- **PIPE-04.** Add deal is available in every column with its stage preselected and default probability. New cards and cards moved by editing a stage outside the board are appended at the end of the destination column. Other card order remains stable.
- **PIPE-05.** Drag a card anywhere within its own column or another column, including between cards, before the first card, after the last or into an empty column. Show a prospective insertion slot. Persist the exact resulting order in the affected active columns. Same-stage reorder changes order only. Keyboard drag-and-drop and edit-form stage selection are available.
- **PIPE-06.** On a valid drop, immediately reflect the candidate order, stage, probability, dates and board totals on screen. Submit the move as one transaction. Reconcile with the authoritative saved result. If the save is rejected, restore the prior order and values, show an actionable error, and refresh from the backend. A cancelled drag does not write.
- **PIPE-07.** For a drop from closed to open, prompt for a new expected date before showing a committed move. Save applies DEAL-07. Cancel or invalid input leaves the card where it was, with no changed probability, date, totals or timeline entry. Dropping into Won or Lost immediately removes the deal from open figures and uses today's actual date.
- **PIPE-08.** After reload and application restart, every active card stays in precisely the saved order and stage. Column headers and board totals remain visible when scrolling longer columns. Narrow laptop widths permit horizontal board scrolling to maintain readable card widths.

## 8. Dashboard

- **DASH-01.** The Dashboard opens by default and shows the current open pipeline value and expected revenue prominently, making the current sales position visible from the first screen. Figures include all active open deals regardless of expected close date.
- **DASH-02.** A revenue line chart shows USD won by month, and a count bar chart shows deals won by month, for exactly 12 consecutive local calendar months ending in the current month. Each month is shown even if its totals are zero. Use actual close dates of active deals currently in Won. Lost, deleted and reopened deals currently in an open stage contribute no wins. The current month is identified as in progress.
- **DASH-03.** A tapered historical sales funnel shows how much value has reached each of five stages in order from New through Qualified, Proposal, Negotiation and Won. Count every active deal, including active Lost deals and deals outside the 12-month chart period, in New and every subsequent stage up to and including the furthest funnel stage it has ever occupied. A deal that skips stages counts for the intervening stages. Moving backwards, reopening or subsequently marking a deal Lost preserves its earlier progress. A deal created directly in Won counts in all five stages, and a deal created directly in Lost counts at least in New. Lost deals contribute through the furthest stage they reached, with no separate Lost segment. Exclude soft-deleted deals. Use each included deal's current unweighted value. The top width of each segment is proportional to its cumulative historical value on the shared scale. All five labels and amounts remain readable, including stages with zero value.
- **DASH-04.** The outstanding follow-up panel displays every task in TASK-01 through TASK-05, with overdue and due-today work first. Tasks can scroll within the panel when necessary. Keep direct access to the task actions.
- **DASH-05.** Recent activity shows the ten latest active activities, including stage change entries, sorted by occurrence time descending then ID descending. Include type, description or readable excerpt, related contact/deal links, and local date/time. If fewer than ten exist show those available. A shared activity produces one entry, and any deleted parent link is labeled.
- **DASH-06.** Values and lists refresh after relevant writes. A deal edit, stage move, reopening, close-date correction, deletion, or follow-up addition, edit, completion or deletion changes all affected Dashboard metrics and lists on the next successful refresh. The board and Dashboard use the same underlying current open total calculations. The historical funnel uses each active deal's furthest stage reached and current value. Today and month boundaries use the server's local date.
- **DASH-07.** Empty metrics remain visible at zero, months remain present, and every chart or task/activity panel offers a useful empty state. A zero denominator must not produce an invalid percentage or chart geometry. No deleted active record is displayed as a standalone Dashboard item or counted in metrics.

### Calculation rules

| Figure | Rule |
| --- | --- |
| Open count and value | Count and sum value_cents for active open deals. |
| Deal weighted value | For a nonnegative integral value_cents V and probability P, floor((V × P + 50) / 100) cents. |
| Open expected revenue | Sum the individually rounded weighted values of all active open deals. |
| Open stage value and expected revenue | Use the same rule restricted to active deals at that stage. |
| Closed column value | Sum of active deals' unweighted values in Won or Lost. Expected revenue is omitted. |
| Monthly win count | Active deals currently Won whose actual close date is within the calendar month's start-inclusive, next-month-start-exclusive interval. |
| Monthly won revenue | Sum of the values of those monthly wins. |
| Historical cumulative funnel | For each stage in New, Qualified, Proposal, Negotiation, Won, sum value_cents and count active deals whose furthest stage ever reached is that stage or later in this sequence. Include currently Lost deals from New through their furthest stage. Use each deal once per applicable segment, including previously completed Won deals that reopened. |
| Follow-up count / status (if displayed) | Count active activities with date set and done=false, classified by date relative to Today. |

Store and calculate USD amounts in integer cents. For example, a $125.01 deal weighted at 25% produces $31.25. A $0.05 deal at 10% produces $0.01. Adding two such five-cent deals produces $0.02 in expected revenue, ensuring stage totals equal their deal-level weighted amounts.

The approved mockup gives a concrete historical funnel example. The current stage values are $35,300.00 in New, $50,800.00 in Qualified, $74,500.00 in Proposal, $72,700.00 in Negotiation, $368,800.00 in Won and $38,200.00 in Lost. Its illustrative history includes Inventory rollout ($24,000.00), which moved back from Negotiation to Qualified, Annual renewal ($13,500.00), which reopened from Won in Negotiation, and three lost deals that previously reached Proposal ($17,000.00), Qualified ($12,400.00) and New ($8,800.00). All other deals' furthest stages are their current stages. The five historical cumulative values are $640,300.00, $596,200.00, $557,000.00, $465,500.00 and $382,300.00 respectively, with corresponding deal counts of 34, 30, 27, 23 and 20. Open pipeline value is $233,300.00. The historical Won segment includes the reopened renewal, while the monthly wins and Pipeline Won column use currently Won deals and therefore total $368,800.00 in this sample.

## 9. Sample data and lifecycle

- **SEED-01.** On creating a fresh database, initialize the fictional sample dataset exactly once. An existing initialized database is never treated as fresh just because its active lists contain no records. Saved entries and deletion timestamps survive later starts.
- **SEED-02.** Use deterministic content and relative dates so the first run and explicit seed look current on any local calendar date. Every section shows populated data with a useful range of statuses, stages, values, dates and activities.
- **SEED-03.** Aim for the distribution below for the sample dataset. The sample shows late and upcoming work, optional main contacts, a former contact, weighted revenue, monthly won history and plausible historical stage changes, including deals moved backwards, lost after reaching different stages and reopened from Won. Record links and stage values satisfy the same persistence rules as manually entered data.
- **SEED-04.** Use wholly fictional business and person names, with email and website addresses using `.example` domains. Do not rely on any internet service or external media to display the sample records.

| Record / subset | Target | Required coverage |
| --- | ---: | --- |
| Organizations | 20 | At least 5 industries, varied websites and notes |
| Contacts | 50 | All three sales statuses, at least one former contact marked No longer relevant, a mix of inbound leads and ongoing customer relationships |
| Open deals | 24 | Six in each open stage, at least five late, one due today, future dates spanning the next three months, and at least three manually overridden open probabilities |
| Closed deals | 24 | 16 Won and 8 Lost dated across the past 12 calendar months, at least one win every month including this month |
| Deals without main contact | At least 6 | Include both open and closed deals |
| Activities | About 160 | All three user activity types, automatic stage-change histories with structured previous and destination stages, direct contact activities, shared deal/contact activities, deal-only activities, completed tasks and outstanding tasks |
| Outstanding follow-ups | At least 16 within activities | At least five overdue, two due today and five future-dated |

Generate dates from the seed day so no sample actual close date is in the future, including when seeding on the first day of a month. Positions within each stage differ and are deterministic. Sample records are editable through the same product workflows.

## 10. Running, quality and security

- **RUN-01.** With Node and uv installed, one documented command, `npm run dev`, starts the frontend and backend, waits for them to respond, and prints the browser address. Scripts operate on Mac, Linux and Windows from the repository root.
- **RUN-02.** After dependencies are installed, starting and using the app works entirely offline. Fonts, styles, icons, code, charts and sample content are served locally. Startup never relies on a live external provider.
- **RUN-03.** Every successful write survives browser refresh and restart. Starting a new server instance opens the same local database and preserves initialization status. A failed operation and a failed migration leave previously saved data intact.
- **RUN-04.** `npm run seed` intentionally resets the local database to sample records. Document the replacement of all current records, including deletion history. Identify the target database and request explicit confirmation before destructive reset. Use a single transaction so failure preserves the previous dataset. Ordinary startup never resets initialized data. Tests may reset only their isolated test databases.
- **RUN-05.** `npm test` runs frontend and backend tests and the browser end-to-end suite with their own test data and services and returns a failing exit status if any check fails. Test runs never use or modify the salesperson's database.

- **QUAL-01.** The reference viewport sizes are 1280 × 720 (laptop) and 1440 × 900 (desktop). At those widths, content and actions must remain usable with normal browser zoom. Long tables and the six-column board can scroll. The approved visual mockup and the brand govern the final presentation.
- **QUAL-02.** All essential controls support keyboard navigation and a visible focus ring. Dialogs keep focus while open and return it to their triggering control on close. Stage, status, deletion and overdue meaning must be readable from labels and not depend on color. Honor the system's reduced-motion preference.
- **QUAL-03.** Proposed performance budget at 500 active records plus around 100 retained rows, with all dependencies warmed up and the browser and two servers on the same machine. Dashboard API and full list reads complete within 250ms at the 95th percentile of 20 repeated reads. Search/filter keystroke visibly updates within 100ms, and a section renders usable rows within one second after navigation. Board drag feedback tracks the pointer without visible stalls, with no post-warmup main-thread task above 100ms in a representative drag. Record the machine and measurement method rather than asserting an untested result.
- **QUAL-04.** Browser acceptance uses installed Google Chrome. The walkthrough completes every section and operation, including failure states, without browser console errors. The test and manual run verify the supported desktop layouts and all persisted changes.
- **QUAL-05.** The final acceptance includes a first-time user checking they can discover the core workflow within minutes, and a realistic salesperson day using the application without a spreadsheet. The app should be ready to demonstrate to a small business. A passing test command is necessary alongside this practical and visual check.

- **SEC-01.** Bind both services to the local computer only. The data and API remain accessible on the intended local application address. Reject unauthorized host names and cross-origin API writes. This MVP relies on local access rather than user accounts.
- **SEC-02.** Accept structured JSON for API writes and validate incoming values and relationships. Render saved user text safely and restrict clickable website links to HTTP(S). Avoid showing raw database errors or stack traces to the salesperson.
- **SEC-03.** Keep the SQLite database and associated runtime files outside git and outside the frontend's served public files. Tests use an explicitly isolated path. Runtime requires no network calls to external hosts and no telemetry.

# Part 2 — Design

## Design assumptions and risks for implementation

- **Visual design.** The owner approved mockup 4, combining the compact navigation and Pipeline of option 3 with the Dashboard layout and overall look of option 1. The layouts and dimensions below describe that design. Small alert and information labels use darker shades of the corresponding brand colors to meet the contrast target.
- **Small local dataset.** The intended dataset is a few hundred records. A representative 500-record active dataset plus retained history is the proposed workload for performance checks. The latency budgets and desktop sizes below are verification targets, pending measurement on the machine used for development.
- **Dependency selection.** The library choices and reference versions in the design draw on the course MVP's manifest. Exact compatible versions, platform behavior and performance are to be checked during implementation and recorded in the lockfiles and test results. No install or runtime compatibility result has been established by this specification alone.
- **Local data ownership.** The application uses one SQLite file on the user's computer. The documented reset deliberately replaces the dataset, including deleted history. Database migrations must preserve user data. The user can protect that file with ordinary local file backups while the app is stopped.
- **Platform support.** The commands must work on Mac, Linux and Windows using the installed Chrome browser. Any OS or browser support that has yet to be exercised must be identified in the verification results. The MVP's manual visual acceptance uses the selected desktop mockup.
- **Implementation details.** The endpoint shapes, file paths, exact sample counts, field formatting and UI interaction details below are design decisions for implementing the existing agreed functionality.

## 11. Architecture and code boundaries

The browser is the only user interface. The FastAPI backend owns validation, persistent relationships, state transitions and authoritative sales calculations. SQLite is the local source of truth. The frontend keeps the current view of that data and may display an optimistic board move until the backend confirms it.

```text
Chrome at http://127.0.0.1:5173
        |
React routes, forms, tables, charts and Pipeline
        |
JSON fetch to /api at the same origin
        |
Vite development server 127.0.0.1:5173
        | proxy /api
FastAPI server 127.0.0.1:8765
        |
Shared service rules and transactional SQLAlchemy Core
        |
data/accountable.db (SQLite)
```

All business mutations pass through the API. In particular, both deal editing and board moves use the same domain service, so stage defaults, closure dates and automatic history cannot drift. A direct record edit and a Pipeline drop differ only in their requested position and interface feedback.

### Proposed module boundaries

```text
package.json                  npm workspace and root commands
package-lock.json
pyproject.toml, uv.lock
scripts/
  setup.mjs                   prerequisite and dependency setup
  dev.mjs                     local server startup and shutdown
  test.mjs                    all suites with failure propagation
  seed.mjs                    explicit reset command
frontend/
  src/
    app/                      application shell, routing, global states
    api/                      typed fetch client, DTOs, query keys
    components/               shared accessible controls and dialogs
    features/
      organizations/          table, detail and form
      contacts/               table, detail and form
      deals/                  table, detail and form
      activities/             timeline, activity form and task actions
      pipeline/               board, drop position and preview logic
      dashboard/              summaries, charts, tasks, activity feed
    lib/                      date, money, sort and status formatting
    styles/                   brand tokens and common layout
  tests/                      shared frontend test helpers
backend/
  accountable/
    main.py                   FastAPI app, lifecycle and proxy-facing API
    db.py                     connection, initialization, transactions
    tables.py                 SQLAlchemy Core schema
    schemas.py                validated JSON models
    routers/                  meta, organizations, contacts, deals,
                              activities, pipeline and dashboard
    services/                 reference checks, soft deletion,
                              activity and deal-stage/position rules
    reporting.py              shared metric and timeline queries
    sample_data.py            deterministic dataset generation
    cli.py                    controlled database reset
  alembic/                    versioned schema migrations
  tests/                      backend pytest suites
e2e/                          Playwright Test flows and isolated fixtures
data/                         created by the backend, git-ignored database
```

The implementation plan can group or rename modules as long as their responsibilities and the shared business rules are preserved.

### Technology decisions

The course's Day 3 built example provides reference package versions in its manifests. These are implementation baselines and must be resolved and locked to a compatible set during the Build stage. Version numbers in this table describe that reference, with compatibility of our eventual lockfiles to be verified.

| Responsibility | Proposed library and reference version/family |
| --- | --- |
| Frontend runtime and build | React 19.3, Vite 8.3, TypeScript (course reference 7.0) |
| Route handling | React Router 8.5 |
| Server state and invalidation | TanStack React Query 5.105 |
| Client-side tables | TanStack React Table 9.3 |
| Data visualization | Recharts 3.10, with customized chart presentation |
| Board dragging | `@dnd-kit/core` 6.3, including keyboard handling and explicit insertion feedback |
| Forms and dialog behavior | React Hook Form 7, Zod 4, Radix UI accessible primitives |
| Styling and icons | Tailwind CSS 4 with CSS brand tokens, Lucide React |
| Dates and messages | date-fns 4, Sonner 2 |
| Offline typography | Fontsource Instrument Sans variable, Instrument Serif and JetBrains Mono variable packages |
| Python web and data | Python 3.12, FastAPI, Pydantic, Uvicorn, SQLAlchemy Core and Alembic |
| Testing | Vitest, Testing Library, pytest and Playwright Test with installed Chrome |
| Root automation | Node 26 (24+ as allowed by TECH_STACK.md), npm workspaces, uv, and concurrently for the two servers if needed |

Keep dependency installation at build/setup time and commit the npm and uv lockfiles. The application serves bundled fonts and icons locally. Prefer the standard component primitives over hand-written accessibility or table mechanics. With the expected record count, use normal scrollable lists of cards and rows, and profile before introducing virtualization that could complicate placement.

## 12. Persistent data model

Use four domain tables and internal initialization metadata. Every domain table has the following fields.

| Column | SQLAlchemy / SQLite representation | Constraint and interpretation |
| --- | --- | --- |
| id | Integer primary key | Stable generated identifier, positive, not reused through ordinary CRUD |
| created_at | UTC timestamp as canonical ISO text | Required, set when created |
| updated_at | UTC timestamp as canonical ISO text | Required, updated on successful content/state edits |
| deleted_at | Nullable UTC timestamp as canonical ISO text | null by default, set only on first soft deletion |

Represent timestamps as UTC ISO 8601 text with consistent fractional precision and trailing Z so their SQL order is chronological. Parse them as timezone-aware values in Python. Use SQLAlchemy Date/ISO date storage for calendar-only values. Display them as local calendar dates directly, without interpreting a bare ISO date as a UTC timestamp.

### organizations

| Column | Type | Constraints |
| --- | --- | --- |
| name | Text | Required, trimmed, nonblank |
| website | Text, nullable | Valid HTTP(S) URL when supplied |
| industry | Text, nullable | Trim empty to null |
| notes | Text, nullable | Free text |

### contacts

| Column | Type | Constraints |
| --- | --- | --- |
| name | Text | Required, trimmed, nonblank |
| organization_id | Integer FK → organizations.id | Required, retained after soft deletion |
| email | Text, nullable | Work email, validated format when supplied |
| phone | Text, nullable | Phone string, preserves punctuation and prefix |
| job_title | Text, nullable | Optional |
| status | Text | `lead`, `qualified` or `customer`, default `lead` |
| is_relevant | Boolean | Required, default true, independent of status |

### deals

| Column | Type | Constraints |
| --- | --- | --- |
| name | Text | Required, trimmed, nonblank |
| organization_id | Integer FK → organizations.id | Required, retained after soft deletion |
| main_contact_id | Integer FK → contacts.id, nullable | Optional, retained after soft deletion |
| stage | Text | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value_cents | Integer | Required, nonnegative, within SQLite's signed 64-bit integer representation |
| probability | Integer | 0–100 inclusive, Won exactly 100 and Lost exactly 0 |
| expected_close_date | Date, nullable | Required when open, retained if present when closed |
| actual_close_date | Date, nullable | Required when closed, null when open |
| position | Integer | Required, nonnegative, stage-local sequence of active cards |

### activities

| Column | Type | Constraints |
| --- | --- | --- |
| type | Text | `note`, `call`, `email` or `stage_change` |
| contact_id | Integer FK → contacts.id, nullable | Stored at activity creation, including the deal's main contact if present |
| deal_id | Integer FK → deals.id, nullable | Stored when activity is about a deal |
| description | Text | Required, nonblank, generated by service for stage changes |
| from_stage | Text, nullable | Required for Stage change, previous deal stage enum. Null for user activities |
| to_stage | Text, nullable | Required for Stage change, destination deal stage enum, distinct from from_stage. Null for user activities |
| occurred_at | UTC timestamp as canonical ISO text | Required, defaults to now on user entry |
| follow_up_date | Date, nullable | Optional for user activities |
| follow_up_done | Boolean | Required, default false. Must be false when date is null. |

**Database constraints.** Enforce actual FK existence and required/null rules, enum membership, numeric bounds, booleans and conditional deal dates with SQLAlchemy column and check constraints. For activities, require at least one of contact_id and deal_id. A Stage change must have deal_id, no contact_id, no follow-up date, done=false and two distinct valid stage values (from_stage and to_stage). User activities require both stage fields to be null. System activity creation and mutability, active/relevant eligibility, date relative to Today, and same-organization consistency are enforced in the backend service because they depend on context and current relationships.

Use restrictive FK deletion behavior for all domain links. The normal delete path changes only deleted_at. The explicit reset in section 17 deletes all rows in reverse dependency order inside the reset transaction.

### Indexes

| Table | Index columns and purpose |
| --- | --- |
| organizations | (deleted_at), for active list and selections |
| contacts | (organization_id, deleted_at), (status, deleted_at), (is_relevant, deleted_at) |
| deals | (organization_id, deleted_at), (main_contact_id, deleted_at), (stage, deleted_at, position), (stage, deleted_at, actual_close_date) |
| activities | (contact_id, occurred_at), (deal_id, occurred_at), (deleted_at, occurred_at), (deleted_at, follow_up_done, follow_up_date) |

Position order uses (position, id). Reindex active cards only when required. An old deleted record keeps its saved position value. The active sequence is deterministic even when older data or a migrated fixture contains equal position numbers.

### Initialization and migrations

- Resolve the persistent file path from the repo root, defaulting to `data/accountable.db`, with an explicit `ACCOUNTABLE_DB` path override for separate test instances. Create the parent directory when required.
- Enable foreign-key enforcement for every SQLite connection in the SQLAlchemy connect hook, using Python 3.12's sqlite3 connection configuration for foreign keys. Verify with a test that an invalid FK insert fails. Use SQLAlchemy Core expressions and Alembic operations for database work.
- Use Alembic versioned migrations for schema changes. The first migration creates the four tables, indexes, and an internal application metadata table for initialization status. Run necessary migrations before serving requests. Fail startup if migration fails, retain prior user rows and verify migration behavior on an existing fixture.
- For a genuinely uninitialized database, insert the complete sample dataset and initialization marker together in one transaction. If that first seed fails, the next startup retries initialization cleanly. An already initialized database is never seeded on startup. A later migration adding metadata to preexisting user data must mark it initialized without replacing it.
- Soft deletion writes deleted_at only. No ordinary application action physically deletes domain rows. A database administrator can examine deleted_at and related rows with a local SQLite tool. SQLite database, journal, WAL and temporary database files are git-ignored and unavailable to the frontend development server.

## 13. Backend rules and transactions

### Common update path

Use service functions for contact/deal relationship validation, stage changes and position management, and activity attribution. Routers translate HTTP models and errors, and call these functions within a single transaction per mutation. Database validation reads and the relevant writes belong to the same transaction. Serialize competing writes within the local service and let SQLite coordinate exclusive access with the explicit reset process. On contention or a write failure, return a recoverable conflict/error and leave the previously committed state intact.

| Operation | Steps in the same commit |
| --- | --- |
| Add organization | Trim and validate, insert with metadata. |
| Add/edit contact | Validate fields and changed organization, validate conflicts with active main-contact deal assignments, write supplied values. Relevance change preserves relationship IDs and sales status. |
| Add deal | Validate active organization and eligible optional contact, apply initial stage probability and appropriate date rule, insert at end of stage. |
| Same-stage deal edit | Validate changed references and fields, apply requested eligible override/date correction, preserve stage and position. |
| Cross-stage deal edit or move | Execute the shared transition sequence below, with the supplied destination order or append if editing. |
| Same-stage card reorder | Validate active deal, expected source and index. Persist only the affected order and update metadata for moved rows as needed. |
| Add user activity | Validate active source, type, text and dates. Derive and store the second reference for a deal's current main contact if present. Insert one row. |
| Edit activity or task | Validate active user activity and supplied fields. Preserve original contact/deal IDs. Apply completion and clearing-date rules. |
| Delete any record | Resolve the existing record and set deleted_at once. Preserve all references, stored values and existing activity rows. |

### Deal transition sequence

1. Read the stored active deal and current stage. Validate any relationship changes first. Validate requested destination stage and target index (from zero through the count of other active destination cards, inclusive). For a closed-to-open transition, require an explicit expected close date.
2. When stages differ, assign the destination probability, ignoring any stale client-displayed probability. A request to manually set a conflicting probability on a newly entered stage is invalid.
3. Apply the close-date transition table in Part 1. Any explicit actual date correction is accepted only when the deal stays in its current closed stage. Read Today once for the operation.
4. Save the new stage, date fields and other validated changes. Compute the insertion index among active destination cards excluding the moved deal. Appending uses the destination list length. Renumber the source and destination active columns, if distinct, or just the current column if reordering.
5. On a stage change insert exactly one system Activity, recording the previous and destination stages as structured from_stage and to_stage values, the generated description and a UTC timestamp. Leave contact sales statuses and all existing activity attribution unchanged.
6. Commit. Return the resulting record and, for board moves, the current authoritative board snapshot. On failure roll back all changes including history and order.

Use zero-based integer positions. When moving a card between other cards, remove it from its old list before computing the destination index. A repeated same-stage move to its already persisted location does not introduce a timeline event. A move whose expected source stage is stale returns a conflict and the client reloads the board. The operation must work through the direct Deals form and the Pipeline endpoints.

### Shared reporting

Use the same filter and formula helpers for both Dashboard and Pipeline. Obtain the active deal set, stage values, actual win dates and server Today once for each response within a consistent read, summing integral cents and individually rounded weighted values. Python integer arithmetic avoids floating-point rounding in reports.

Compute the historical funnel from the complete set of active deals, using their current values and all of their retained Stage change Activities, including ones marked deleted. Assign New through Won ranks 0–4. Initialize each deal's furthest rank to the current stage's rank, with Lost initialized to New. For each stage change, take the maximum of the existing furthest rank and the ranks of both from_stage and to_stage wherever they belong to the five-stage funnel. This captures a deal's initial stage, skipped stages and earlier progress, including a previous Won. Accumulate a deal's current unweighted value and a count of one into each segment from New through that furthest rank, returning all five entries in order. A value edit changes all segments the deal has reached. A move beyond its previous furthest stage extends its contribution, while backwards moves, reopening, marking Lost and deleting a stage-change Activity preserve it. Soft-deleting the deal removes all of its contributions. A same-stage actual close-date correction changes monthly reporting when applicable and leaves historical funnel values unchanged.

The monthly series starts on the first day of the month eleven months before the current one and ends immediately before the first day of the following month. Populate twelve buckets before assigning active Won deals. Status labels use server Today. Queries for timelines match stored links, include marked-deleted activities, and order by (occurred_at descending, id descending). Recent and task queries filter on the activity's own deleted_at and completion/date as applicable, without filtering out deleted parent records.

## 14. JSON API contracts

All application routes have the prefix `/api`. Use Pydantic models for input and response validation. Resource IDs are positive integers. A list response is an object containing `items`, the complete active list. A detail response contains `record` and the applicable linked records or timeline sections. All responses carrying date-sensitive data include `today` as ISO local calendar date.

An example deal resource has these fields.

```json
{
  "id": 31,
  "name": "Warehouse renewal",
  "organization_id": 8,
  "organization": {"id": 8, "name": "Horizon Works", "deleted": false},
  "main_contact_id": null,
  "main_contact": null,
  "stage": "proposal",
  "value_cents": "1250100",
  "probability": 50,
  "expected_close_date": "2026-12-29",
  "actual_close_date": null,
  "position": 2,
  "created_at": "2026-12-10T09:00:00.000000Z",
  "updated_at": "2026-12-10T09:00:00.000000Z",
  "deleted_at": null
}
```

The dates and names in examples illustrate the contract. The database and backend use integer cents, and JSON money fields use base-10 digit strings to preserve integer precision without imposing an arbitrary business maximum. TypeScript parses these into integral cents for formatting and the Pipeline preview, using BigInt or equivalent exact arithmetic. Chart geometry may use approximate numbers for plotting at very large scales; all displayed amounts and tooltips use the exact returned money values.

Use related record summaries with id, name and deleted (boolean), and is_relevant for contact summaries. If a reference is set, retain its summary even when it is marked deleted. Represent absent optional values as JSON null. Detail responses for deleted records remain readable. Collections and new selection options are active-only.

### Read and write endpoints

| Method and path (under /api) | Request inputs | Success response |
| --- | --- | --- |
| GET /meta | None | Fixed stages in order, default probabilities, contact statuses, user activity types, today |
| GET /organizations | None | items with full organization fields, contacts_count and deals_count (active) |
| POST /organizations | name, optional website, industry, notes | 201, saved organization |
| GET /organizations/{id} | Positive integer id | record and linked contacts/deals |
| PATCH /organizations/{id} | Fields changed | 200, saved organization |
| DELETE /organizations/{id} | Confirmed action | 200, deletion state |
| GET /contacts | None | items with contact fields and organization summaries |
| POST /contacts | name, organization_id, optional work email, phone, job_title, status, is_relevant | 201, saved contact |
| GET /contacts/{id} | id | record, organization summary, current main-contact deals, timeline |
| PATCH /contacts/{id} | Fields changed | 200, saved contact |
| DELETE /contacts/{id} | Confirmed action | 200, deletion state |
| GET /deals | None | items with deal fields and linked summaries |
| POST /deals | name, organization_id, optional main_contact_id, stage, value_cents, expected_close_date when open | 201, saved deal with server-generated default probability and closure fields |
| GET /deals/{id} | id | record, organization/main-contact summaries, timeline |
| PATCH /deals/{id} | Fields changed including stage/date/probability under transition rules | 200, saved deal |
| DELETE /deals/{id} | Confirmed action | 200, deletion state |
| GET /{resource}/{id}/delete-impact | Organization, contact, deal or activity id | Record label and applicable counts/status for DEL-01 |
| POST /activities | type, description, occurred_at, optional follow_up_date, and exactly one source contact_id or deal_id | 201, saved activity with derived links |
| PATCH /activities/{id} | User activity type, description, occurred_at, follow_up_date, follow_up_done changed as applicable | 200, saved activity |
| DELETE /activities/{id} | Confirmed action for user or generated activity | 200, deletion state |
| GET /pipeline | None | open_totals and columns in fixed stage order, each with ordered active cards and totals |
| POST /deals/{id}/move | source_stage, stage, destination_index, expected_close_date when reopening | 200, saved deal, current pipeline snapshot, stage_change_activity_id or null |
| GET /dashboard | None | open_totals, twelve months of wins/revenue, five historical cumulative funnel entries from New through Won, follow_ups, recent_activity, today |

The list endpoints return the full active dataset. The frontend handles search, sort and relevance/status filtering. Active detail views supply their active related tables, and historical details expose retained linked records as labeled links. Both contact and deal detail timeline fields include deleted Activity records as defined in ACT-05.

The activity resource includes its common metadata, type, contact_id, contact summary, deal_id, deal summary, description, occurred_at, follow_up_date, follow_up_done, from_stage, to_stage and deleted_at. The two stage fields are server-managed and null on user activities. A deal activity request can only name its deal as the source, with the backend assigning the stored contact reference. Explicitly changing the links or editing system-only Activity fields via PATCH is rejected.

For PATCH, omitted keys preserve the saved values. Explicit null clears optional text, an optional main-contact link or follow-up date when permitted. When a stage changes the server supplies the probability and close date rules. Unknown or invalid fields return validation errors rather than silently modifying unrelated state.

### Pipeline example

```json
{
  "source_stage": "proposal",
  "stage": "negotiation",
  "destination_index": 1
}
```

Here, destination_index 1 means the second position in the active Negotiation column after excluding the card being moved. Reopening provides expected_close_date as an ISO date in the same body. A successful response contains the updated deal, full pipeline payload, and the optional new activity ID. The client does not send its optimistic totals.

### Dashboard and Pipeline response definitions

| Object | Fields |
| --- | --- |
| open_totals | count (integer), value_cents (decimal string), expected_revenue_cents (decimal string) |
| Pipeline column | stage (enum), count, value_cents, expected_revenue_cents (null for Won/Lost), ordered items of deal resources |
| Dashboard month | month (ISO YYYY-MM), won_count, won_revenue_cents |
| Funnel entry | stage (New, Qualified, Proposal, Negotiation or Won, using the corresponding stage enum), count (active deals historically reaching the stage), value_cents (sum of those deals' current unweighted values as a decimal string) |
| follow_ups | Array of activity resources filtered to outstanding tasks, each with due_status (overdue, due_today, upcoming) |
| recent_activity | Array of at most ten activity resources, each with source links |
| Deletion response | id, deleted_at, deleted=true |
| Delete impact response | id, record label, applicable linked counts and active task state |

The Dashboard funnel array always contains five entries in New, Qualified, Proposal, Negotiation, Won order, including zero-value and zero-count entries. Counts and values are cumulative according to the furthest stage each active deal has ever reached, applying DASH-03.

### Error contract

| HTTP status | Meaning |
| --- | --- |
| 200 / 201 | Successful lookup/update/delete or creation, respectively |
| 400 | Malformed request body |
| 404 | Unknown ID, including an invalid direct detail link |
| 409 | Existing record deleted when edited, conflicting relationship correction, stale move, or recoverable competing write |
| 422 | Invalid field or missing required value, invalid transition input or date/index/probability |
| 500 / 503 | Unexpected or temporary service failure, with safe user-facing message |

Return a consistent error envelope, for example:

```json
{
  "error": {
    "code": "invalid_input",
    "message": "Check the deal details.",
    "fields": {"expected_close_date": "Choose a new expected close date."}
  }
}
```

A 409 contact-organization conflict can include the affected active deal IDs and names to help resolve the existing links. Repeated soft deletion returns the stored deleted state. A deleted record can be read but cannot be edited or moved. Never return internal exception details or SQL.

## 15. Frontend data and interaction design

- TanStack Query fetches and caches data using stable section/detail query keys for active lists, metadata, Dashboard, Pipeline and historical details. Use a typed fetch client to decode money, dates, error envelopes and link summaries consistently. The current server date accompanies date-sensitive results.
- Refetch affected views after successful mutations. Given the small single-user dataset, broad CRM query invalidation after writes is acceptable, including organization counts, contact eligibility, details, timeline data, board and Dashboard. Refetch on window focus and when the local calendar day changes.
- Use React Router query parameters for the main lists' search, sort direction and contact filters. Related tables maintain independent search/sort context. Closing a form restores focus and preserves the list state. Only saved data populates nonoptimistic views.
- During a Pipeline move, use the same integer-weight formula as the backend to derive immediate board and column totals from the candidate card list. Keep the prior board snapshot for rollback and block additional move submissions until the first response. For closed-to-open, collect and validate the date before the optimistic update. On success replace the preview with the authoritative response and invalidate related queries. On error restore, display the failure state and refetch. Changes to closed dates and probabilities use the server response in the other views.
- Use accessible dialogs and pickers with native keyboard behavior. For the deal form, selecting a destination stage displays the required default probability as read-only for that transition. The manual override becomes editable for a saved open-stage deal. When selecting Won/Lost show today's date as the automatic date, read-only during entry into the stage. A subsequent same-stage closed edit exposes the actual close date field for correction. Reopening clears the expected-date control and requires explicit input.
- The backend checks validation and active relationships even if the UI had a previously populated selection. Keep the user's form values after invalid input or a transient error. A request targeting an already deleted record produces an informative message and a refresh of affected data.

## 16. Screen and visual design

The brand skill and the approved [option 4 mockup](mockups/04-combined.html) govern this section. The design combines the compact left navigation and Pipeline of option 3 with the Dashboard composition and overall look of option 1, plus the revised cumulative sales funnel and dollar formatting. The [Playwright screenshot](mockups/04-combined.png) is the visual reference for implementation and acceptance.

### Global layout

At both desktop and laptop reference sizes, use the compact navigation rail from option 3, approximately 104px wide, with the Accountable mark and wordmark at the top. Each of the five navigation items stacks its icon above its text label, preserving accessible names and tooltips. Use 24px outer content padding at desktop sizes and a 16px panel gap, aligning page titles and primary actions consistently. Allow horizontal scrolling within wide tables and the Pipeline to retain readable card widths. Page navigation remains accessible. Use normal window scrolling for detail pages and tables.

The rail and panels are white on the page background, with rounded panels and no decorative outlines. The active navigation item uses a rounded Sea Green background with Midnight text and icon. A content header shows the page name and relevant primary action. On the Dashboard and Pipeline show the local date below the page title. Keep the interface free from ornamental copy, redundant badges and unnecessary headings.

### Dashboard wireframe

```text
Compact rail | Dashboard                                      View pipeline
             | Dec 19, 2026
Accountable  | +---------------------+ +-------------------+ +--------------+
             | | Open pipeline       | | Expected revenue  | | Follow-ups   |
Dashboard    | | $233,300.00         | | $108,005.00       | | Overdue      |
             | +---------------------+ +-------------------+ | Mark done    |
Organizations| +-------------------------------------------+ | Due today    |
             | | Revenue won, last 12 months               | | Mark done    |
Contacts     | | Line chart, months on x / dollars on y    | | Upcoming     |
             | |                                           | | Mark done    |
Deals        | +-------------------------------------------+ +--------------+
             | +-------------------+ +---------------------+ +--------------+
Pipeline     | | Deals won         | | Sales funnel        | | Recent       |
             | | Monthly bars      | | \ New       / Value | | activity     |
             | |                   | |  \Qualified/  Value | | Type / link  |
             | |                   | |   \Proposal/  Value | | and time     |
             | |                   | |   Negotiation Value | |              |
             | |                   | |      Won      Value | |              |
             | +-------------------+ +---------------------+ +--------------+
```

Use option 1's roughly 2:1 main-to-auxiliary column split, leaving at least 300px for task and feed text at 1440px. Two equally sized summary cards align directly above the main area. The Open pipeline card uses a pale Sea Green fill (`#D8F7EC`), and the Expected revenue card uses white. Show each main figure prominently with its supporting open-deal count or weighting explanation. The prominent revenue line chart below spans both cards, using about 280px chart height at the reference desktop size. Place the monthly Deals won chart and tapered Sales funnel side by side beneath the revenue chart. The right column places outstanding follow-ups across the upper rows and recent activity alongside the lower charts. Both lists support panel-level scrolling. At reduced height, the page may scroll and task actions remain accessible.

In a follow-up row display the task text on its primary line, the record link and date beneath, and a visible Mark done control. Separate slot labels for Overdue, Due today or Upcoming remain readable when color is unavailable. Edit and Delete are small named actions on the row. For the feed show type, a brief description, linked record names and time. Long descriptions may wrap or use a readable excerpt with the complete item available on its timeline. When a parent is deleted, the existing link's Deleted label remains readable.

### Tables, forms and details

A white table panel contains the toolbar (Search, filters where applicable, Add) and table. Use about 44px minimum row height and a subtle background hover change. Right-align financial amounts, probabilities and counts. Text fields left-align. Make header sort indicators visible. Keep Edit and Delete accessible at the row end and give icon-only controls explicit names, such as Edit Acme Ltd. On narrow windows allow table horizontal scroll without hiding an action permanently.

Forms use a Radix dialog centered over the current workspace, 480–640px wide based on field count, with scrolling within the dialog for small heights. Use labeled controls with field errors directly below, primary Save changes and neutral Cancel. Show an independent explanation for any retained deleted/ineligible reference, fixed probability or required reopening date. Place linked organization and main-contact fields next to each other on a deal form. The primary action row remains visible. In a pending save disable the save button and show a busy state.

Organization detail leads with company name, stored fields and notes. Display its Contacts and Deals tables as separate full-width panels, each with labeled contextual Add actions. Contact and deal details use a narrower information panel alongside a wider timeline panel when space allows. Place related-deal tables under contact details and allow them to span the available width when necessary. Timeline rows use a type icon and text header, local time, description, parent links, and follow-up controls. Mark deleted entries with a clear neutral label and keep their stored content readable. Historical record details use the same structure with a Deleted label and read-only parent fields, preserving navigation.

### Pipeline wireframe

```text
Pipeline                                                                + Add deal
Dec 19, 2026

Open pipeline $233,300.00     Expected revenue $108,005.00       12 open deals

+------------+ +------------+ +------------+ +------------+ +------------+ +------------+
| New      3 | | Qualified 3| | Proposal  3| | Negotiat. 3| | Won     19 | | Lost     3 |
| Value      | | Value      | | Value      | | Value      | | Closed     | | Closed     |
| Expected   | | Expected   | | Expected   | | Expected   | | value      | | value      |
| + Add deal | | + Add deal | | + Add deal | | + Add deal | | + Add deal | | + Add deal |
+------------+ +------------+ +------------+ +------------+ +------------+ +------------+
| $18,500.00 | | $24,000.00 | | $32,500.00 | | $41,000.00 | | $18,600.00 | | $17,000.00 |
| Website    | | Inventory  | | Workshop   | | Second site| | Support    | | Delivery   |
| Horizon    | | Beacon     | | Alder      | | Parkside   | | Ellis      | | Harbour    |
| 10%, Jan   | | Overdue    | | 50%, Jan   | | 75%, Dec   | | 100%, Dec  | | 0%, Dec    |
+------------+ +------------+ +------------+ +------------+ +------------+ +------------+
```

The Pipeline uses option 3's compact navigation, prominently displayed open totals, colored stage banners and amount-first card composition. Show the open-deal count at the right of the summary panel and $ amounts with two decimal places. The primary Add deal action is at the top right of the page, with a separate Add deal control in each column.

Use a 192px initial minimum column width and an approximately 12px gap. Six columns retain readable widths even if horizontal scrolling is needed. A sticky white board summary holds the two open totals. Use muted Sea Mist column surfaces with a rounded full-width colored stage banner, stage name and a small white count badge. Each column places its value, open expected revenue if applicable, and Add deal action under the banner. The column header remains visible while its body scrolls independently for long stacks. Each empty column displays an insertion/drop space.

Cards are white with a 10px radius, with clear display priority for the amount and deal name, followed by organization and probability/date. Use a short visible Overdue label and pale Raspberry card background for late open deals. Text may wrap or truncate with an accessible full name. A drag area supports click-versus-drag disambiguation, with a small movement threshold (approximately 6px). The dragged card lifts, and the drop target shows a pale insertion slot. A keyboard drag has an equivalent announced stage and position and supports cancellation. Use the same placement rules for all six columns including an empty one.

### Brand tokens and contrast

The color roles below preserve the existing brand. Contrast ratios are calculated for solid foreground/background pairs using the sRGB relative-luminance formula. Use 4.5:1 as the minimum target for normal text and 3:1 for large text and meaningful visual boundaries. Keep labels readable regardless of stage color.

| Role | Token | Intended foreground / measured contrast |
| --- | --- | --- |
| App background | Page `#F0F4F5` | Midnight, 10.91:1 |
| Panels/cards | White `#FFFFFF` | Midnight, 12.08:1 |
| Main text | Midnight `#073B4C` | On both light backgrounds above |
| Secondary text | Muted ink `#4A6B76` | 5.74:1 on white, 5.19:1 on Page |
| Main action / first chart series | Sea Green `#06D6A0` | Midnight, 6.40:1 |
| Secondary accent | Marigold `#FFC145` | Midnight, 7.46:1 |
| Tertiary accent | Coral `#F78C6B` | Midnight, 5.13:1 |
| Information accent | Cerulean `#118AB2` | White, 3.96:1, use for larger marks/visual fills |
| Alert accent | Raspberry `#EF476F` | White, 3.62:1, use for larger marks/visual fills |
| Small information chip / focus ring | Dark Cerulean `#0B7195` | White, 5.51:1. Ring against Page, 4.98:1. |
| Small alert chip / delete action | Dark Raspberry `#BC3155` | White, 5.66:1 |
| Sea Green used as text | `#047A5B` | On Page, 4.81:1 |
| Marigold used as text | `#866522` | On Page, 4.86:1 |
| Late card tint | `#FDECF1` | Midnight, 10.61:1 |

Use the brand colors in the order Sea Green, Marigold, Coral, Cerulean for the four open stages. In the Pipeline, the closed stage banners use Sea Green for Won and dark Raspberry for Lost. The cumulative funnel ends with a Midnight Won segment with white text, matching the owner's requested reference style. Use dark Cerulean for the Negotiation banner and funnel segment, and the measured darker variants for chip-sized alert and information backgrounds. Keep stage labels readable.

| Meaning | Color role and text |
| --- | --- |
| New | Sea Green with Midnight, label New |
| Qualified | Marigold with Midnight, label Qualified |
| Proposal | Coral with Midnight, label Proposal |
| Negotiation | Cerulean visual accent, darker chip with white, label Negotiation |
| Won in Pipeline | Sea Green with Midnight, label Won |
| Won in the sales funnel | Midnight with white, label Won |
| Lost | Raspberry visual accent, darker chip with white, label Lost |
| Lead / Qualified / Customer | Coral / Marigold / Sea Green with Midnight, labeled statuses |
| Call / Email / Note | Sea Green / Marigold / Coral with explicit type names |
| Stage change | Cerulean information accent and label |
| Deleted / No longer relevant | Neutral light surface with Midnight or muted text and explicit label |
| Overdue / late / error | Raspberry visual accent or darker chip with white and explicit text |
| Done | Sea Green visual accent with Midnight and Done label |

### Typography, spacing and shapes

Serve Instrument Sans, Instrument Serif and JetBrains Mono from local Fontsource assets. Use Instrument Sans for headings, body and controls, JetBrains Mono for monetary figures, numeric metrics, date/identifier values and chart axes. Use Instrument Serif sparingly for a purposeful short accent where the chosen mockup justifies it.

| Text use | Typeface | Size / line height (px) | Weight |
| --- | --- | --- | --- |
| Page title | Instrument Sans | 28 / 36 | 600 |
| Panel heading | Instrument Sans | 18 / 26 | 600 |
| Body, table, controls | Instrument Sans | 14 / 20 | 400–500 |
| Labels and chips | Instrument Sans | 13 / 18 | 600 |
| Optional dashboard accent | Instrument Serif | 22 / 28 | 400 |
| Prominent headline metric | JetBrains Mono | 36 / 44 | 500 |
| Secondary and board totals | JetBrains Mono | 20 / 28 | 500 |
| Card financial value | JetBrains Mono | 18 / 24 | 500 |
| Table numbers/dates | JetBrains Mono | 13 / 20 | 400 |
| Chart axes | JetBrains Mono | 12 / 16 | 400 |

Use a 4px spacing increment, with 8px between tightly related elements, 12px and 16px for control/panel spacing, and 24px for larger screen groups. Use panel radius 16px, card radius 10px, controls/dialog buttons 8px and fully rounded chips. Use a visible 2px focus ring with appropriate offset and contrast. Panels and cards have no decorative outline and shadows appear only on dialogs or lifted drag cards. Avoid gradient fills and single-edge borders or lines across the top of the page.

### Charts

- **Revenue line.** Midnight line about 2px wide with a restrained Sea Green area fill. Show twelve chronological month labels, abbreviated to month and year at the year boundary. Reference axis shows dollar values, shortened with currency such as $25k for readable ticks. Use a zero baseline, subtle horizontal gridlines and a tooltip with the exact month and dollar revenue. Clearly mark the current month as in progress. For all zero values still display a readable zero series or empty chart state.
- **Monthly wins.** Use Midnight or the brand's primary Sea Green for the single series, with 4px rounded bar tops and an explicit numeric count axis. Use the same monthly sequence, integer ticks and tooltip with exact count. Show zero months and identify the current one.
- **Historical sales funnel.** Use five centered, stacked trapezoidal segments that narrow from New at the top through Qualified, Proposal, Negotiation and Won at the bottom, as in option 4. The subtitle reads “Value reaching each stage”. When the New cumulative value is positive, each segment's top width is its historical cumulative value divided by the New cumulative value, using a common centered scale. Adjacent segments meet at the next stage's width, separated by a small white gap. Finish Won with the short terminal taper shown in the mockup. Use Sea Green, Marigold and Coral with Midnight text, dark Cerulean with white text for Negotiation, and Midnight with white text for Won. Place the stage names inside sufficiently wide segments and the exact dollar values in a right-aligned column, using subtle dotted leader lines to connect them. If a segment is narrow or zero, place its stage label where it remains legible alongside the value. Show every stage and $0.00 values even when the entire funnel is empty, with an appropriate empty-state message and valid geometry. The funnel figures follow DASH-03 and the historical calculation rules.
- **Shared chart rules.** Chart units, labels and accessible descriptions identify the displayed measure. One chart uses one unit and scale. Add tooltips and focusable/accessible label equivalents for precise data. Eliminate decorative 3D effects and unnecessary grid emphasis. A chart must agree with the backend amounts and remain legible on a laptop.

### Presentation, copy and motion

Use local dates in a consistent readable format such as Dec 19, 2026 and date/time Dec 19, 2026, 3:20 PM. The server uses ISO dates and UTC timestamps in the API. USD is the MVP currency. Display monetary values with the `$` prefix, commas for grouping and two fractional digits, for example $12,500.00 or $0.00. Label monetary entry controls with `$`. Abbreviated axis ticks use the same symbol, for example $25k, and tooltips display exact dollar amounts. Probability shows an integer with %. Numeric strings align to table positions.

| Interaction | Example copy |
| --- | --- |
| Primary actions | Add organization, Add contact, Add deal, Log activity |
| Form actions | Save changes, Cancel |
| Success | Deal added. / Changes saved. / Contact marked deleted. |
| Required fields | Enter a name. / Choose an organization. |
| Main-contact eligibility | Choose a relevant contact at this organization, or leave this blank. |
| Former contact | No longer relevant |
| Missing company record | Add an organization first. |
| Invalid actual date | Choose a date on or before today. |
| Reopening prompt | Choose a new expected close date to reopen this deal. |
| Fixed stage probability | Moving to Negotiation sets probability to 75%. |
| Empty table | No deals yet. Add the first deal. |
| Search no results | No contacts match your search. Clear search. |
| Empty timeline | No activity yet. |
| Empty follow-ups | No outstanding follow-ups. |
| Empty chart | No wins in this period. |
| Connection failure | Can't reach Accountable. Check that it's still running. |
| Existing data refresh failure | Couldn't refresh the data. The information shown may be out of date. |
| Failed move | Couldn't move the deal. Its saved position has been restored. |
| Organization delete prompt | Mark Horizon Works deleted? Its 4 contacts and 3 deals will stay, with their organization link marked Deleted. |
| Activity delete prompt | Mark this call deleted? Its history stays on the linked timelines and its follow-up leaves the Dashboard. |

Use plain business English, sentence case and no exclamation marks. Match button labels to their effects. Keep accessible names and error messages available to assistive technology. Allow resolving errors and closing dialogs from the keyboard. Motion is limited to interface feedback such as a quick dialog transition, card insertion and chart drawing on first render. Honor reduced motion.

### Approved mockup

The owner selected **Option 4 — Combined design** after reviewing the three initial options and the revised composite. It is the approved visual reference for the MVP.

- Use the compact left menu from [option 3](mockups/03-sales-position.html), with stacked icons and labels.
- Use the Dashboard layout and overall look of [option 1](mockups/01-overview.html), including the two summary cards, large revenue line chart, lower monthly wins chart and funnel, and the right-hand follow-up and recent activity panels.
- Use the Pipeline design from option 3, including the colored stage banners, summary panel and amount-first deal cards.
- Use the tapered sales funnel with five segments ending in Won and exact values displayed alongside the funnel. After reviewing Ed Donner's [original intent](https://github.com/ed-donner/accountable/blob/d01eea82296f29d49d23eb436176197124641b52/docs/intent.md) and [design specification](https://github.com/ed-donner/accountable/blob/e64d6b48a94ac4bc8e261dae5bbecd5a9eec7ec8/docs/spec.md), the owner chose the historical calculation based on the furthest stage each deal ever reached. The agreed soft-deletion rules apply to the historical funnel.
- Display USD with the `$` symbol throughout the app.

The approved files are [04-combined.html](mockups/04-combined.html) and its [Playwright screenshot](mockups/04-combined.png). Use the HTML for the exact visual hierarchy, colors and responsive layout, and this specification for the product behavior, data rules and interactions. The mockup uses illustrative sample records to demonstrate the design.

## 17. Local operations and security

### First run and startup

| Command | Operation |
| --- | --- |
| `npm run dev` | Check prerequisites, set up dependencies if needed, start both servers and print the local URL when they are ready. |
| `npm test` | Check setup, run the TypeScript type check and three test layers, and propagate any failure. |
| `npm run seed` | Show the target database and affected record counts, confirm the destructive reset and restore the sample data. |

Use Node's built-in process and filesystem APIs for setup scripts so the first invocation can run before npm packages are installed. Startup should follow these steps.

1. Check Node's supported version (24 or later, per TECH_STACK.md) and that uv is available. Print an actionable message for a missing prerequisite and exit unsuccessfully.
2. Install npm dependencies from the lockfile when the installed workspace is missing or its lockfile fingerprint is out of date. Set up Python using uv sync with the frozen lockfile and Python 3.12. Record installation state only after the operation succeeds.
3. For an already synchronized workspace, start with the installed dependencies and use `uv run --no-sync`. No dependency download, font retrieval or connection to an external service is needed on that path. If a necessary first install cannot complete offline, explain that the one-time setup requires connectivity.
4. Start FastAPI on 127.0.0.1:8765 and Vite on 127.0.0.1:5173, with /api proxied from the latter. Wait until both are ready using local health/readiness probes. Fail and stop any partially started service if a port is occupied or the startup fails. Report the failing port or service.
5. Print the URL http://127.0.0.1:5173 and the instruction to keep the terminal open while using Accountable. Ctrl+C terminates both child processes. Use cross-platform process launching and argument handling for Mac, Linux and Windows.

The default persistent path is data/accountable.db relative to the repository root, even if a subprocess uses another working directory. Documentation in STATUS.md covers prerequisites, the run and reset commands, browser address, stopping the application and the database location. Explain copying the file while the application is stopped for an ordinary local backup. README.md remains the course guide.

### Seed and failure recovery

The reset command uses the same validated database path and setup. Display counts of all current organizations, contacts, deals and activities, including marked-deleted rows. Require a deliberate confirmation before replacing them. The testing fixture may invoke a noninteractive confirmed reset explicitly against its isolated temporary database. An unattended normal reset stops without modifying data.

Reset in a single transaction using SQLAlchemy Core, removing rows in activity, deal, contact, organization order, inserting the full sample data, and retaining the initialized marker and schema. If reset fails, roll back and report the failure. If performed while the application is running, subsequent reads or a refresh reflect either the complete previous data or the complete sample dataset. Do not mix normal deletion with this explicit reset operation.

### Local security

- Configure both hosts to accept connections on loopback only. Accept expected local host headers for 127.0.0.1 and localhost, with the appropriate service port. Vite uses the same-origin proxy for the browser's API requests. Limit cross-origin access and validate the Origin of browser mutation requests against the application origin when present.
- Accept only structured JSON for POST and PATCH operations. Reject other write content types and unexpected fields. DELETE operations use the declared resource paths. Input and FK checks protect every write, including direct API calls outside the user interface.
- Serve only frontend resources and required bundled package assets from Vite. Its file allow list must exclude the database directory, backend state, repository metadata and runtime files. Validate website URLs on write, restrict rendered navigation to HTTP and HTTPS, and render user descriptions/notes as plain escaped text.
- The active database and test databases remain out of git. Temporary test directories are distinct. Test setup must not resolve the application's default DB path accidentally. Local logging reports useful operation errors without printing entire customer-data records.
- There is no account service in the MVP. The trust boundary is the application and database on the local computer. Document this local deployment target and ensure the frontend makes no external runtime network requests.

## 18. Verification and acceptance evidence

All tests use the documented shared definitions and persisted backend state. Choose fixture values with independently known expected results. The files below describe the intended test responsibilities and evidence for the implementation plan.

### Backend tests (pytest)

Use a fresh temporary SQLite database for each independent test or reset a fixture within an isolated test session. Apply the same migrations as production, enable foreign keys, and inject a controlled Today/UTC clock. Exercise business rules through services and through FastAPI's request entry points to prove that UI-level constraints are enforced in the backend.

| Proposed test file | Scenarios to demonstrate |
| --- | --- |
| backend/tests/test_schema.py | New schema, constraints and FK enforcement; migration on existing fixture keeps data, date/timestamp round trips, failure preservation, initialization flags |
| backend/tests/test_records.py | Valid and invalid create/edit for all records; required active organization; optional main contact; same-organization and relevance rules; blank and retained link handling; contact employer change and correction conflicts |
| backend/tests/test_deletion.py | Every soft-deletion type, confirm-impact counts, original timestamp on repeated delete, IDs/fields/links unchanged, active-list/selector/metrics exclusion, retained-details navigation data and task behavior; reset is the separate destructive path |
| backend/tests/test_deal_rules.py | Every transition row; default probabilities, open-stage override persistence, fixed Won/Lost, closure date today, past/correct/current dates, reject future, reopen date presence, closed-to-closed and ordinary edits; structured immutable previous and destination stages on successful moves; failure does not create partial history |
| backend/tests/test_pipeline.py | Appending new cards, all insertion positions, empty destination, same-stage reorder, cross-column order and stage defaults, persisted snapshot, invalid index, stale source, rollback after an injected failure |
| backend/tests/test_activities.py | Contact-only, deal-only and one shared activity; original contact retained after main contact changes; draft from former/deleted current reference; stage-change entries linked only to deal; edits and deletions visible across timelines; date and done behavior |
| backend/tests/test_reporting.py | Known cents/probabilities including half-cent tie, stage and board sums, five historical cumulative funnel values and counts from a controlled fixture (including the approved mockup's example), all active deals across all close dates, skipped stages, backwards moves, creation directly in Won or Lost, losses following different stages, reopened or subsequently lost Won deals, soft-deleted stage changes retaining progress, soft-deleted deal exclusion, value edits and zero totals, monthly boundaries across year, future/overdue/today dates, wins shifting after date correction with unchanged historical funnel values, active task with deleted parent and feed deduplication |
| backend/tests/test_seed.py | Deterministic counts and links, dates on first and last days of a month, sample coverage and relative dates, preserved records after restart, failed seed rollback, explicit reset including history |
| backend/tests/test_api_security.py | Unknown/missing/deleted IDs, validation and error shape, read-only deleted and generated history, rejected ineligible writes, origin/host checks, safe URL scheme |

### Frontend tests (Vitest)

Use Testing Library and representative mocked JSON responses. Cover exact monetary string/cent conversions, weighting and dollar formatting (including $0.00, $12,500.00 and abbreviated chart ticks), calendar dates in different local time zones, overwritten and fixed probabilities, stage date fields, contact picker eligibility and retained labels, relevance/status/search composition, numeric sorting and blank/tie behavior, table and chart zero states, five ordered funnel segments with the exact returned cumulative values and valid zero-width geometry, loading and retry behavior, form validation preserving input, and rollback of a rejected Pipeline move or closed-to-open cancellation. Confirm that shared record queries are invalidated after confirmed writes across Dashboard, lists, board and timelines. Compare client-side optimistic weighted totals with the same known integer-rounding fixtures used on the backend.

Suggested files are `frontend/src/lib/money.test.ts`, `frontend/src/lib/dates.test.ts`, `frontend/src/components/record-table.test.tsx`, `frontend/src/features/contacts/contact-form.test.tsx`, `frontend/src/features/deals/deal-form.test.tsx`, `frontend/src/features/pipeline/board.test.tsx`, and `frontend/src/api/queries.test.ts`. Add feature tests for activity forms, dashboard formatting and error/empty states.

### Browser tests (Playwright Test, installed Chrome)

Start dedicated test frontend and backend processes on distinct ports (for example 5199 and 8799) with an explicit unique temporary database path. Configure existing-server reuse off. Run serially at first to avoid port or fixture interference. If later parallelized, give each worker its own ports and data. A preexisting production instance is never a permissible test target.

Every end-to-end test fails on browser console errors and unexpected external network requests. Drag through multiple pointer movements to exercise the actual insertion logic. Browser tests check the saved result after refreshing, and the persistence flow also stops and restarts the isolated services using the same database.

| File | Browser story |
| --- | --- |
| e2e/start.spec.ts | Fresh launch, Dashboard populated, five nav links, browser history and lookup/error pages, offline requests and no reseed on ordinary restart |
| e2e/records.spec.ts | Create, search, sort, filter, edit and navigate each record type, contextual adds, validation, optional contact, employer change with former relevance and relationship conflicts |
| e2e/deletion.spec.ts | Confirm/cancel each deletion, retained references/history and labels, active-list/metrics exclusion, active tasks on deleted objects, reassign in edit form |
| e2e/pipeline.spec.ts | Add at each stage, drag before/between/after cards and into empty stage, keyboard drag, reorders, open/closed transitions, override preservation, close correction, reopen date dialog, persisted order after refresh |
| e2e/activities.spec.ts | Log Note, Call and Email on deal and contact, show a shared activity once per timeline and feed, edit and delete, main contact switch preserving old attribution, stage event deal-only, follow-up completion/reset/deletion |
| e2e/dashboard.spec.ts | Controlled known amounts, dollar formatting, zero months and funnel entries, 12 month chart data, five historical funnel segments in stage order, retention of progress after backwards moves, Lost transitions, reopening and stage-change Activity deletion, date corrections, deal deletion updates, dates today/overdue, task/feed consistency |
| e2e/persistence.spec.ts | Restart after saved edits, stage moves and deletions; verify they remain. Run explicit confirmed reset on test DB and verify full sample dataset replaces it. |
| e2e/quality.spec.ts | Desktop sizes, keyboard actions, focus, reduced motion, meaningful error/empty screens, console and network checks |
| e2e/failures.spec.ts | Simulate unavailable service, failed forms, bad IDs, invalid reopening/date change, stale move or rejected move, cancelled confirm; verify state, position and input remain appropriate |
| e2e/security.spec.ts | Inspect the network and verify unexpected origins/hosts and inaccessible DB files are rejected using the mounted test services |
| e2e/performance.spec.ts | Representative 500 active and about 100 retained records, 20 timed warmed reads, search/navigation timing, and multi-position drag trace measured at the reference viewport; run with a quiet machine |

### Coverage matrix

This matrix connects the business acceptance criteria in intent.md and the design refinements to numbered requirements, automated test stories and manual verification.

| Intent criterion | Requirement IDs | Planned evidence |
| --- | --- | --- |
| 1 — Nontechnical startup, populated Dashboard | APP-01–APP-05, SEED-01–SEED-04, RUN-01–RUN-03 | start, seed and persistence tests; manual documented one-command launch |
| 2 — CRUD, tables, confirmation, retention, reset, persistence | TAB-01–TAB-09, FORM-01–FORM-08, DEL-01–DEL-08, RUN-03–RUN-04 | records, deletion, schema, persistence and seed tests; inspect retained SQLite rows, verify reset only on separate test DB |
| 3 — Contact status, related record details, valid links | ORG-01–ORG-03, CON-01–CON-04, REL-01–REL-06 | record/service and frontend form/table tests; manual former-contact and optional-main-contact workflow |
| 4 — Stage behavior, open totals and persistent card order | DEAL-01–DEAL-08, PIPE-01–PIPE-08 | deal-rules, pipeline, reporting, failures and frontend board/form tests |
| 5 — Activity timelines, historical attribution, tasks | ACT-01–ACT-07, TASK-01–TASK-05, DEL-06–DEL-07 | activities, deletion, reporting, frontend activity/task query tests; verify shared IDs and task history |
| 6 — Financial and task accuracy | DASH-01–DASH-07, DEAL-06, PIPE-02, TASK-01–TASK-05 | Dashboard and known-fixture reporting tests for historical cumulative funnel values through Won, monthly wins, individual Pipeline totals and shared weighting formula |
| 7 — Professional brand and visual quality | APP-06, QUAL-01–QUAL-02, DASH-01–DASH-07, PIPE-03, section 16 | Review chosen mockup, charts, forms, type/color and layout by eye at both desktop sizes; quality browser test |
| 8 — Complete browser workflow, no console errors | RUN-05, QUAL-04, all feature requirements | All browser tests, manual walkthrough, inspect every screen and console, run npm test |
| 9 — First-time user and realistic day | APP-07, QUAL-05, APP-01–APP-06, core CRM requirements | A person unfamiliar with the UI discovers the workflow, then the owner performs a realistic sales day and evaluates usability |
| Additional implementation quality | QUAL-03, SEC-01–SEC-03, RUN-02–RUN-05 | performance and security suites; demonstrate no external runtime requests and data isolation |

### Manual acceptance

Start from the documented command with the actual sample data. Use the app in Google Chrome at 1440 × 900 and 1280 × 720, with [approved mockup 4](mockups/04-combined.html) and its screenshot as the visual reference. Review every page, detail and form, including the compact navigation, Dashboard layout, colored Pipeline banners, cumulative funnel with Won, dollar formatting, keyboard focus, readable charts, alerts, empty and error states.

Perform a salesperson's day end to end. Review outstanding tasks, add an organization and inbound lead, log a call with follow-up, add a deal with an optional main contact, move it through stages and mark it Won. Correct an actual close date and observe monthly reporting. Reopen the deal using a new expected date and verify that the historical funnel retains the progress through Won while the current pipeline and monthly wins reflect the reopened deal. Complete a task, create a contact at a new employer and mark the former contact no longer relevant, and verify historical attribution. Check soft deletion and retained links. Revisit saved changes after refresh and restart. Use a disposable verification database for the destructive reset demonstration.

Have an unfamiliar salesperson discover the core actions within five minutes (proposed verification target) without instruction, and carry out the representative workflow. Inspect the console and check that all fields, totals, timelines and card order agree. The project owner determines whether the finished app is polished enough to demonstrate to a real small business. Record the observed results and any unverified platform or quality targets.

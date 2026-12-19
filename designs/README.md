# FamCare design previews

Run `npm run designs` in `/Users/selva/famcare`, then open http://localhost:4321/designs/

Fictional data only. Forms check what you type but send and save nothing, except the join form in `close-to-home`, which saves to the Convex **development** database. Use made-up details there. Nothing here connects to WhatsApp or to alerts.

- `shared/data.js`: the one set of sample readings, the chat wording and the questions and answers
- `shared/core.js`: graphs, chat, forms and page states used by all three
- Each design folder has its own layout, type, colours and interaction

## Assumptions to confirm
- Sample Mom has high BP **and** type 2 diabetes, so her BP target is under 130/80 (product document, section 8).
- The default health page shows readings and guideline targets only. "On target" and "Needs attention" are labelled illustrations, because no doctor has approved the rules.
- When a parent stops sharing, the child's page hides earlier readings too. The product document does not say this yet.
- Joining asks for a name and a WhatsApp number only.
- Photo reading is shown as planned, because it is not built.

Fonts: Instrument Sans, Newsreader, Figtree and Anek Latin, from Google Fonts under the SIL Open Font License.

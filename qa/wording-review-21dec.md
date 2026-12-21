# Wording review, 21 Dec 2026: now / suggested (nothing changed yet)

Sources: QA report 2026-12-21-1806 (rows A1–A3) and the health agent's round 1, checked against today's messages (rows 1–25).
Reply with the row numbers to apply, e.g. "apply A1, 1-6, 10". Health rules, thresholds and timings do not change.

## A. QA wording findings
| # | Where | Now | Suggested | Claude's view |
|---|---|---|---|---|
| A1 | doctorThisWeek | "High BP often gives no signs, so please go even if you feel fine." | "Hypertension often gives no signs, so please go even if you feel fine." | Apply: follows the hypertension / BP rule |
| A2 | Setup questions | "Has a doctor told you that you have hypertension (BP)?" | Keep as is | It is a question, not a statement. Ask the doctor if unsure |
| A3 | Results | "within your target" (messages and child's page) | Keep, and change the product document's "on target" to match | Gentler, and already tested |

## B. Health agent round 1 (wording only)
| # | Message | Now | Suggested | Why |
|---|---|---|---|---|
| 1 | confirm | I have ${reading}. Is this correct, and taken just now? | Thank you. ${reading}, taken just now. Is that right? | Sent after every reading; thanks first |
| 2 | confirm (dated) | I have ${reading}, taken on ${date}. Is this correct? | Thank you. ${reading}, taken on ${date}. Is that right? | Same |
| 3 | checkTomorrow | Saved: … Your target is … One reading can go up for many reasons. Please check again tomorrow… | Please check once more tomorrow. [rest tip] If you feel unwell, call your doctor. Saved: … One reading is only one reading… Thank you for checking. | Step first; ends on thanks |
| 4 | saved | Saved: ${reading}. Thank you. | Saved: ${reading}. Thank you for checking. | Thanks the effort |
| 5 | thanks | Thank you. Please send your next reading when you are ready. Type HELP if you need it. | You are welcome. Take care. | Answers the thanks |
| 6 | fine | Thank you for telling us. Please send your next reading when you are ready. | Thank you for telling us. Enjoy the rest of your day. | Warm, no request |
| 7 | whichTypeLow (urgent) | Is ${value} your sugar or your BP? If it is your sugar… take 3 teaspoons… | If ${value} is your sugar and you can swallow, take 3 teaspoons of sugar now. Do not wait for our reply. Is ${value} your sugar or your BP? | Urgent step first |
| 8 | savedOld (urgent) | Saved: … That was low/very high. Please tell your doctor today. Please check again now… | Please check again now and type the number. If you feel very unwell, call 108. Please also tell your doctor today… It is saved. | Action first |
| 9 | distress | I am sorry you are feeling this way. Please call Tele-MANAS… | Please call Tele-MANAS now on 14416… If you might hurt yourself, call 108 or 112 now. You do not have to face this alone. Please ask someone to sit with you. | Action first |
| 10 | doctorThisWeek | Please see your doctor this week. Your ${reading} is high. … | Please see your doctor this week. This reading is high: ${reading}. It is worth going even if you feel fine, because hypertension often gives no signs. Your doctor can tell you what to do next. … Your reading is saved. Thank you for checking. | Gives a reason (includes A1) |
| 11 | planVisit | Please plan a doctor visit. Your … was above target on… | Please plan a visit to your doctor. Your … was above target on… Because you kept checking, your doctor has something clear to look at. | Praise, not a telling-off |
| 12 | askDoctorToCheck | Saved: … Please ask your doctor to check your BP. One reading cannot tell us what this means. | Please ask your doctor to check your BP when you can. Saved: … One reading cannot tell us what this means, and your doctor can. Thank you for checking. | Step first |
| 13 | doctorTomorrow | …Please go even if you feel fine. | …Please go even if you feel fine, because hypertension often gives no signs. … Your reading is saved. Thank you for checking. | Adds the reason |
| 14 | agreeSave | …We are a computer service, not a doctor or an ambulance. You send your readings. We save them… | …FamCare is a simple helper that keeps your BP and sugar readings in one place. When you check, you send us the number, and we save it. We are not a doctor or an ambulance. It is your choice, and you can stop at any time by typing STOP. Do you agree…? | Warmer; choice is clear |
| 15 | questionsFirst | Thank you. First, a few short questions about your health… | Thank you, ${parent}. Now a few short questions, so we compare your readings with the right target for you. "Not sure" is always a fine answer. | Less like a test |
| 16 | tookSugar (urgent) | Thank you. Please stay sitting. We will ask you to check… in 15 minutes. | Thank you. That was the right thing to do. Please stay sitting. In 15 minutes we will ask you to check your sugar again. | Reassures |
| 17 | unlikely | I could not be sure about ${shown}… | We may have misread this: ${shown}. Please look at the meter and type it once more… | We take the blame |
| 18 | retype | Please type the correct reading… | No problem. Please type the number again… | Kinder |
| 19 | whenUnclear, visitUnclear | I could not read that date… | Sorry, we could not read that date… | "we", with an apology |
| 20 | notTheirs | Thank you for telling us. We have not saved it. | …We have not saved it. Yours is welcome whenever you check. | Friendlier |
| 21 | age question | How old are you? Please type your age, such as 64. | Last one. How old are you? The right BP target can depend on age. Please type the number, such as 64. | Says why |
| 22 | diabetes type question | Which type of diabetes do you have? | Which type of diabetes is it? Your prescription may say. | Helps answer |
| 23 | hypertension kind question | Did the doctor call it hypertension, or borderline? | What word did your doctor use: hypertension, or borderline? | Clearer |
| 24 | child: byMistake, undelivered | ${p} says … sent by mistake. Please still check on them. / Our last message may not have reached ${p}. Please call them. | Please check on ${p}. They say … sent by mistake. / Please call ${p}. Our last message may not have reached them. | Action first |
| 25 | erased | We have deleted… To begin again, type START. | Done. We have deleted… Thank you for trying FamCare. To begin again one day, type START. | Respectful goodbye |

Urgent rows (7, 8, 9, 16) also go to the doctor.

## Skipped (not wording)
- Removing "call your doctor, whatever the number says" from on-target replies: safety change, doctor question.
- New steps or advice (afterLow, medicine, noSigns, noted), changed sharing agreement (lawyer), rotating replies, new buttons, ~30 new replies (greeting, scared, lonely…), new child-page notes: new features.
- Warning-word list changes, including a possible false 108 alarm on "fit and fine": a detection rule. Worth fixing separately after a check.
- Round 1 was written against an older copy; it doesn't cover reminders, language, photos or the child's answers.

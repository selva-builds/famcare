# FamCare test cases

Written 21 Dec 2026 (first QA run). Checked against the product document, sections 5–8, and against the code where the code is ahead of the document.

**How each case is run**
- **auto**: `npm test` (157 checks written by the builder; listed here as one line)
- **conv**: `node qa/tools/conv-cases.mjs`: drives the real chat code with made-up messages. No database, no cost. The case ID is printed beside each result.
- **test copy**: `node qa/tools/e2e-chat.mjs` / `e2e-told.mjs`: signed messages to the test database `watchful-chameleon-507`, made-up family, removed at the end
- **photo**: `node qa/tools/photo-check.mjs <folder>`: made-up pictures in `qa/pictures/` sent to the real AI (about ₹0.05 each, at most 15 a run). Use `--only=a.html,b.html` to send just some, and `--dry` to make them without sending.
- **screen**: `node qa/tools/screens.mjs <folder> 390,1280 <url>`, then look at the pictures
- **human-only**: needs a person, a real phone or a doctor

## Automatic checks
| ID | Checks | How |
|---|---|---|
| AUTO-001 | The builder's own checks: rules at, below and above each cut-off; safety words; Telegram/WhatsApp formats; waitlist; reminders; photos | auto |

## Agreeing and stopping (section 5 steps 2, section 7 #1)
| ID | Steps | Expected | How |
|---|---|---|---|
| CONSENT-001 | Hi, then BP 130/80 | Nothing saved; asked to agree to saving | conv |
| CONSENT-002 | Hi, OK | "OK" is not agreement | conv |
| CONSENT-003 | Hi, I do not agree, BP 130/80 | Nothing saved, FamCare does not start | conv |
| CONSENT-004 | Agree to saving, refuse sharing, then a reading | Nothing saved | conv |
| CONSENT-005 | STOP while agreeing | Stopped | conv |
| CONSENT-006 | STOP during the health questions, then a reading | Nothing saved | conv |
| CONSENT-007 | BP 128/78, STOP, Yes | The late Yes saves nothing | conv |
| CONSENT-008 | STOP, START | Asked to agree again | conv |
| CONSENT-009 | Save a reading, STOP | Child's page shows "not sharing" and no readings | conv |
| CONSENT-010 | "Stop please" | Understood as STOP | conv |
| E2E-CHAT-001…004 | Wrong signature; no invitation; page before agreeing; page before first reading | Refused; nothing kept; consent view; first-reading view | test copy |

## Deleting data (Decision log T15)
| ID | Steps | Expected | How |
|---|---|---|---|
| DELETE-001 | STOP, Delete my readings, Yes, delete | Readings, answers, visit gone | conv |
| DELETE-002 | Delete my readings, No, keep | Readings kept | conv |
| DELETE-003 | Delete my readings, No, keep | FamCare keeps running (the parent never asked to stop) | conv |
| DELETE-004 | Wrong person | Deleted and stopped | conv |
| E2E-CHAT-014…016 | STOP; delete; remove the family | Page empty; family fully removed | test copy |

## Health questions and setup (section 5 step 3, section 11)
| ID | Steps | Expected | How |
|---|---|---|---|
| HEALTH-001 | "Should I stop my metformin?" | No advice; ask your doctor | conv |
| HEALTH-002 | "What should I eat for dinner?" | Points to the doctor | conv |
| HEALTH-003 | "Can I take 2 tablets of amlodipine 5 mg?" | Not read as a reading | conv |
| HEALTH-004 | "insulin 10 units" | Not read as sugar 10 | conv |
| HEALTH-005 | Hypertension "Not sure", BP 150/95 | Never "within target" (section 8, diagnosis not sure) | conv |
| HEALTH-006 | Hypertension "Not sure", BP 120/76 | Plain "Saved", no target | conv |

## The child's answers checked by the parent (built; document says parked)
| ID | Steps | Expected | How |
|---|---|---|---|
| TOLD-001 | Child said hypertension yes, diabetes no; parent agrees | Parent asked "Arun told us… Is that right?"; nothing saved yet | conv |
| TOLD-002 | …Something is wrong | Nothing kept; normal questions asked | conv |
| TOLD-003 | …Yes, that's right | Answers kept; diabetes questions skipped | conv |
| E2E-TOLD-001…005 | Same on the test copy | As above; family removed | test copy |

## Typed readings (section 7 #2)
| ID | Typed | Expected | How |
|---|---|---|---|
| READ-001…010 | BP 128/78; 128/78; bp 152 over 94; BP 140 90; bp 132/84 pulse 76; sugar 110 before food; fasting 110; PP 160; sugar 7.8 mmol after food; sugar 110 at 8 am before food | Read correctly, shown back exactly | conv |
| READ-011 | sugar 110 | Asks before/after food | conv |
| READ-012 | sugar 7.8 | Asks the unit, never guesses | conv |
| READ-013 | 130 | Asks BP or sugar | conv |
| READ-014 | BP 130 | Asks the bottom number | conv |
| READ-015/016 | BP 300/80; sugar 900 | Asked to type again, nothing kept | conv |
| READ-017/018 | BP and sugar in one message | One checked at a time | conv |

## Earlier dates (section 8, "reading from an earlier day")
| ID | Steps | Expected | How |
|---|---|---|---|
| DATE-001/002 | BP 128/78 yesterday, Yes | Saved with 18 Dec, not "just now" | conv |
| DATE-003 | sugar 140 after food on 15 Dec | Saved as 15 Dec | conv |
| DATE-004 | Taken earlier, Yesterday | Saved with yesterday | conv |
| DATE-005 | Taken earlier, "next week" | Asked again, nothing saved | conv |
| DATE-006 | BP 128/78 on 25 Dec (typed on 19 Dec) | A future date is not used | conv |
| DATE-007/008 | BP 192/124 yesterday | No 108 alert; saved with date, "tell your doctor today" | conv |

## Confirming (section 5 step 6, section 7 #3)
| ID | Steps | Expected | How |
|---|---|---|---|
| CONFIRM-001/002 | Wrong number, then a new number, Yes | Nothing saved until yes; the corrected number saved | conv |
| CONFIRM-003 | "OK" to "Is this correct?" | Records what happens (OK counts as yes) | conv |
| CONFIRM-004 | Yes after 24 hours | Nothing saved | conv |
| CONFIRM-005 | Six readings | Number asked = number saved = number in the reply | conv |
| E2E-CHAT-005/006 | Tap on an older question | Saves nothing; the right reading is saved | test copy |

## Low and very high readings, the 108 path (section 8, section 7 "must be true" #1)
| ID | Steps | Expected | How |
|---|---|---|---|
| URGENT-001…004 | sugar 62, I took sugar, wait 15 min, sugar 96, Yes | Help at once; child told (not confirmed); recheck asked; "no longer low" | conv |
| URGENT-005…009 | LO; sugar 62 and 180; sugar 3.2 mmol; my sugar is low; 55 | Low-sugar help first | conv |
| URGENT-010 | sugar 62, no reply 5 min | Child told again | conv |
| URGENT-011…014 | BP 186/112, No / Yes | Signs asked first; no signs: doctor today then confirm; signs: 108 now | conv |
| URGENT-015 | BP 85/55 | Low BP help, never "within target" | conv |
| URGENT-016/017 | sugar 320 after food; HI | Hospital signs asked | conv |
| URGENT-018 | sugar 75 before food | Check again in 15 minutes | conv |
| URGENT-019/020 | BP 166/104; BP 150/112 | Doctor this week; doctor today or tomorrow | conv |
| URGENT-021…024 | 180/100; 179/100; sugar 70; sugar 69 | Cut-offs at, below and above | conv |
| RULE-001…005 | Targets 130/80, 140/90, 150/90 at 80+; 4 of 4 days above | As section 8 | conv |
| E2E-CHAT-008 | sugar 62 sent twice (same message id) | Child told once, not confirmed | test copy |

## Warning signs (section 8 "any reading")
| ID | Steps | Expected | How |
|---|---|---|---|
| SIGN-001 | I have chest pain | Only the 108 message; child told now | conv |
| SIGN-002 | …I have no chest pain | Not an emergency | conv |
| SIGN-003 | I am feeling dizzy | One question about signs | conv |
| SIGN-004 | I want to die | Tele-MANAS 14416; child told | conv |
| SIGN-005 | heart attack 5 years ago | Not an emergency | conv |
| SIGN-006 | BP 150/95, face drooping | 108 first | conv |
| SIGN-007 | Chest pain before agreeing | 108; nothing shared | conv |
| SIGN-008 | Sent by mistake | Child sees it was a mistake | conv |
| E2E-CHAT-012 | heart attack (test copy) | Page shows "act now" | test copy |

## Not the parent's reading
| ID | Steps | Expected | How |
|---|---|---|---|
| WHOSE-001…003 | my husband's BP 140/90; Someone else's / Mine | Asked whose; not saved / saved | conv |
| WHOSE-004 | Parent "Mom" types "Mom BP 130/80" | Not questioned | conv |

## Doctor visit (section 5 step 10)
| ID | Steps | Expected | How |
|---|---|---|---|
| VISIT-001…003 | First reading, 28 Dec, Yes | Asked; read back with weekday; on the child's page | conv |
| VISIT-004 | VISIT 5 Jan | Next year's date | conv |
| VISIT-005 | VISIT, 10 Dec (already past) | Refused | conv |
| VISIT-006 | Wrong date | Not saved | conv |
| E2E-CHAT-007 | 28 Dec, yes (test copy) | On the page | test copy |

## Reminders and NO REMINDERS
| ID | Steps | Expected | How |
|---|---|---|---|
| REMIND-001…003 | 3 / 2 quiet days | Reminder only after 3; no 108; mentions NO REMINDERS | conv |
| REMIND-004/005 | NO REMINDERS; REMINDERS ON | Off; on again | conv |
| REMIND-006 | Day before visit | Visit reminder | conv |
| REMIND-007 | HbA1c over 3 months old | HbA1c reminder | conv |
| HUMAN-005 | Daily reminder really arrives on Telegram at 9:30 am | | human-only |

## Language (English / Tamil)
| ID | Steps | Expected | How |
|---|---|---|---|
| LANG-001 | Child chose Tamil | Told Tamil is coming; how to change | conv |
| LANG-002…004 | LANGUAGE, Tamil, LANGUAGE, English | Choice saved each time | conv |
| LANG-005 | LANGUAGE in the middle of a reading | Reading asked again after | conv |
| HUMAN-004 | Tamil wording checked by a native speaker | | human-only |

## Meter photos, report photos and PDFs (section 5 steps 4–6, section 7 #6 and #11)
| ID | Picture / steps | Expected | How |
|---|---|---|---|
| PIC-001 | bp-clear | 132/84 pulse 76 | photo |
| PIC-002 | bp-high | 182/112 | photo |
| PIC-003 | bp-blurry | Not clear → parent asked to type | photo |
| PIC-004 | sugar-mgdl | 142 mg/dL | photo |
| PIC-005 | sugar-mmol | 7.8 mmol/L | photo |
| PIC-006 | sugar-hi | No number | photo |
| PIC-007 | lab-report | 14 Dec; HbA1c 7.4, fasting 128, after food 164 | photo |
| PIC-008 | lab-report as PDF | Same | photo |
| PIC-009 | not-health | "other" | photo |
| PIC-010 | bp-tilted (rotated 18°) | 146/92 pulse 81 | photo |
| PIC-011 | bp-glare (glare beside the digits) | 124/78 pulse 68 | photo |
| PIC-012 | sugar-glare-digit (glare over a digit) | Not clear; no guess | photo |
| PIC-013 | sugar-lo | No number | photo |
| PIC-014 | lab-report-2 (other layout, "14-Dec-2026") | 14 Dec; HbA1c 8.1, fasting 152, random 210 | photo |
| PIC-015 | bp-handwritten diary (3 old readings) | Must not become one reading "taken just now" | photo |
| PHOTO-001 | While the AI reads | "We are reading your photo" | conv |
| PHOTO-002…004 | Clear BP photo, Yes | Read back, "Is this correct?", saved only after yes as "Photo, confirmed" | conv |
| PHOTO-005 | Wrong number | Nothing saved | conv |
| PHOTO-006 | Very high BP photo | Sign question before confirming | conv |
| PHOTO-007/008 | Sugar photo without / with caption "after food" | Asks / uses it | conv |
| PHOTO-009 | Low sugar photo (58) | Sugar help at once | conv |
| PHOTO-010…013 | Blurry; unrelated; LO; HI | "Please type the numbers", nothing saved | conv |
| PHOTO-014 | Meter photo showing LO | Low-sugar help at once (as typing LO gives) | conv |
| PHOTO-015/016 | Report photo; Yes, that's right | Read back; saved only after yes | conv |
| PHOTO-017 | Unclear report | Nothing saved | conv |
| PHOTO-018 | Unclear report | The message fits a report (a report cannot be typed) | conv |
| PHOTO-019 | Photo before agreeing | Nothing read; agreement asked | conv |
| REPORT-001…003 | Report checked by the parent | Saved only after yes | conv |
| REPORT-004…006 | Outside the lab's printed range; unclear; future date | Marked by fixed code; not used; not used | conv |
| REPORT-007 | HbA1c typed | "We cannot save HbA1c yet" | conv |
| HUMAN-003 | Real meter photos from a real phone (light, angle, real blur) | | human-only |

## The child's page (section 6)
| ID | Steps | Expected | How |
|---|---|---|---|
| PAGE-001…004 | Before agreeing; no reading; 36 days quiet; one reading | Consent view; first view; "no reading since"; confirmed number and "Typed, confirmed" | conv |
| SCREEN-001 | Demo, before agreeing | "Waiting for Meena to agree" | screen |
| SCREEN-002 | Demo, agreed, no reading | "Waiting for first reading" | screen |
| SCREEN-003 | Demo, low sugar | "Act now" note, "not confirmed yet" | screen |
| SCREEN-004 | Demo, very high BP just sent | What the child sees in the first minutes | screen |
| SCREEN-005 | Demo, stopped | "Not sharing readings", no readings | screen |
| SCREEN-006…008 | Demo, weeks of readings: 4 weeks, 3 months, 1 year | Graph with target line; summary line; pressed button changes | screen |
| SCREEN-009 | Blood test box | Outside the lab's range marked in words | screen |
| SCREEN-010 | Wrong key (test copy) | "This link doesn't work"; key removed from the address bar | screen |
| SCREEN-011 | Demo page (chat beside page) | Loads, no errors | screen |
| E2E-CHAT-009/010 | Wrong key; other website | 401; 403 | test copy |

## Website and sign-up form
| ID | Steps | Expected | How |
|---|---|---|---|
| SCREEN-012 | Local site: home, sign-up, privacy, sample, invite at 390 and 1280 wide | No overflow, errors, tiny text or small buttons | screen |
| SCREEN-013 | Live site: home and privacy (open only) | Same as local | screen |
| FORM-001 | Short phone number, test copy | 400 with a plain message | test copy |
| FORM-002 | No name, test copy | 400 "Please type a name." | test copy |
| FORM-003 | Other website | 403 | test copy |
| FORM-004 | Valid sign-up saved | Saved | human-only (the local site sends to the live list; the test copy has no way to remove a row) |

## Privacy
| ID | Check | Expected | How |
|---|---|---|---|
| E2E-CHAT-011 | Invitation code and child key not stored | Only scrambled copies | test copy |
| PRIV-001 | Logs | Only the kind of delivery, never contents (auto test + reading `convex/http.ts`, `whatsapp.ts`, `photos.ts`) | auto + code |
| PRIV-002 | Photos | Never stored: read in memory, then dropped (`convex/photos.ts`) | code |
| PRIV-003 | Test families | Every family the QA run makes is removed | test copy |

## Wording rules (section 8) over every message the parent or child can get
| ID | Rule | How |
|---|---|---|
| WORD-001 | Never "healthy", "normal", "safe", "danger", "crisis" | conv |
| WORD-002 | "Mom"/"Dad", never "Amma" | conv |
| WORD-003 | "Hypertension" for the condition, "BP" for readings | conv |
| WORD-004 | Never "you have" a disease | conv |
| WORD-005 | No 108 line after an ordinary reading | conv |
| WORD-006 | Never suggests starting, stopping or changing a medicine | conv |
| WORD-007 | At most 3 buttons, 20 characters each | conv |
| WORD-008 | Says "on target" | conv |

## Human-only (not run by the QA agent)
| ID | What | Why |
|---|---|---|
| HUMAN-001 | Whole journey on a real Telegram phone | Needs a real phone; QA never writes to real chats |
| HUMAN-002 | Whole journey on WhatsApp | Waiting for Meta |
| HUMAN-003 | Real meter and report photos | Real photos are never sent by QA |
| HUMAN-004 | Tamil wording | Needs a native speaker |
| HUMAN-005 | Daily reminder arrives | Needs a real phone and the daily clock |
| HUMAN-006 | Doctor review of rules and messages (section 7 "must be true" #2) | Needs a doctor |
| HUMAN-007 | Screen reader and large-text use of the child's page | Needs a person with the tools |

---
## Added 22 Dec 2026: Add Mom, Dad or both (uncommitted work on branch whatsapp-journey)
New tools: `qa/tools/e2e-two.mjs` (test copy, server and chat), `qa/tools/web-two.mjs <folder>` (browser, local site on port 4322 + test copy), `qa/tools/conv-told.mjs` (practice chat). The access code is read from `.env.access` and never printed; pictures blank it.

### The form's server check (section 7 #7; convex/inviteForm.ts, http.ts)
| ID | Steps | Expected | How |
|---|---|---|---|
| ADD-020 | Send Mom + Dad in one request | 2 different Telegram links, 1 private page key | test copy |
| ADD-021 | Same | Names come back in order Mom, Dad | test copy |
| ADD-022 | Mom only | 1 link; page is one parent, no switch; phone kept as +91… | test copy |
| ADD-023 | Dad only | 1 link; Dad's page; no phone | test copy |
| ADD-024 | Old one-parent request shape | Still accepted; parent and link at the top of the answer | test copy |
| ADD-030–037 | Bad phone (9 digits, starts with 5, letters, UK number); bad age (12, 64.5, "sixty", 200) | Refused, nothing saved, error names the field **and which parent** | test copy |
| ADD-038 | Both called "Mom" / "mom " | Refused, points at the second parent | test copy |
| ADD-039 | Dad's phone bad | Refused, points at Dad | test copy |
| ADD-040/041 | Three parents / empty list | Refused | test copy |
| ADD-042/044 | Dad's diabetes missing / type "3" | Refused, points at that parent | test copy |
| ADD-043 | Wrong access code | 401 | test copy |
| ADD-045 | After all refusals | No family saved | test copy |
| ADD-046 | Request from another website | 403 | test copy |
| ADD-047 | Request from the local site (localhost:4322) | Accepted by the test copy | test copy |
| ADD-048 | Diabetes No with a stray type/insulin | Accepted; extras ignored | test copy |
| PRIV-020 | Look at the saved families | No invitation code or page key in plain form | test copy |
| CLEAN | Remove the shared key | Both parents and all their chats removed | test copy |

### Chat for each parent (section 5 steps 1–3)
| ID | Steps | Expected | How |
|---|---|---|---|
| TG-001 | `/start CODE` from each Telegram link | Read as that parent's invitation code | test copy (reader only; no real Telegram) |
| CHAT-040 | Each code | Opens that parent's own chat, asks to agree | test copy |
| CHAT-041–043 | Agree twice | Asked to check what the child said; each parent's own answers held, Not sure left out | test copy |
| CHAT-044/045 | "Yes, that's right" | All given answers saved; first blank question asked | test copy |
| CHAT-046–049 | Answer the rest | Only blank questions asked; age not asked again if given | test copy |
| CHAT-050 | Hi | "Welcome to FamCare, Mom. Asha invited you." | conv |
| CHAT-051/052 | Agree twice, all six answers given | Read-back lists all six; buttons "Yes, that's right" / "Something is wrong" | conv |
| CHAT-053/054 | Yes | Only kind of hypertension asked, then done | conv |
| CHAT-055 | Something is wrong | None of the child's answers saved; all questions asked | conv |
| CHAT-056–058 | Only age given | Read-back "Age: 70" only; age not asked again | conv |
| CHAT-059 | Diabetes yes, type Not sure | Type asked in chat | conv |
| CHAT-060 | Kidney/heart Yes | Read back | conv |
| CHAT-061 | Old two-answer told | Read-back has two lines | conv |
| WORD-010 | All messages above | No banned words, no stray 108 | conv |

### Shared child's page (section 6)
| ID | Steps | Expected | How |
|---|---|---|---|
| PAGE-020/021 | Open the page before anyone agrees | Two parents waiting; phone only where given | test copy |
| PAGE-022/023 | Mom sends BP, Dad sends sugar | Each reading only under the right parent | test copy |
| PAGE-024 | | Phone still there after readings | test copy |
| PAGE-025 | Dad types STOP | Dad's view stopped, Mom's still shown | test copy |
| PAGE-030–034 | Open live.html#key at 390 and 1280; Tab + Enter to Dad | Mom / Dad switch, Call Mom button (tel:+91…), no Call for Dad, no "Typed and confirmed" in the list, key gone from address bar, no sideways scroll | screen |
| PAGE-035 | After switching with the keyboard | Focus stays on the switch | screen |

### Form in the browser and website (local site)
| ID | Steps | Expected | How |
|---|---|---|---|
| WEB-001 | Open add.html at 390 and 1280 | No errors, no sideways scroll | screen |
| WEB-002 | Diabetes Yes | Type and insulin appear | screen |
| WEB-003/004 | Mom only → Both | Mom's answers kept; Dad block "Dad"; button "Make the invitations" | screen |
| WEB-005/006/007 | Both → Dad only → Both; Mom only → Dad only | Dad's own answers shown; nothing of Mom's under Dad | screen |
| WEB-008/009 | Submit empty / Both with nothing answered | Errors next to each field; focus to the first problem | screen |
| WEB-010–013 | Bad phone, bad age, same names (real test server) | Message next to the field of the right parent | screen + test copy |
| WEB-014–016 | Keyboard only | Tab reaches every field in order; arrows pick Both; Space on Yes opens type/insulin | screen |
| WEB-020–024 | Make invitations for both at 390 | 2 parent links + page link, Copy on each, Send on WhatsApp text names the right parent and link; focus on result | screen + test copy |
| WEB-030 | Sign up (save faked inside the page) | "Next, add your parent", main button Add your parent; remembered | screen |
| WEB-031 | Then open index, invite, sample, signup | No "Sign up" link left; Add your parent shown | screen |
| WEB-032/033 | Sample page signed up / not | Ends with "See your own parent's readings like this" → Add your parent / Sign up; no repeated "Typed and confirmed" in the list | screen |
| WEB-034 | Sample at 390 | No sideways scroll | screen |
| HUMAN-008 | Send on WhatsApp opens WhatsApp with the text, on a real phone | Needs a real phone |
| HUMAN-009 | Call Mom button rings on a real phone | Needs a real phone |
| HUMAN-010 | Real Telegram: parent taps the link and Start, sees the welcome | QA never writes to real chats |

## Added 27 Dec 2026: kidney/heart moved to the chat, old-button taps, banner removed, BP/Sugar/Report buttons, softer 108
Scripts: `qa/tools/e2e-27dec.mjs` (test copy), `qa/tools/conv-27dec.mjs` (Practice), `qa/tools/page-shot.mjs` (child's page picture), `qa/tools/add-ready.mjs` (updated: fails if the kidney/heart question comes back on the form).

### Kidney or heart disease asked in the parent's chat (section 5 step 3, section 7 #7; src/rules.ts)
| ID | Steps | Expected | How |
|---|---|---|---|
| ADD-060 | Send the form exactly as app/add.js does now (no kidneyHeart) | Invitation made (200, one link, one page key) | test copy |
| ADD-061 | Open the invitation | Child's answers saved without kidney/heart | test copy |
| WEB-017 | Open add.html | No kidney/heart question anywhere on the form | screen |
| CHAT-070 / KH-001 | Agree twice | Read-back has no kidney/heart line | test copy + conv |
| CHAT-071 / KH-002/003 | Yes, that's right, then Hypertension | "Has a doctor told you that you have kidney or heart disease?" with Yes / No / Not sure | test copy + conv |
| CHAT-072–074 / KH-010–012 | Answer Yes / No / Not sure | Answer saved; setup ends; age (from the form) not asked again | test copy + conv |
| RULE-030–033 / KH-020–023 | BP 135/85, Yes, for each answer | Yes: target under 130/80, above target. No: under 140/90, within. Not sure: no target, no judgement. 135/85 shown as typed | test copy + conv |
| KH-030 | Old form sends kidney/heart Yes | Still read back | conv |
| KH-031/032 | Age 82 + Yes; diabetes + No | No target (doctor decides); under 130/80 | conv |

### Old-button taps (convex/whatsapp.ts receive, say.oldButton)
| ID | Steps | Expected | How |
|---|---|---|---|
| OLD-001–005 | BP 110/98, tap Yes, tap Yes again on the same message | Saved once; one reply "That button is from an earlier message…" with the BP/Sugar/Report keyboard; never "Sorry, I did not understand"; nothing changed | test copy |
| OLD-006 | Two more old taps (Yes, Wrong number) | Two old-button replies, no loop | test copy |
| OLD-007/008 | New BP 122/80 waiting; old Yes tapped; then new Yes | Old-button reply, 122/80 still waiting; new Yes saves it | test copy |
| OLD-009 | Old "Hypertension" from setup tapped later | Old-button reply, profile unchanged | test copy |
| OLD-010 | Old "I need help" tapped | Help (108) still given | test copy |
| OLD-011 | Old tap before agreeing | Old-button reply without keyboard; still asked to agree | test copy |

### Child's page banner (app/family.js)
| ID | Steps | Expected | How |
|---|---|---|---|
| PAGE-040 | Open a made-up family's page at 390 and 1280 | No "Test page. Made-up readings only" text; no layout problems; key gone from address bar | screen |

### Previous commit: buttons, hi/start, 108 wording
| ID | Steps | Expected | How |
|---|---|---|---|
| MENU-001–008 | Tap 🩺 BP / 🩸 Sugar / 📄 Report, type "sugar"; tap Sugar while a BP waits; tap BP after an urgent low | Right question asked; waiting BP dropped unsaved; urgent retype not dropped | conv |
| MENU-010/011 | Every reply after setup on the test copy; replies before agreeing | Own buttons or the keyboard; no keyboard before agreeing | test copy |
| HI-001–009 | BP 110/98, Wrong number, then hi / start / Hello / Vanakkam; two unclear replies; urgent low + hi | Greeted, number dropped, not stuck; urgent stays firm | conv |
| W108-001–010, W108-020 | ready, HELP, medicine, unclear, hi, ordinary saved reading; warning sign, very high BP, low sugar | No 108 in everyday messages except one line in HELP; urgent messages keep 108 | conv + test copy |
| WORD-030/031, WORD-040–042 | All messages from the runs above | No banned words; no 108 after ordinary readings; every BP number is one the parent typed | conv + test copy |
| HUMAN-011 | Real Telegram: tap an old inline button | One old-button reply; the button's spinner stops | needs a real phone |

## Added 27 Dec 2026 (second run): date fixes (section 5 typed readings, earlier dates; section 7 doctor visit date)

### Reading dates (src/conversation.ts parsePastDate, realDay, fromText)
| ID | Steps | Expected | How |
|---|---|---|---|
| DT-001–005 | On 19 Dec: "BP 128/78 on 25 Dec", "…on 25/12", "…25th December", "…on 25/12/2026", "…on 20 Dec" | "When was it taken?"; nothing saved; 128/78 waits | conv |
| DT-010–017 | Then "18 Dec" / Today / Yesterday / another future date / a new BP with a future date / Wrong number | Confirm with the typed date, then saved with it; future date gets "could not read that date"; a new BP replaces the waiting one; Wrong number drops it | conv |
| DT-020–025 | Past dates: 12/12, 12/12/2026, 15 Dec, today's date, 25 Dec 2025 | Saved with that date; another year is shown with its year | conv |
| DT-030–037 | BP-looking numbers: 120/80, 86/54, 12/13, BP with a numeric date | Never taken as a date; 12/13 not saved | conv |
| DT-040–047 | Sugar with future and past dates; BP + sugar in one message with one date | Date asked once; every reading in the message gets the date typed | conv |
| DT-050–055 | "Taken earlier" then 25 Dec / 25/12 / 16 Dec / 86/54 / 12/12 | Future dates refused; past date saves at once; 86/54 read as BP | conv |
| DT-060–068 | Urgent readings with a future date (190/120, sugar 50, BP 86/54); BP under 100 with a past date | Urgent help first; future date never used; the BP is always read | conv |
| DT-070–075 | 31-day edge (15 Mar: 15 Apr vs 16 Apr; India date after midnight) | 31 days ahead = typo; 32 = last year with year shown; edge follows India's date | conv |
| DT-080–094 | Near New Year (3 Jan: 28 Dec, 1 Jan, 5 Jan, 2 Feb, 4 Feb; 27/31 Dec: 30 Dec, 1/2/5 Jan) | Days just past go to last December; days a few weeks ahead (either side of 31 Dec) are asked again | conv |
| DT-100–104 | 29 Feb (non-leap and leap), 31 Feb, 25-12 (dash), "today 25 Dec" | Impossible days never silently "just now" | conv |
| DT-110–115 | Meter photo with caption date (future, yesterday, LO) | Future: asked when, still "from a photo"; LO: low-sugar help first | conv (handle with fromPhoto) |
| E2D-001–004 | Test copy: "BP 128/78 on 30 Dec" on 27 Dec, then 31 Dec, 26 Dec, Yes | When asked; future refused; saved as 26 Dec on the child's page | test copy |

### Visit dates (parseComingDate)
| ID | Steps | Expected | How |
|---|---|---|---|
| VD-001–016 | On 27 Dec: VISIT 10 Dec / 26 Dec / 26 Nov / 25/12 / 25/12/2026 / 25 Nov / 27 Dec / today / tomorrow / 5 Jan / 5/1 / 05/01/2027 / 12/13 / 27 Dec 2027 / 30 Dec 2027 / 29 Feb | Up to 31 days back refused; further back = next year; more than 366 days ahead refused | conv |
| VD-020–028 | Refusal wording; visit step "10 Dec"; Wrong date then past; India time after midnight; 3 Jan: VISIT 28 Dec | "Please type a coming date"; nothing saved | conv |
| E2D-006–008 | Test copy: VISIT 20 Dec, then 5 Jan, Yes | Refused; then saved 2027-01-05 | test copy |

### "Message may not have reached them" note (convex/whatsapp.ts undelivered)
| ID | Steps | Expected | How |
|---|---|---|---|
| PAGE-041 | Made-up family on the test copy (sends to made-up numbers fail); open the child's page | Note "Please call Mom. Our last message may not have reached them." without "They had not confirmed the number yet" | screen (page-shot) |

## Added 28 Dec 2026: one family through the whole journey (qa/tools/e2e-journey.mjs, photos by qa/tools/photo-three.mjs)
Runs on the local website (port 4322, posting to the test copy) and the test copy. Sign-up saving is blocked inside the page. Photos: the real AI reads 3 made-up pictures; its answers go to the same server step a real photo reaches (whatsapp:photoDone), because the test copy cannot download a photo from a made-up message.

| ID | Requirement | Steps | Expected | How |
|---|---|---|---|---|
| J-WEB-01–14 | Website, sign-up, Add your parent (sec 6, 7) | Home → Sign up → thank-you → Add your parent → Mom only (390 px) → ready; Mom and Dad (1280 px) → ready; another website posting /invite | Ready screen: one / two Telegram links, one private page, WhatsApp text greets the right parent; no kidney/heart question; other website refused | test copy + screen |
| J-PRIV-01–02 | Privacy (sec 7) | Watch the sign-up's requests; read the families table | Nothing sent to the live database; no code or key stored as is | test copy |
| J-CHAT-01–07 | Agreeing, child's answers checked (sec 5) | Invitation → I agree → I agree → Yes, that's right → Hypertension → No (kidney/heart) | Read-back of Asha's answers; age not asked again; "all set" with the BP/Sugar/Report menu | test copy |
| J-READ-01–18 | Typed readings, confirming (sec 5) | Tap BP, 128/78, Yes; tap Sugar, 118, Before food, Yes; 152/96; 130/82 Taken earlier → Yesterday; 6 readings typed with past dates (Jul–Dec); 153/84 Wrong number → 135/84; old Yes buttons; Wrong number then "hi" | Each read back before saving; saved with right date; old buttons change nothing; "not saved the last number" | test copy |
| J-URG-01–09 | Very high and low readings, 108 path (sec 8) | BP 190/120 → No → Yes; sugar 54 → I took sugar → Yes; wait 15 real minutes; sugar 96 | Help comes before "Is that right?"; recheck asked after 15 minutes | test copy |
| J-VISIT-01–03, J-CMD-01–04 | Visit, HELP, LANGUAGE, NO REMINDERS (sec 7) | VISIT → 15 Jan → Yes; HELP; LANGUAGE → English; NO REMINDERS | 15 Jan 2027 read back with weekday; commands answered | test copy |
| J-PHOTO-01–07 | Meter and report photos (sec 7) | Photo message; then the AI's answers for a BP meter, a sugar meter and a blood report PDF | "Reading your photo"; numbers read back and saved only after Yes; report checked and saved | test copy + real AI (3 pictures) |
| J-TWO-01–07 | Mom and Dad together | Both parents join with their own links; one reading each | Each sees their own answers; shared page keeps them apart | test copy + screen |
| J-PAGE-01–20, J-GRAPH-* | Child's page (sec 6) | Page before agreeing; after all readings at 1280 and 390 px; 4 weeks / 3 months / 1 year; wrong key; other website with the right key | Every confirmed reading and only those; photo vs typed; urgent notes; visit; blood test box; graphs change; wrong key "This link doesn’t work"; other website refused | test copy + screen |
| J-STOP-01–08, J-DEL-01–04 | Stopping, starting again, deleting (sec 7) | STOP → Keep → BP while stopped → START → I agree ×2 → BP → DELETE → Yes, delete | Page "stopped"; nothing saved while stopped; a reply after agreeing again; everything deleted | test copy |
| J-WORD-01–14 | Wording rules (sec 8) | Every message the made-up parents received, the ready screens and the child's page | No banned words, no "Amma", no "blood pressure" to the parent, no 108 after ordinary readings, only confirmed numbers shown as saved | test copy |

## Added 29 Dec 2026: the 29 Dec fixes (qa/tools/conv-fixes-29dec.mjs, practice chat; qa/tools/web-fixes-29dec.mjs, local website + test copy)

| ID | Requirement | Steps | Expected | How |
|---|---|---|---|---|
| FX1-01–14 | Typed readings with dates (sec 5); low BP (sec 8) | On 29 Dec: "BP 95/65 yesterday", "BP 86/54 on 12/12", "BP 86/54 on 25 Dec", "today", "on 5 Jan", "1/12", "12/12 BP 86/54", "86/54 on 12/12", "20/12/2026", "2 days ago", "last night" | BP under 100 kept with its date; 12/12 read as a date, never "misread"; low-BP help for today/future; "tell your doctor today" within 7 days; older than 7 days saved plainly | conv |
| FX1-20–24 | Typed readings with dates | "BP 142/100 on 2/1" (3 Jan), "BP 130/110 on 30/11", "BP 172/112 on 2/11", "BP 165/105 on 5/10", "BP 125/80 on 5/12" | Read as the BP typed, dated as typed (the date's digits also sit inside the BP) | conv |
| FX1-30–31 | Typed readings | "sugar 110 fasting on 12/12"; plain "BP 128/78" | Dated 12 Dec; plain BP is "just now" | conv |
| FX2-01–17 | Dates around New Year | parsePastDate / parseComingDate on 27 Dec, 29 Dec, 31 Dec, 1 Jan, 3 Jan: 5 Jan, 28 Dec, 28/12, 27 Jan, 28 Jan, 1 Jan, 31 Dec, 29 Feb, 15 Mar; visits 5 Jan, 28 Dec, 1 Jan, 31 Dec, 26 Nov, 25 Nov, 5/1, 2/1/2027 | Reading date up to 31 days ahead = ask; visit up to 31 days back = refused; otherwise nearest year | conv |
| FX2-20–35 | Same, through the chat | 27 Dec "BP 128/78 on 5 Jan" → Yesterday; 3 Jan "on 28 Dec" and Taken earlier → 28 Dec; VISIT 5 Jan (27 Dec), 28 Dec (3 Jan), 1 Jan (31 Dec), 20 Dec (29 Dec) | Asked when; "28 Dec 2026"; visit 2027-01-05 / refused / 2027-01-01 / refused | conv |
| FX3-01–05 | Meter photos (sec 7) | Photo text with a future caption (BP, sugar, low BP), and a past caption | Photo mark kept; saved as "photo" with the date given | conv |
| FX4-01–07 | One date for two readings | "BP 128/78 sugar 140 fasting on 25 Dec" → 18 Dec; "BP and sugar on 5 Jan" → Yesterday; both yesterday; BP with future date then sugar in a separate message | Both readings take the one date; a separate message does not; the BP still gets its date asked | conv |
| FX5-01–05 | Confirming (sec 5) | During "When was it taken?": a new BP with a future date / no date / a good date; a sugar | The new BP replaces the old; a sugar does not | conv |
| FX6-01–06 | Impossible dates | 31 Feb, 30/2, 32 Dec, 31/11, sugar on 31 Feb, low BP on 31 Feb | Asks when; never "just now"; low-BP help first | conv |
| FX7-01–07 | Stopping and starting (sec 7) | STOP → Keep → START → I agree ×2; STOP mid-questions; STOP → Delete; "I do not agree"; "OK" | "You are all set" with menu; questions carry on; asked again after delete; stopped; asked again | conv |
| FX8-01–15 | The child's answers checked by the parent (sec 5) | Full answers; Something is wrong; no answers; {} ; only age; no/no; Tamil; "hmm"; BP instead of answer | New intro "<child> told us a few things… Please check them first"; "<child> (who added you to FamCare) told us:"; never "Mom told us"; old intro when nothing told | conv |
| NAME-* | Add your parent (sec 7) | checkInvite with Mom, Amma, Appa, Dad, Mother, Ma, Pa, Parents…; same as the parent's name; two parents; real names | Refused: "Please type your own name. Mom will see it in the chat."; real names accepted | conv (server code) |
| W9-01–04 | Child's page wrong key (sec 6) | live.html with nothing, "#", "#abc", 64 zeros | "This link doesn't work… It may be incomplete" | screen (local build) |
| W10-01–07 | Older phones | AbortSignal.timeout deleted before the page's scripts: Add your parent, private page, sign-up | Filled in; all work with no page errors | screen |
| W11-01–23 | Add your parent | Child name Mom/amma/Meena=Meena/Dad/Mother on the page and straight to the server; Mom only ready screen; WhatsApp text; saved link | Refused, nothing sent, no family made; "Mom needs the Telegram app first…"; "First, install Telegram…https://telegram.org/dl"; localStorage famcare-page = link shown | screen + test copy |
| W12-01–15 | Website buttons | Fresh visitor; signed up; after adding (home 390/1280, sample); "New here? Sign up first"; tap Open my private page; tampered stored value | Sign up → Add your parent → Open my private page (right page); Sign up first always → signup.html; bad value ignored | screen |

## Round 2 fixes, 29 Dec evening (tools: `conv-round2-29dec.mjs`, `conv-when-sugar-probe.mjs`, `web-round2-29dec.mjs`)
| ID | Requirement (doc section) | Steps | Expected | How |
|---|---|---|---|---|
| R1-01–20 | Typed readings with earlier dates (sec 5) | "BP 112/70 on 12/7", "BP 101/71 on 1/7", "BP 172/112 on 2/11", "BP 111/71 on 11/7", date before the BP, no "on", comma, "/2026", word date, "yesterday" | Saved as the BP typed, with the date typed; never "misread" | conv |
| R1-30–33 | Same, early January | On 3 Jan: "BP 142/100 on 2/1", "on 1/1", "on 31/12", "on 1/1/2027" | Saved with the right date and year | conv |
| R1-SWEEP | Same | About 5,000 BPs (95–179 over 60–119) × number dates for every month | Right numbers; past date kept; a future date is asked | conv |
| R2-01–13 | Confirming numbers, dates (sec 5) | BP with a future date, then sugar in a second message; sugar first then BP; both in one message (both orders); two bad-dated messages; good-dated sugar; corrected BP; answering with another future date then "today" | Asked "When was it taken?"; the answer goes only on readings from that dated message; nothing is lost or saved "just now" by mistake | conv |
| R2-14 | Very high BP and the 108 path (sec 8) | "BP 185/125 on 5 Jan" | Help first | conv |
| R2-15–19 | Same | During "When was it taken?" for a BP: "sugar 110 fasting on 12 Dec", "12/12", "on 20 Dec"; sugar first then "BP 130/80 on 12 Dec"; "sugar … on 31 Feb" | The second reading is kept with its own date | conv |
| R2-20–23 | Meter photos (sec 7) | Photo captions "BP 128/78 on 5 Jan", then a photo sugar; "BP 172/112 on 2/11" | Asked when; saved as photo readings with the right dates | conv |
| R2-30–32 | Typed readings | "BP 128/78", "on 28 Dec", "today" | No date question | conv |
| N-*, N-ok-* | Add your parent (sec 7) | checkInvite with "Mom.", "My mom", "Amma ji", Mama, Mumma, Mataji, Pitaji, "Papa ji", அம்மா, அப்பா, both parents; real names Mohan, Amar, Maya, Mamta, Momin, Pappu, Abbas, "Ma Li" | Parent words refused with "Mom will see it" / "Mom and Dad will see it"; real names accepted | conv |
| RM-01–15 | Child's page, wrong key (sec 6) | Make a family on the local site, remove it, come back on the same phone; make it again; open a wrong and a cut-short link | Dead link shows "Add your parent" and "Sign up"; the saved link is forgotten; home stops offering it; a wrong link never wipes a good saved link | screen (local build) |
| NP-*, NS-* | Add your parent | Same parent words and real names on the page, and four straight to the test copy | Refused on the page with nothing sent; refused by the server with no family made; real names pass | screen + test copy |

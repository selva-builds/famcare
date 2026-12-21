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

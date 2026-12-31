# PRODUCT.md

*FamCare: https://famcareapp.vercel.app · Telegram bot @famcareagent_bot*
*Draft 27 Dec 2026, filled in from the product document. Lines marked **[Guess]** are mine, so check them. Lines marked **[You]** need your answer.*

## 1. The job
When **I call Mom and she says "I'm fine", but I know her BP or sugar has been high**, I want to **see her actual readings myself**, so I can **tell whether she's okay or whether I need to step in.**
Other moments it happens: after she mentions a dizzy spell in passing; when her medicine changes; before her doctor visit; after a health scare in the family.

Who, by situation: **someone whose parent lives away from them and has hypertension, diabetes or both, and checks at home.**
Today they hire: phone calls ("How are you?" "I'm fine"), asking Mom to read numbers out on the phone, the odd WhatsApp photo of the meter, or a sibling who lives nearby. Often nothing. **[Guess]**

Two people in the product:
- **Child (we build for this person this week):** when Mom says "I'm fine", I want to see her real numbers, so I know whether to step in.
- **Parent:** when I check my BP or sugar, I want to share it without learning a new app, so my child stops worrying and stops asking.

(Advanced) What needs doing: see the latest reading, know if it's within target, see the trend, know what to do next.
(Advanced) How they want to feel: reassured; not guilty for living away.
(Advanced) How they want to look to others: a child who's on top of their parent's health, without nagging.

## 2. The switch
What they'd fire: the "How are you? I'm fine" phone call as the only health check.

The forces that matter:
- **Push:** Mom's numbers are going up, or there's been a recent health scare, and you only find out late.
- **Pull:** to know how Mom is really doing without having to ask her every day.
- **Anxiety:** "Mom won't use another app" and "Mom will feel I'm checking up on her."
- **Habit:** Mom already uses Telegram or WhatsApp every day, and already writes readings in a notebook or keeps them on the meter.

What the product does about each:
- Push → the child's page shows the latest BP and sugar, with the date, against her target.
- Pull → 4-week, 3-month and 1-year graphs, so you see how things are going without asking.
- Anxiety (new app) → Mom uses Telegram only. She can type the number or send a photo of the meter.
- Anxiety (checking up) → Mom agrees in her own chat before anything is saved or shared, and can type STOP at any time.
- Habit → she sends the same number she already reads off the meter.

The one worry onboarding must remove: **"Mom won't be able to do this."**

## 3. The core flow
Today:
1. Mom says "I'm fine" on the call.
2. You ask, "Did you check your BP?"
3. She reads a number out from memory, or says she'll check later.
4. You don't know whether that number is high, or how it compares with last week.
5. You forget to ask again.
It ends with you finding out late, after a very high reading or a hospital visit.

With my product:
1. Mom says "I'm fine" on the call.
2. You sign up, add Mom, and answer a few questions about her health.
3. FamCare gives you a Telegram link to send her, and a private page for you.
4. Mom taps the link. FamCare opens in Telegram, she agrees, and she confirms what you told it about her health.
5. Mom taps BP or Sugar and types the number, or sends a photo of the meter.
6. FamCare asks, "Is that right?" Nothing is saved before she says yes.
7. You open your private page and see her latest BP and sugar, her blood test and the trend.
8. You know whether she's okay or whether you need to step in.

Things it takes to get the job done today: 5, and it still isn't done · With my product: 2 for you each time (open the page, read it); one-time setup at the start.

What must not happen:
- Step 4: nothing is saved or shared before Mom agrees.
- Step 5: a very low or very high number never waits behind "Is that right?". The help message comes first.
- Step 6: a number is never guessed or saved without her "yes".
- Step 7: the page never says "safe" or "normal", and always shows the date of the last reading.

Other flows: STOP and delete; correcting a wrong number. Built but not v1 must-haves: blood test report (photo or PDF); next doctor visit date; reminders after 3 quiet days.

## 4. Onboarding
First value: **you open your private page and see Mom's first BP or sugar reading, with the date and her target.**
The smallest commitment we ask for: your name, what you call Mom, and whether she has hypertension or diabetes (with type and insulin if yes). Mom gives a one-tap "I agree" and her first reading.
**Done 27 Dec:** kidney or heart disease removed from the form; Mom answers it in her chat. **Still to do:** the form still requires language.
The worry it removes: "Mom won't be able to do this."

From opening the link to the first value:
1. You open famcareapp.vercel.app from a friend's message and tap Sign up. Removes: "Is this another app I have to install?"
2. You add Mom and answer a few questions. You get her Telegram link and your private page. Removes: "Will Mom have to fill in forms?"
3. Mom taps the link, agrees in her own chat, and checks your answers. Removes: "Mom will feel watched."
4. Mom sends one reading, typed or as a photo, and confirms it. Removes: "Mom won't be able to do this."
5. Your page shows her reading. This is the first value.

Login: not in v1. Your private page is a secret link. Each parent's Telegram link works once.
What we don't ask on day one: passwords, medicines, doctor details, kidney or heart disease, language, Mom's mobile number, her age.
What we ask later, and when:
- Kidney or heart disease: Mom, in her chat, during setup (it can change her BP target).
- Language: when a second language actually works. Until then everyone gets English; Mom can type LANGUAGE.
- Mom's mobile number (for the Call button) and her age: on your page, after her first reading.
- Next doctor visit date: after a few readings. Reminders: after 3 quiet days.

## 5. v1
Does: consent in Mom's chat; typed BP and sugar; meter photos read by AI; confirming before saving; urgent help for very low or very high numbers; the child's private page with the latest readings, her target and graphs; STOP and delete.
Doesn't (parked): WhatsApp (Meta needs a registered business); alerts and advice until a doctor approves the rules; medicine reminders; phone notifications; Tamil until a native speaker checks it; payments; a parent app.
Nice to have (built early, but a child can tell whether Mom is okay from BP and sugar alone): blood test reports; the next doctor visit; reminders after 3 quiet days (the closest to a must-have, because they're the fix if parents stop sending). Not built: emailing the page link to the child; reminders in the child's own voice; refill gaps from pharmacy bills.

**Who has checked the urgent help words:** no doctor yet. Claude drafted them from ICMR and other guidelines, Selva reviewed them, and the automatic tests check that they appear for the right numbers. `APPROVED_BY` in `src/rules.ts` is empty, so only the test copy takes readings; the live server refuses them. No real family should send readings until a named doctor approves these words.
How I'll know it worked: **at least 3 of 5 parents send 3 or more readings in a week without being chased, and the child opens the page again.**

## 6. The riskiest guess
If this is false, the product is pointless: **parents will keep sending readings week after week without being chased.**
Thirty-minute check, no code, and what happened: ask 5 friends with a parent who has BP or diabetes to have the parent send them a photo of the meter after each check for a week, then count the photos. **[You]** What happened when you tried this, or with your first real families?

## 7. Milestones
1. I can type "150/99" into Telegram and get it read back correctly for Mom to confirm. ✅
2. I can send a photo of a BP machine and get the right number back. ✅
3. I can see Mom's confirmed readings on my private page, with a graph. ✅
4. I can add Mom from the website and get her Telegram link and my page link. ✅
5. Mom can say no, or STOP, and nothing is saved. ✅
Last: I can close it, reopen it, and my data is still there. ✅ Readings are kept in the database, and the page link still works the next day.

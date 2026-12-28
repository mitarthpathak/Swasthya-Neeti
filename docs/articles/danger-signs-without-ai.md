# Why a health chatbot should not let AI decide what is an emergency

*Draft for publication.*

Swasthya-Neeti answers health questions with a language model. But the question "is this an emergency?" goes to something
much simpler first: a list of words.

## Rules first

Every message is checked against 20 rules, for signs such as chest pain, snake bite or thoughts of self-harm. They are
plain patterns in one file. That sounds old-fashioned next to a language model, but it has three advantages:

- **It works offline.** The same file runs in the browser, so the number to call appears with no internet.
- **It is instant,** while a model needs seconds.
- **It gives the same answer every time,** so it can be tested.

## The AI may only raise the alarm

The rules run on the phone and again on the server. The model also gives its own view of the urgency, and the more serious
result wins. So the model can notice an emergency that the rules missed, but it cannot talk anyone out of one they found.

When a rule matches, the server also gives the model our own first aid steps for that situation, so that the answer and the
first aid page agree.

## Where the word list fails

Rules only know the words they were given. While preparing this article we tried the same symptom in two languages:

| Message | Result |
| --- | --- |
| I am pregnant with severe headache and blurred vision | Emergency |
| गर्भवती पत्नी को बहुत तेज सिरदर्द और धुंधला दिख रहा है | Nothing found |

Both describe the same danger sign. The Hindi words for the headache and the blurred vision are missing from the
rule. The AI may still catch it, but not offline. Several other rules have no words in some of our ten languages.

This is why finding nothing must never be shown as "you are fine". It only means that no known words were found.

## What we still need

No clinician's review of these rules is on record yet, and native speakers have not checked the word lists. That work matters
more than any new feature. If you can help, see [CONTRIBUTING.md](../../CONTRIBUTING.md).

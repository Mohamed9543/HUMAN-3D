# Known limitations

## Anatomy

- **One body.** An adult male. There is no uterus, ovary or other female anatomy, and no anatomical variation.
- **Missing from the dataset:** thyroid and parathyroid glands, lymph nodes and lymphatic vessels, spinal cord, peripheral nerves of the trunk and limbs, rectus abdominis, latissimus dorsi, internal oblique and transversus abdominis, most facial and chewing muscles, third molars.
- **The immune system** has no pack of its own. It shows organs shared with other systems.
- **The lungs come from another body.** Their edges are approximate, and a few bronchi reach past the lower left lobe.
- **Simplified meshes.** Do not use them for measurement, surgical planning or diagnosis.
- **A section is a cut through surface models, not a scan.** The dataset gives many hollow organs, such as the stomach and most vessels, a single outer surface, so their cut face looks filled. Where two models overlap slightly, their outlines cross on the cut face.
- **The comparison page shows no sizes.** Each model is enlarged to fill its frame, and the page says so.
- **Written entries cover the major structures only.** The others show their name, group and identifier, and say that no entry exists yet.
- Names come from the dataset, which follows the Foundational Model of Anatomy. Some differ from the names used in class.

## Software

- **HUMAN AI looks answers up. It does not reason.** It matches the words of a question with the written entries and quotes what fits. A question in unusual words can be missed, or get a sentence that is true but beside the point. No outside AI service is connected.
- HUMAN AI answers in English only, and only from the entries. Structures without an entry get their name and system, and nothing else.
- HUMAN AI recognizes medical questions by a list of words. A question that uses none of them gets an ordinary anatomy answer, which is why the page always says that it is not medical advice.
- The conversation with HUMAN AI is forgotten when the tab is closed or reloaded.
- **Without an account, progress stays in one browser.** Clearing the browser's data removes it. If the browser blocks storage, progress lasts until the page is closed and the progress page says so.
- **Email addresses are not verified.** Anyone can register an address that is not theirs. An address cannot be changed later.
- Registration tells whether an address already has an account. Sign-in and password reset do not.
- **Password reset needs a mail server.** It was tested with a stand-in, not with a real one.
- `STUDENT` and `USER` have the same rights. There are no classes, so an educator sees totals over all accounts, not over their own students.
- The anatomy content is changed in files, not on the website. The next update replaces changes made directly in the database.
- When two devices change the same bookmark, card or tour, the last one to reach the server wins.
- Rate limits are counted by one server process. Running several needs a shared store such as Redis.
- The security review was done by the author of the code. An independent one has not been done.
- The privacy notice describes what the software does. Nobody with legal training has checked it. The site does not ask for a user's age.
- Quiz results are kept up to the newest 1,000 for each account.
- The deployment was rehearsed on Linux with the limits of the free plan, not on Render itself.
- A quiz that is left before its last question is not saved.
- Quizzes cover the structures with a written entry only. Without WebGL, the questions that show a model are left out.
- The section plane follows the three anatomical planes. It cannot be tilted.
- The position of a section is not kept in the address.
- WebGL 2 is required for the 3D view. Without it, search and descriptions still work.
- The interface is in English only.
- The tests run in Chromium. Safari, Firefox and physical phones have not been tested.
- The Three.js bundle is about 1 MB (290 KB compressed). It loads after the page text.
- Accessibility was checked with axe (WCAG 2.2 A and AA) on every page, and at 320 pixels wide. No one has tested it with a screen reader. The 3D picture itself cannot be read by one: the lists, search and descriptions give the same structures as text.

# Draft Arabic terminology and review

Status: local implementation draft, with owner terminology corrections December 1, 2026. Owner approval is required
before release; automated tests verify completeness and behavior, not translation quality.

| English | Draft Arabic | Meaning / review point |
| --- | --- | --- |
| Mass | القداس | Gregorian dates; Western digits throughout |
| Hymn / Hymns | ترتيلة / تراتيل | Authored titles and text stay unchanged |
| Choir | الجوقة | Choir names remain as entered |
| Admin | مسؤول التطبيق | Global application administrator |
| Choirmaster | مدير عام | Owner-confirmed label; global permission to create choirs, distinct from Admin |
| Choir Leader | مدير الجوقة | Owner-confirmed label; per-choir management, including membership and Mass deletion |
| Planner | مساعد | Owner-confirmed label; per-choir Mass creation/editing, without Mass deletion |
| Member | عضو | Per-choir membership |
| Draft / Finalized | مسوّدة / نهائي | Owner-confirmed status; Save Mass finalizes, background saving keeps a draft |
| Focus mode | وضع التركيز | Performance reader, with mirrored horizontal navigation |
| Key / Default key | المقام / المقام الافتراضي | Owner-confirmed labels; actual keys stay as entered |
| Tempo | الإيقاع | Owner-confirmed label; saved values stay unchanged |
| Voices / Polyphony | الأصوات / تعدّد الأصوات | Named parts remain authored text; unspecified voice-count `-` remains literal |
| Advent & Christmas | الميلاد | Combined approved app group, including preparation before Christmas |
| Epiphany | الدنح | Owner requested removing زمن from season names |
| Lent / Passion | الصوم الكبير / أسبوع الآلام | Separate approved app groups |
| Resurrection / Pentecost | القيامة / العنصرة | Owner-approved shortened season labels |
| Holy Cross / Ordinary Time | الصليب / العادي | Owner-approved shortened labels for the app's groups |
| Communion / Offertory | المناولة / تقدمة القرابين | Used in Bkerki's liturgical material; links below |
| Responsorial | حساية | Placement wording confirmed by the owner, November 30 |
| Agnus Dei | رفعة | Placement wording confirmed by the owner, November 30 |
| Sanctus | قدّوس | Liturgical acclamation; retain the traditional word |

## Interface wording convention

Use concise, familiar Modern Standard Arabic for common actions. Translate the
action's meaning in context rather than copying English sentence structure.
Keep confirmations explicit about the object and consequences.

| UI meaning | Arabic convention | Distinction |
| --- | --- | --- |
| Save | حفظ / حفظ التغييرات | A successful save is تم حفظ…; preserve Mass finalization behavior |
| Delete | حذف | Permanent deletion confirmations retain their explicit warning |
| Remove | إزالة | Removing an item from a Mass is distinct from deleting its library record |
| Edit / Cancel / Close | تعديل / إلغاء / إغلاق | Cancel abandons the action; Close closes the panel |
| Back to… | الرجوع إلى… | Label the destination for contextual return links |
| Undo | تراجع | Distinct from Back navigation and Cancel |
| Retry | إعادة المحاولة | Use a short action label, not a literal conversational instruction |
| Filters | تصفية | Panel descriptions use عوامل التصفية; avoid مرشّحات |
| Clear filters | مسح عوامل التصفية | Clears criteria, without deleting records |
| Download / Upload | تنزيل / رفع | Keep the direction clear; preserve filenames and PDF contents |
| Grant / Revoke permission | منح / سحب الصلاحية | Revocation is not cancellation of a pending form |

Use **مسؤول التطبيق** for Admin, **مدير عام** for Choirmaster, **مدير الجوقة**
for Choir Leader and **مساعد** for Planner, including explanatory text. These are
the owner's December 1 labels for existing application roles; they do not change
permissions or claim ecclesiastical offices. The مدير عام role can create choirs
but does not receive Admin access or management permission in other choirs.

The December 1 choices supersede the earlier source-guided drafts for roles,
musical labels and Finalized status. Season **names** omit زمن; generic field
labels such as الزمن الطقسي and timezone wording retain their meaning. Finalization
actions use إنهاء إعداد القداس; approved hymns/memberships retain their distinct
approval wording rather than being relabeled as finalized Masses.

## Sources checked — November 30, 2026

These references guide wording; they do not establish a single mandatory Arabic
UI standard. The catalogue is an editorial adaptation, not copied prose.

- [Google Docs Arabic: creating, saving and downloading files](https://support.google.com/docs/answer/49114?hl=ar)
  supports familiar حفظ، تعديل and تنزيل wording.
- [Google Drive Arabic: deleting files](https://support.google.com/drive/answer/2375102?hl=ar)
  distinguishes حذف from إزالة and explicitly describes permanent deletion.
- [Google Workspace Arabic navigation/shortcuts](https://support.google.com/a/users/answer/9298571?hl=ar)
  uses رجوع for Back.
- [Microsoft Arabic undo guidance](https://support.microsoft.com/ar-sa/office/foundations-experiences/undo-redo-or-repeat-an-action)
  uses تراجع for undo operations.
- [Microsoft Arabic filtering guidance](https://support.microsoft.com/ar-sa/sharepoint/libraries/use-filters-and-slicers-to-focus-on-specific-information)
  uses تصفية، عوامل التصفية and مسح عامل التصفية.
- [Apple Arabic GarageBand editing guidance](https://support.apple.com/ar-sa/guide/garageband-iphone/chsec12c15d/2.3.18/ios/26)
  distinguishes سرعة الإيقاع and المقام الموسيقي.
- [Bkerki's Maronite calendar](https://bkerki.org/)
  supplies traditional season/feast names, including الدنح، أسبوع الآلام، القيامة
  and العنصرة. Keep these rather than generic dictionary substitutions.
- [Bkerki's Patriarchal Synod text on liturgy](https://bkerki.org/document/المجمع-البطريركي-الماروني-2003-2006/النص-الثاني-عشر-الليتورجيّا/)
  confirms المناولة and the Maronite liturgical context of the Mass.
- [Bkerki homily referring to the Maronite Offertory](https://bkerki.org/news-article/عظات-sunday-17-may-2020/)
  explicitly uses تقدمة القرابين.
- [Maronite Book of Offering, Bkerke 2005 edition](https://storage.googleapis.com/msgsndr/4i0JNb0UR6ufHm8Td6cd/media/659cd443def5729e659b3923.pdf)
  uses زمن الصوم الكبير in its introductory directions (printed page 15).
- [Antelias Maronite Diocese on Holy Week rites](https://anteliasdiocese.com/blog-details-164)
  confirms أسبوع الآلام and أحد القيامة in Maronite pastoral usage.

**Boundaries and remaining review:** حساية and رفعة are the owner's approved
labels for this application's placement slots. Do not describe the underlying
English keys Responsorial and Agnus Dei as exact equivalents of Maronite rites.
Canonical keys and saved relationships remain unchanged. The eight season groups
are the owner's simplified app taxonomy: **Ordinary Time / العادي** is
retained as an application group, not asserted to be Bkerki's official Maronite
season designation. **Focus / وضع التركيز**, genre names and permission-role names
are product wording rather than traditional liturgical terminology. Owner review
of all placements, musical labels and full public/legal text remains pending.

Review the [Arabic UI catalogue](../frontend/src/i18n/ar.json) and
[server/public/email catalogue](../backend/locale/ar/LC_MESSAGES/django.po).
Check whole messages in context, especially confirmations, membership vs global roles,
calendar source labels, plural forms, account recovery and public legal wording.
Corrections change display copy, never role enums, IDs or user-authored music.

Remaining manual acceptance:

- [ ] Owner approves church/musical terminology and formal Arabic wording.
- [ ] Owner reviews Arabic About/Privacy/Terms and account emails for unchanged meaning.
- [ ] Physical iPhone Safari and Android Chrome: portrait/landscape, PDF zoom/pan,
  mirrored horizontal turns, unchanged vertical page turns and long-down exit.
- [ ] Keyboard/screen-reader and 200% zoom review in both languages; long custom
  category labels and mixed Arabic/Syriac/Latin names stay readable.
- [ ] Separately authorized exact-commit CI/release, using the existing database/PDF backup gate.

# NOTICE: sources of the Quran text and data

## Quran text: `public/quran/quran-uthmani.txt`

- **Source:** Tanzil Project, https://tanzil.net. Text version: Uthmani 1.1.
- **Downloaded:** 2026-12-13 from
  `https://tanzil.net/pub/download/index.php?marks=true&sajdah=true&rub=true&tatweel=true&quranType=uthmani&outType=txt-2&agree=true`.
  Options: Uthmani script, with pause marks, sajdah signs, rub el hizb signs and tatweel; format "sura|ayah|text".
- **SHA-256:** `7f30c647331a61100ebf24a80507dc0fcdd9f2df97f1312b5b2dfcb982a7f326`.
  `src/lib/quranText.test.ts` checks this hash, so an edited file fails the tests.
- **Licence:** Creative Commons Attribution 3.0. Tanzil's terms of use also say: "Permission is granted to copy and
  distribute verbatim copies of this text, but CHANGING IT IS NOT ALLOWED."
- **How the app uses it:** the file is shipped **verbatim**, with Tanzil's copyright block at its end. The app only
  splits it into ayahs and pages for display. For display only, the basmala that opens ayah 1 of a sura is shown on
  its own line, using the file's own words; no letter is added, removed or changed. The source is named, with a link
  to tanzil.net, under every page of text and in Settings.
- **Updates:** http://tanzil.net/updates/. To update: download again with the same options, replace the file,
  update the hash here and in the test.

The copyright block from the file, reproduced as its terms require:

```
#  Tanzil Quran Text (Uthmani, Version 1.1)
#  Copyright (C) 2007-2026 Tanzil Project
#  License: Creative Commons Attribution 3.0
#
#  This copy of the Quran text is carefully produced, highly
#  verified and continuously monitored by a group of specialists
#  at Tanzil Project.
#
#  TERMS OF USE:
#
#  - Permission is granted to copy and distribute verbatim copies
#    of this text, but CHANGING IT IS NOT ALLOWED.
#
#  - This Quran text can be used in any website or application,
#    provided that its source (Tanzil Project) is clearly indicated,
#    and a link is made to tanzil.net to enable users to keep
#    track of changes.
#
#  - This copyright notice shall be included in all verbatim copies
#    of the text, and shall be reproduced appropriately in all files
#    derived from or containing substantial portion of this text.
#
#  Please check updates at: http://tanzil.net/updates/
```

## Page boundaries and Arabic sura names: `src/lib/pages.ts`

- **Source:** Tanzil Quran Metadata 1.0, https://tanzil.net/res/text/metadata/quran-data.js
  ("Copyright (C) 2008-2009 Tanzil.info, License: Creative Commons Attribution 3.0"). Downloaded 2026-12-13.
- `PAGE_START` is the first ayah of each of the 604 Madina mushaf pages (`QuranData.Page`); `SURA_NAMES_AR` is the
  `name` column of `QuranData.Sura`. Values copied unchanged.
- Cross-check: the juz and sura start pages already in `src/lib/quran.ts` match this metadata for all 30 juz and
  114 suras.

## Mushaf page images: `public/mushaf/001.webp` … `604.webp`

- Source: King Fahd Glorious Quran Printing Complex, Madina mushaf (Hafs), vector edition,
  https://fonts.qurancomplex.gov.sa/mushaf-printing, file `/files/downloads/1441-mushaf-hafs-ai.zip`.
- Downloaded 2026-12-13; 443,825,492 bytes; SHA-256
  `c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb`, the same value the page publishes.
- Permission, quoted from that page ("حقوق الاستخدام"):

  > ويمكن استخدام النسخة المذكورة مجانا في المجالات الشخصية والأعمال الفردية كافة، وأعمال الجهات الحكومية والجهات والمؤسسات الخاصة والأهلية، وأعمال الطباعة الورقية، والنشر المكتبي والإعلامي، ومواقع الإنترنت والبرامج الحاسوبية وغيرها، وذلك داخل المملكة العربية السعودية وخارجها.

  (The copy may be used free of charge in personal and individual work, by government, private and
  civil bodies, in print, desktop and media publishing, and on websites and in computer programs,
  inside and outside Saudi Arabia.)
- Made by `scripts/mushaf/convert.py`: each page is rendered, its empty margin trimmed, placed on white
  and saved as WebP (1000 px wide). Nothing on the page is edited.
- `scripts/mushaf/check.json` counts the ayah-end rings on every page: 6236 in total. The 1441 print
  ends 25 pages at a different ayah than the Tanzil page boundaries in `src/lib/pages.ts` (listed there
  under `page_break_differs_from_tanzil`).
- Credit is shown under every page and in Sozlamalar.

## Font

Amiri Quran by Khaled Hosny, SIL Open Font License 1.1, loaded from Google Fonts.

## Dictionary data: `public/lugat/lugat.json`

- **Source:** Quranic Arabic Corpus, morphology version 0.4, https://corpus.quran.com. Copyright (C) 2011 Kais Dukes,
  GNU General Public License. Its terms of use say the annotation "can be used in any website or application,
  provided its source (the Quranic Arabic Corpus) is clearly indicated, and a link is made to
  http://corpus.quran.com to enable users to keep track of changes", and that the corpus file itself may only be
  copied verbatim.
- **How it is made:** the file is exported by `scripts/export-lugat.mjs` of the CorpusQuran project
  (`/Users/zafar/Documents/CorpusQuran`), which keeps the corpus file byte-identical and reproduces its full
  copyright block in its own `NOTICE.md`. `lugat.json` is a build artifact: export it again, never edit it.
- **What it holds:** for every root, its derived forms and the place (sura, ayah, word number) of each occurrence;
  proper nouns and nouns without a root; the corpus word count of every ayah. Particles and pronouns are not in it.
- **How the app uses it:** the Dictionary tab finds a root or word and lists where it occurs. The ayah shown is the
  app's own Tanzil text, unchanged; the corpus only says which word to mark. The corpus was annotated on an older
  Tanzil edition: in 4 ayahs (2:181, 8:6, 13:37, 37:130) the two split words differently, and there no word is
  marked. `src/lib/lugat.test.ts` checks this list. The source is named, with a link, under every dictionary page.
- **Root meanings and meanings by place (Arabic):** written for the CorpusQuran project (`data/glosses/ar.tsv`,
  `data/senses/ar.tsv`), not taken from any lexicon or tafsir. All are **drafts that no scholar has reviewed**;
  the app says so wherever one is shown. Meanings by place exist only for a small sample of words.

The corpus copyright block, reproduced as its terms require for works derived from the file:

```
# PLEASE DO NOT REMOVE OR CHANGE THIS COPYRIGHT BLOCK
#====================================================================
#
#  Quranic Arabic Corpus (morphology, version 0.4)
#  Copyright (C) 2011 Kais Dukes
#  License: GNU General Public License
#
#  The Quranic Arabic Corpus includes syntactic and morphological
#  annotation of the Quran, and builds on the verified Arabic text
#  distributed by the Tanzil project.
#
#  TERMS OF USE:
#
#  - Permission is granted to copy and distribute verbatim copies
#    of this file, but CHANGING IT IS NOT ALLOWED.
#
#  - This annotation can be used in any website or application,
#    provided its source (the Quranic Arabic Corpus) is clearly
#    indicated, and a link is made to http://corpus.quran.com to enable
#    users to keep track of changes.
#
#  - This copyright notice shall be included in all verbatim copies
#    of the text, and shall be reproduced appropriately in all works
#    derived from or containing substantial portion of this file.
#
#  Please check updates at: http://corpus.quran.com/download
```

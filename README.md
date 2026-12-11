# German Lecture Lists

Courses announced in the printed lecture lists of universities in the German lands, 1548–1785.

Universities in the German lands announced their teaching in printed lecture lists, issued each term or each year, in which the professors named the courses that they proposed to give and often the books that they would expound. This resource records 18,445 courses announced in 1,948 of these lists at 36 universities between 1548 and the winter of 1785/86, most of them after 1660. Each record gives the university, the term, the teacher, and the subject, together with any book named and a link to the page on which the entry stands. Nearly all records also give the entry as it was printed.

The site offers a search for where and when a book was lectured on, tables of the books most often named for a chosen subject and period, charts of their rise and fall, pages for teachers, universities, lists, and single courses, a search of every record and of the Latin and German of the entries, and a table of the lists read.

The evidence was collected for a research project on changing German ideas of happiness and perfection. It is, therefore, fullest for ethics and natural law, although neighbouring courses in politics, moral theology, and the history of philosophy were also entered. The intention is to add evidence from other subjects. The resource is a work in progress: coverage is partial, and the identification of the books named is provisional.

Jacob Donald Chatterjee, New College, Oxford. Data of 11 December 2026.

Site: <https://jchatterjee299.github.io/German-Lecture-Lists/>

## Contents

| | |
|---|---|
| Universities | 36 |
| Lecture lists read | 1,948 |
| Courses | 18,445 (20,099 records: a course printed in two lists has a record for each) |
| Teachers | 1,437 |
| Books identified | 292 |
| Courses that name a book identified or an author | 7,171 |

## Reading the figures

1. A book is counted once for each course that follows it or offers it as an alternative. A course printed in two lists, such as a Latin catalogue and a German notice of the same term, is counted once.
2. The lists show that a course was announced. They do not show that it was given, unless a later list reports it.
3. Books are identified from the words of the entry. Where an entry names only the author, the book is inferred from the subject of the course if one of his books fits it, and is otherwise left undetermined. These identifications are provisional and have not yet been confirmed in a library catalogue.
4. Coverage is uneven. Raw counts favour the universities with long runs of lists, so the tables also give the share of the universities with a list read in the period at which a book was named.

## Repository layout

| Path | Contents |
|---|---|
| `index.html` | the site (one page; each view has a plain name after `#`, such as `#work-pufendorf-de-officio`) |
| `assets/styles.css` | styles, light and dark |
| `assets/core.js`, `charts.js`, `views-books.js`, `views-records.js` | the interface |
| `data/core.json` | universities, lists, teachers, books, courses, and the links between courses and books |
| `data/summaries.json` | an English summary of each course record, in the order of `courses` in `core.json` |
| `data/printed.json` | the words in which each book is named, in the order of `links` in `core.json` |
| `data/series.json` | the series of lists, with the library that holds the copy used |
| `data/texts/<university>.json` | the entries as printed, with the links to the page images |

## Data dictionary (`data/core.json`)

| Key | Each row |
|---|---|
| `classes` | identifier and name of a subject |
| `univ` | identifier and name of a university |
| `lists` | identifier; university (index); year; term (`S` summer, `W` winter, `A` annual); state (0 no list known, 1 located, 2–4 read); language; address of the digitised copy; courses entered; series (index) |
| `persons` | identifier; name; year of birth; year of death; GND number |
| `works` | identifier; author; short title; kind (`book`, `classic`, `scripture`, or `author-only` where the book is not determined) |
| `courses` | list (index); teacher (index, or -1); subjects (a bit for each entry of `classes`); mode (0 not stated, 1 public, 2 private, 3 privatissime); 0 announced or 1 reported; form (0 lecture, 1 disputation, 2 examination, 3 not stated); book named (0 none, 1 another author's, 2 the teacher's own); verification (0 compared with the page image, 1 machine-read text); the record that stands for the course where it is printed in more than one list (index); faculty; number of the entry in its list |
| `links` | course (index); book (index); relation (0 text, 1 alternative, 2 supplement, 3 opposed, 4 mentioned); confidence (0 the title is named, 1 the author is named and the book inferred, 2 the author alone) |

In `data/texts/<university>.json`, each row of `c` gives a course (index), the entry as printed, the address of the page image, the place of the entry in the copy, the teacher's name as printed, the hours as printed, the language, and the date on which the entry was compared with the image. Each row of `l` gives a list (index), the shelfmark of the copy, its VD number, and the term as printed.

## Citation

Jacob Donald Chatterjee, *German Lecture Lists*, data of 11 December 2026, <https://jchatterjee299.github.io/German-Lecture-Lists/>.

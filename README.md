<div align="center">

<h1>🧪 &nbsp;Enzymes Lab</h1>

**Cambridge IGCSE Biology 0610 · Topic 5, Enzymes**

[![Open the lab](https://img.shields.io/badge/▶_Open_the_lab-0969DA?style=for-the-badge&logoColor=white)](https://nlcsbiology.com/enzymes-lab/)

![7 stations](https://img.shields.io/badge/7-stations-0F6B57)
![52 questions](https://img.shields.io/badge/52-questions-8A5A0E)
![Marks itself](https://img.shields.io/badge/questions-mark_themselves-0B6A8C)
![No sign-up](https://img.shields.io/badge/students-no_sign--up_needed-6FA287)

by **Dr Daniel Mompel Riera**

</div>

![The Enzymes Lab: a real amylase molecule with starch in its active site, beside the station's cards](docs/img/screen.jpg)

---

## What a student does

Each station has its own moving picture on the left and short cards on the right that open one at a time. Press a button
on the picture and it changes; open a card and the picture shows that part. Then the questions say right or wrong, never
the answer.

|  |  |
|---|---|
| 🧭 **7 stations** | catalysts · enzymes in a living organism · the active site · specific enzymes · temperature · pH · your enzyme practical |
| ✍️ **52 questions** | fill the gaps · multiple choice · put in order · match up · sort into groups |
| 🧬 **Real enzymes** | human salivary amylase, catalase and glucokinase, each built from the measured positions of its atoms: turn them, see the active site, and see starch where a sugar chain really sits |
| 🎬 **Step by step** | a catalyst at work, from one reaction to the whole map of metabolism, an enzyme–substrate complex forming and its products leaving, why only one substrate fits, enzymes at different temperatures and pH values, and a real enzyme losing its shape when it is denatured |
| 🌡️ **Try it yourself** | choose cold, about 37 °C or hot, and watch the enzyme and substrate molecules |
| 📝 **Your practical** | what the enzyme report asks for, and where to practise each part in the [Write-Up Lab](https://nlcsbiology.com/write-up-lab/): never the answers |
| 🟣 **IB Biology** | activation energy, induced fit, inhibitors, and chains and cycles on the map of metabolism, in violet, for those who want more |
| 📖 **A shared glossary** | one wording per term, the same in every lab; press 한국어, 中文 or 日本語 to see each word's name in Korean, Chinese or Japanese, and 🔊 to hear the hard words |
| 🗣 **Command phrases** | a button beside the glossary: what the words after the command word ask for (*State why* wants a reason, *Describe the results* none), one line a phrase, each with a real exam question |
| 🎓 **IB and beyond, your choice** | a switch at the top of every station's Learn tab, *Show IB and beyond the syllabus*: on the first time a pupil opens the lab; turned off, it hides the IB lines and the ideas beyond the IGCSE syllabus, and the lab remembers the choice |
| ✏️ **Typed answers** | hyphens and spaces do not count (*semi-permeable* = *semipermeable*); the right word with another ending or a small spelling slip counts as right, shown in amber with a short note so the pupil puts it right; a word that could be another term is never accepted by its sound |

> [!NOTE]
> **The right answers are stored only as scrambled fingerprints.** The lab can tell a student they are wrong, but its
> questions cannot show what *right* is. The explanations of the multiple-choice options are published with the lab,
> scrambled, for the pupils whose teacher gives them the Accommodation: each sees an explanation after a second wrong try.
> Someone who unscrambles them could learn an answer.

## Where it sits

Behind the [Foundations](https://nlcsbiology.com/foundations-hub/) shelf (Topic 5), one shelf of the
[Biology Hub](https://nlcsbiology.com/biology-hub/) — the front door to every Biology app here. The **← Foundations**
button goes back up. The molecules enzymes act on are in the [Molecules Lab](https://nlcsbiology.com/molecules-lab/), the
digestive enzymes at work in the gut are in the [Digestion Lab](https://nlcsbiology.com/digestion-lab/), and the
[Protein & Enzyme Sim](https://nlcsbiology.com/protein-enzyme-sim/) lets a student build their own.

<details>
<summary><b>Behind the scenes</b> — how this lab works, in plain English</summary>

<br>

**Pictures that tell the truth.** Every enzyme is drawn from a real structure measured by X-ray crystallography, at its
true size beside its substrate. Where the computer draws something that was not measured (a denatured chain has no one
shape; the path of glucokinase between its two measured shapes), the picture says so under its **i**. The sugar chain in
amylase's active site is drawn as starch's glucose rings at the place where acarbose, a medicine shaped like a short
starch chain, sits in the measured enzyme.

**Why the right answers are not in the page.** Each question carries a *scrambled fingerprint* of its answer. When a
student answers, the page scrambles what they did in the same way and compares the two. Scrambling only works one way, so
no fingerprint can say what the right answer is — only *not that one*. The real answers live in one file that is never
published.

**The answers for teachers.** `js/data/answers.lock.json` holds this lab's answers and explanations, **locked** (AES-256
encryption). The lab's pages never load it. Only the Biology Hub's teacher page opens it, when a teacher presses **Show the
answers** on Homework analysis, with a key kept in the labs script's settings and on the author's computer, never in this
repository. Without that key the file cannot be read. How it works, and what it means for a school running its own copy:
the Biology Hub's README, *Teacher mode, and the teacher page*.

**What is shared with the other labs.** The question engine, the marking, the saving, the sign-in, the widgets and the
glossary are kept in one place and copied in whenever a lab is rebuilt, so a fix reaches every lab at once. What belongs
to this lab alone is its content and its pictures.

**Rebuilding it** (only needed if you change the content). One command reads the master file with the answers in it and
writes out the published version with only the fingerprints. It refuses to finish unless every answer still marks
correctly. The `tools/` named here stay on Daniel's computer: they are not in this repository.

```
node tools/build.mjs
```

**The enzymes' structures** come from the Protein Data Bank (wwPDB), whose data are free of all copyright (CC0):

| PDB | What it is | Measured by |
|---|---|---|
| [1SMD](https://www.rcsb.org/structure/1SMD) | human salivary amylase | Ramasubbu, Paloth, Luo, Brayer and Levine (1996) |
| [3DHP](https://www.rcsb.org/structure/3DHP) | human salivary amylase with acarbose in its active site | Ragunath, Manuel, Sait, Kasinathan and Ramasubbu |
| [1DGB](https://www.rcsb.org/structure/1DGB) | human catalase, from red blood cells | Putnam, Arvai, Bourne and Tainer (2000), *J. Mol. Biol.* |
| [1V4T](https://www.rcsb.org/structure/1V4T), [1V4S](https://www.rcsb.org/structure/1V4S) | human glucokinase, open, and closed round glucose | Kamata, Mitsuya, Nishimura, Eiki and Nagata (2004), *Structure* |

The time without an enzyme in station 2 (78 million years for OMP decarboxylase) is from Radzicka and Wolfenden (1995),
*Science* 267: 90–93.

**The map of metabolism** in station 2 is the [Metabolic Metro Map](https://commons.wikimedia.org/wiki/File:Metabolic_Metro_Map.svg)
by Chakazul (Wikimedia Commons, CC BY-SA 4.0), unchanged in `assets/maps/`. The two films that zoom into it and light its
pathways share what they show under the same licence.

Pronunciation: the 🔊 UK and 🔊 US buttons beside the hard words play the Cambridge Dictionary's own recordings from its website (© Cambridge University Press & Assessment; nothing of theirs is stored here), with Wikimedia Commons recordings as the backup.

</details>

Made by **Dr Daniel Mompel Riera** ·
[dmompelriera@nlcsjeju.kr](mailto:dmompelriera@nlcsjeju.kr)

## Licence

| What | Licence |
|---|---|
| **The software** — everything that runs: JavaScript, HTML structure, CSS, build tools | [AGPL-3.0](LICENSE) |
| **The teaching material** — question text, explanations, diagrams and images I made, wherever they are stored | [CC BY-NC-SA 4.0](LICENSE-CONTENT) |

**In plain English.** Use it, change it, run it for your students — free, and you never need to ask. If you change the
software and let anyone else use it, *including over a network*, you have to publish your source under the same licence.
You may not sell the teaching material or use it commercially, and the credit has to stay.

**Not covered:** the protein structures are the Protein Data Bank's (CC0, above); the Metabolic Metro Map is Chakazul's,
under CC BY-SA 4.0 (above), and so are the parts of the two map films that show it.

© 2026 Dr Daniel Mompel Riera. I hold the copyright, so I can grant other terms: if you want to use any of this
commercially, ask me at <dmompelriera@nlcsjeju.kr>.

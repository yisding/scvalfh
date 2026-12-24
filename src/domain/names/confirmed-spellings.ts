/**
 * A player's name as MaxPreps stores it, recased where the school typed it with no case at all.
 *
 * Some coaches enter the roster in all caps (Hollister, 2026-10: "PAIGE PIERSON", "McKAELA DANZE"),
 * and MaxPreps renders it that way on every page, the stats sheet's "P. PIERSON" included. A word
 * is recased when it has at least three letters and every one is a capital, not counting a leading
 * "Mc", which a school that typed "McKAELA" has already cased. Shorter capitals are left alone:
 * "AJ" and "TJ" are names people write that way, as is a suffix like "III".
 * A two-letter word is recased all the same when it is not the name's first word and another word of the
 * name was recased this way (an NCVA club roster, 2026-12: "KATHERINE VU", "Jessy DE CASTRO"): whoever
 * typed a word of the name in capitals typed the short one so too. Alone ("Lillian LE") it is left: nothing
 * in the name says it was shouted.
 *
 * Others type it all in lowercase (Poway, 2026-10: "addie dawson"). That is judged on the whole
 * name, not word by word: a lowercase word inside a cased name is the school's choice ("Anna van
 * der Berg"), but a name with no capital anywhere was never cased. An initial does not count: the
 * stats sheet abbreviates "addie dawson" as "A. dawson", capitalizing the initial itself.
 *
 * A cased name keeps its case, except for a lowercase letter where a capital was almost certainly
 * lost: after a hyphen ("Wright-lopez", "Dylan-marie"), after a leading "O'" or "D'" ("D'angelo")
 * and after a leading "Mc" ("Mcdonald"), each the school capitalizing only the word's first letter.
 * "Mac" is left alone: "Macias" and "Mackenzie" are not "MacIas" and "MacKenzie".
 */

const SHOUTED = /^(Mc)?(\P{Ll}*)$/u;
const ROMAN = /^[IVX]+\.?$/;
const INITIAL = /^\p{Lu}\.?$/u;

/** "o'brien-smith" → "O'Brien-Smith", "mcdonald" → "McDonald". */
function capitalize(lower: string): string {
  return lower
    .replace(/(^|[-'’])(\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}${ch.toUpperCase()}`)
    .replace(/(^|[-'’])Mc(\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}Mc${ch.toUpperCase()}`);
}

/** "Wright-lopez" → "Wright-Lopez", "D'angelo" → "D'Angelo", "Mcdonald" → "McDonald". */
function fixCased(word: string): string {
  return word
    .replace(/-(\p{Ll})/gu, (_, ch: string) => `-${ch.toUpperCase()}`)
    .replace(/(^|-)([OD]['’])(\p{Ll})/gu, (_, lead: string, pre: string, ch: string) => `${lead}${pre}${ch.toUpperCase()}`)
    .replace(/(^|-)Mc(\p{Ll})(?=\p{Ll})/gu, (_, lead: string, ch: string) => `${lead}Mc${ch.toUpperCase()}`);
}

function recaseShouted(word: string): string {
  const m = SHOUTED.exec(word);
  if (!m || ROMAN.test(word) || (m[2].match(/\p{Lu}/gu) ?? []).length < 3) return word;
  const cased = capitalize(m[2].toLowerCase());
  return m[1] ? `Mc${cased}` : cased;
}

const SHORT_SHOUTED = /^\p{Lu}{2}$/u;

/** Whether a word of the name is recased as shouted: "KATHERINE VU", "Jessy DE CASTRO". */
function hasShout(name: string): boolean {
  return name.split(/\s+/).some((w) => recaseShouted(w) !== w);
}

/** "VU" → "Vu", "DE" → "De", in a name that shouts another word; a Roman numeral ("II") is kept. */
function recaseShort(word: string): string {
  return SHORT_SHOUTED.test(word) && !ROMAN.test(word) ? capitalize(word.toLowerCase()) : word;
}

/** No capital anywhere outside a lone initial: "addie dawson", "A. dawson". */
function isUncased(name: string): boolean {
  return !name
    .split(/\s+/)
    .filter((w) => !INITIAL.test(w))
    .some((w) => /\p{Lu}/u.test(w));
}

/**
 * Spellings a person has confirmed that MaxPreps gets wrong, applied after the recasing so a refetch
 * keeps them. Each is a run of whole words as MaxPreps writes them and as the family does, matched in
 * any case (a school that types the roster in capitals sends "OLIVIA VAN DE BRAAK", and the recasing
 * leaves a two-letter word such as "DE" as it is). Where the two sides have the same number of words, a
 * roster row's first and last names are respelled word for word along with its full name; where they do
 * not (two words joined by a hyphen: "Ann Katrin" → "Ann-Katrin"), a first or last name is respelled only
 * when it is the whole run. An entry marked `wholeName` applies only to a name that is exactly its run, never to a
 * longer name holding it ("Jarett P" is not respelled inside a "Jarett P Smith"). An entry whose two sides differ in
 * word count can say which part becomes what (`parts`: "Mary Ann" → "Mary-An" on Mary Ann Nguyen's row only), since
 * its words cannot be paired by position. Curated, never guessed: an entry says who confirmed it.
 */
export const NAME_SPELLINGS: readonly {
  maxpreps: string;
  spelled: string;
  basis: string;
  wholeName?: true;
  parts?: readonly (readonly [from: string, to: string])[];
}[] = [
  {
    maxpreps: 'Van De Braak',
    spelled: 'Van de Braak',
    basis:
      "Olivia Van de Braak (St. Ignatius): the site owner confirmed the lowercase 'de' (2026-11-16), as SCVAL's " +
      '2025-26 all-league list writes it.',
  },
  {
    maxpreps: 'Gretta Jungjohann',
    spelled: 'Greta Jungjohann',
    basis: 'Greta Jungjohann (Stevenson): the site owner confirmed the one-t spelling of her first name (2026-11-16).',
  },
  {
    maxpreps: 'Sophie (mai Lam) Vu',
    spelled: 'Sophie (Mai Lam) Vu',
    basis: "Sophie (Mai Lam) Vu (Saratoga): the site owner confirmed the capital 'Mai' (2026-11-16).",
  },
  {
    maxpreps: 'Van every',
    spelled: 'Van Every',
    basis: "Kiana Van Every (soccer): the site owner confirmed both words of the last name are capitalized (2026-11-25).",
  },
  {
    maxpreps: 'SaynWittgenstein',
    spelled: 'Sayn-Wittgenstein',
    basis: "Ann Katrin Sayn-Wittgenstein (Los Gatos field hockey, 2025-26): the site owner confirmed the hyphen MaxPreps' stat sheet drops (2026-11-25).",
  },
  {
    maxpreps: 'Ann Katrin',
    spelled: 'Ann-Katrin',
    basis: "Ann-Katrin Sayn-Wittgenstein (Los Gatos field hockey, 2025-26): the site owner confirmed the hyphen in her first name too (2026-11-25). No other player in the repository is named Ann Katrin.",
  },
  {
    maxpreps: 'Iris jin',
    spelled: 'Iris Jin',
    basis: "Iris Jin (Saratoga volleyball): SCVAL's 2025-26 all-league list types 'jin' without its capital, which MaxPreps' roster has; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'gigi Giraldiana',
    spelled: 'Gigi Giraldiana',
    basis: "Gigi Giraldiana (North Monterey County soccer): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'kimberly Mauricio',
    spelled: 'Kimberly Mauricio',
    basis: "Kimberly Mauricio (North Monterey County soccer): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Audrey Pin (gamecho)',
    spelled: 'Audrey Pin (Gamecho)',
    basis: "Audrey Pin (Gamecho) (Pacific Grove soccer): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'kriday Ramkumar',
    spelled: 'Kriday Ramkumar',
    basis: "Kriday Ramkumar (MacDonald basketball JV): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'kekobad',
    spelled: 'Kekobad',
    basis: "Karl Kekobad (MacDonald basketball JV): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'De leon',
    spelled: 'De Leon',
    basis: "Lorenz D. De Leon (Rancho San Juan basketball): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'jen Li',
    spelled: 'Jen Li',
    basis: "Jen Li (Saratoga volleyball): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Elizabeth (zibby) Baker',
    spelled: 'Elizabeth (Zibby) Baker',
    basis: "Elizabeth (Zibby) Baker (Point Loma field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Louella (lulu) Guevara',
    spelled: 'Louella (Lulu) Guevara',
    basis: "Louella (Lulu) Guevara (Huntington Beach field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Elizabeth "betty" Bush',
    spelled: 'Elizabeth "Betty" Bush',
    basis: 'Elizabeth "Betty" Bush (Westview field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner\'s request (2026-11-25).',
  },
  {
    maxpreps: 'Camille (cj) Bulatao',
    spelled: 'Camille (CJ) Bulatao',
    basis: "Camille (CJ) Bulatao (Scripps Ranch field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Eleanor (norah) Elder',
    spelled: 'Eleanor (Norah) Elder',
    basis: "Eleanor (Norah) Elder (Archie Williams field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner's request (2026-11-25).",
  },
  {
    maxpreps: 'Decker Alina',
    spelled: 'Alina Decker',
    basis:
      "Alina Decker (Menlo-Atherton soccer): MaxPreps' row has her first and last names the other way round (first name " +
      "'Decker', last name 'Alina'); the M-A Chronicle names her Alina Decker, and the site owner asked for the swap (2026-11-26). " +
      'The pairs apply at once, so her first name becomes Alina and her last name Decker.',
  },
  {
    maxpreps: 'Gklaros-Stavropolous',
    spelled: 'Gklaros-Stavropoulos',
    basis:
      "Melina Gklaros-Stavropoulos (Archbishop Mitty volleyball): MaxPreps' roster and stat sheets spell the second half " +
      "'Stavropolous'; her Prep Dig page and the NCVA's Power League roster write 'Stavropoulos', as her brother Nick's " +
      "Mitty basketball row does, and the site owner confirmed it (2026-11-27).",
  },
  {
    maxpreps: 'Victoria Tuipolotu',
    spelled: 'Victoria Tuipulotu',
    basis:
      "Victoria Tuipulotu (Saint Francis volleyball): MaxPreps' roster writes 'Tuipolotu'; Saint Francis' own Hudl team " +
      "roster and the NCVA's Power League roster write 'Tuipulotu', and the site owner confirmed it (2026-11-27). Her " +
      'row only: the run is her whole name.',
  },
  {
    maxpreps: 'Thas Ettori',
    spelled: 'Thaïs Ettori',
    basis: "Thaïs Ettori (Archbishop Mitty volleyball): MaxPreps drops the 'ï' ('Thas'); her own Hudl profile writes 'Thaïs Ettori' and the NCVA's Vision 16 Gold roster 'Thais Ettori'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Caylee Chinn',
    spelled: 'Caylee Chin',
    basis: "Caylee Chin (Sacred Heart Cathedral volleyball): MaxPreps' roster writes 'Chinn'; her own Hudl profile, the NCVA's SF Tremors 16 roster and MaxPreps' own 2025-26 stat sheet write 'Chin'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Chelsie Chinn',
    spelled: 'Chelsie Chin',
    basis: "Chelsie Chin (Sacred Heart Cathedral volleyball, JV): MaxPreps' JV roster writes 'Chinn'; her own Hudl profile and the NCVA's SF Tremors 15 roster write 'Chin', as for her sister Caylee. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Dhrishti Shan',
    spelled: 'Dhrishti Shah',
    basis: "Dhrishti Shah (Saratoga volleyball, JV): MaxPreps' JV roster writes 'Shan'; Saratoga's own JV roster (shs-athletics.com) and the NCVA's Red Rock 14 roster write 'Shah'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Nethra Lyer',
    spelled: 'Nethra Iyer',
    basis: "Nethra Iyer (Saratoga volleyball, JV): MaxPreps' JV roster writes 'Lyer', a lowercase l for the capital I; Saratoga's own JV roster writes 'Iyer'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Madina Nooray',
    spelled: 'Madina Noorzay',
    basis: "Madina Noorzay (Saratoga volleyball, JV): MaxPreps' JV roster writes 'Nooray'; Saratoga's own JV roster writes 'Noorzay'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Kyraiki Pries',
    spelled: 'Kyriaki Pries',
    basis: "Kyriaki Pries (Leland field hockey, JV): MaxPreps' JV roster writes 'Kyraiki'; Leland's own JV list writes 'Kyriaki', the Greek name. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Bradfrd',
    spelled: 'Bradford',
    basis: "Ella Bradford (Stevenson field hockey): MaxPreps' roster and 2026 stat sheet write 'Bradfrd'; its own 2025-26 stat sheet writes 'Bradford'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the surname alone, which no one else has, so the stat sheet's 'E. Bradfrd' is respelled too.",
  },
  {
    maxpreps: 'Guiliana (GiGi) Borello',
    spelled: 'Giuliana (GiGi) Borello',
    basis: "Giuliana (GiGi) Borello (Valley Christian soccer): MaxPreps' soccer roster transposes two letters ('Guiliana'); the school's own rosters, the 2025-26 all-league list and her field hockey row write 'Giuliana' (data/player-identity.json, 2026-11-22). Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Daisy Regaldo',
    spelled: 'Daisy Regalado',
    basis: "Daisy Regalado (Andrew Hill soccer): MaxPreps' soccer roster writes 'Regaldo'; her volleyball row at the same school writes 'Regalado'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Varun Pannikar',
    spelled: 'Varun Panikkar',
    basis: "Varun Panikkar (Homestead basketball): MaxPreps' roster writes 'Pannikar'; SCVAL's official 2025-26 all-league list writes 'Panikkar'. Corrected at the site owner's request after a sweep for MaxPreps misspellings (2026-11-27); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Jarett P',
    spelled: 'Jarrett Poon',
    // A first name and an initial: anything longer is someone else.
    wholeName: true,
    basis: "Jarrett Poon (Cupertino basketball, career ima170oo9m3cc): MaxPreps lists him by first name and last initial, spelling the first name with one 'r'. His earlier MaxPreps career (novg7cg4jp0o8: Cupertino varsity, class of 2027, 2024-25) and MaxPreps' recap of the January 2025 win over Harker name him Jarrett Poon, and the team's 2026-27 scorebook writes 'Jarrett' for #2. Corrected at the site owner's request (2026-11-28); keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Chleo Tsung',
    spelled: 'Cleo Tsung',
    basis: "Cleo Tsung (Aragon soccer): MaxPreps' roster writes 'Chleo'; her own claimed PrepSoccer page (prepsoccer.com/player/cleo-tsung/, linking Aragon's San Mateo team page) writes 'Cleo', and the site owner confirmed Cleo is correct (2026-12-06). Keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Amelia "mimi" Scatena',
    spelled: 'Amelia "Mimi" Scatena',
    basis: 'Amelia "Mimi" Scatena (Mission Bay field hockey): a word typed without its capital, in an otherwise cased name; capitalized at the site owner\'s request (2026-11-25).',
  },
  {
    maxpreps: "Lilana Klingler",
    spelled: "Liliana Klingler",
    basis: "Liliana Klingler (Mercy Burlingame soccer): MaxPreps' soccer roster drops a letter ('Lilana'); her volleyball roster and stat sheet under the same MaxPreps career, WBAL's 2025-26 all-league list and Mercy's Hudl soccer team page write 'Liliana'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Wardin Schlucther",
    spelled: "Wardin Schluchter",
    basis: "Wardin Schluchter (Pinewood basketball, JV): MaxPreps' JV roster writes 'Schlucther'; its own varsity roster and stat sheet write 'Schluchter' (same #21, grade 10). Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Nascimineto",
    spelled: "Nascimento",
    basis: "Naima Nascimento (Carmel soccer): MaxPreps' soccer roster and stat sheet write 'Nascimineto'; her field hockey roster and stat sheet at the same school write 'Nascimento' (both grade 12). Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the surname alone, which no one else has, so the stat sheet's 'N. Nascimineto' is respelled too.",
  },
  {
    maxpreps: "Mikkel Palateo",
    spelled: "Mikkel Palattao",
    basis: "Mikkel Palattao (King's Academy basketball): MaxPreps' roster writes 'Palateo'; the San Jose Spartans 17U Passport roster and his own verified Passport player record (The King's Academy, class of 2027) write 'Palattao'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Von Klemperer",
    spelled: "von Klemperer",
    basis: "Colette (Coco) von Klemperer (Los Gatos field hockey): MaxPreps capitalizes 'Von'; her own NCSA page ('My name is Colette (Coco) von Klemperer'), Los Gatos' JV list and her club roster write a lowercase 'von'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings.",
  },
  {
    maxpreps: "LIvy Niederjohn",
    spelled: "Livy Niederjohn",
    basis: "Livy Niederjohn (Presentation soccer): a stray capital ('LIvy') in MaxPreps' roster. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Amaya negrette",
    spelled: "Amaya Negrette",
    basis: "Amaya Negrette (El Camino soccer): a word typed without its capital, in an otherwise cased name. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Jaedin MIckens",
    spelled: "Jaedin Mickens",
    basis: "Jaedin Mickens (MacDonald basketball): a stray capital ('MIckens') in MaxPreps' roster; its own 2025-26 stat sheet and his career address write 'Mickens'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Alayna Yee-Huan CHia",
    spelled: "Alayna Yee-Huan Chia",
    basis: "Alayna Yee-Huan Chia (King's Academy volleyball, JV): a stray capital ('CHia') in MaxPreps' JV roster. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Ella MacIas",
    spelled: "Ella Macias",
    basis: "Ella Macias (Los Gatos field hockey): a stray capital ('MacIas') in MaxPreps' roster; Los Gatos' JV list writes 'Macias'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Stclair",
    spelled: "St. Clair",
    basis: "Zuri St. Clair (Helix field hockey): MaxPreps writes 'Stclair'; the school's 2025-26 and 2026-27 rosters write 'StClair' and her SportsRecruits page 'St.Clair'; the site owner confirmed a two-word last name, 'St. Clair' (2026-12-06). Keyed to the surname, which no one else in the repository has, so the roster row's last name is respelled with its full name.",
  },
  {
    maxpreps: "Alejandro Corvarrubias",
    spelled: "Alejandro Covarrubias",
    basis: "Alejandro Covarrubias (Live Oak basketball): MaxPreps' roster and stat sheet write 'Corvarrubias'; the South Bay Reapers 15U Passport roster writes 'Covarrubias'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Shiloh Thorton",
    spelled: "Shiloh Thornton",
    basis: "Shiloh Thornton (Christopher volleyball): MaxPreps' roster and stat sheet write 'Thorton'; her NCSA page writes 'Thornton'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Fiona Schrieber",
    spelled: "Fiona Schreiber",
    basis: "Fiona Schreiber (Chico field hockey): MaxPreps' rosters write 'Schrieber'; her Hudl page writes 'Schreiber' (#13 on both). Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Olivia Freidman",
    spelled: "Olivia Friedman",
    basis: "Olivia Friedman (Lick-Wilmerding field hockey): MaxPreps' roster and stat sheet write 'Freidman'; the school's own roster writes 'Friedman'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "John Balyuot",
    spelled: "John Baluyot",
    basis: "John Baluyot (Oak Grove basketball): MaxPreps' 2026-27 roster writes 'Balyuot'; its own 2025-26 stat sheet writes 'John Baluyot'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Malena Lysand",
    spelled: "Malena Lyssand",
    basis: "Malena Lyssand (Homestead field hockey, JV): MaxPreps' field hockey JV roster writes 'Lysand'; her soccer JV roster and two GotSport club rosters write 'Lyssand'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Carman Bazan",
    spelled: "Carmen Bazan",
    basis: "Carmen Bazan (Presentation soccer): MaxPreps' roster writes 'Carman'; two Force ECNL RL rosters list Carmen Bazan, class of 2028. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Ishanvi Shande",
    spelled: "Ishanvi Shinde",
    basis: "Ishanvi Shinde (Silver Creek soccer): MaxPreps' roster writes 'Shande'; Almaden FC's AFC U15 GA Hudl roster writes 'Shinde' (class of 2030). Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Uriyah Pascsual",
    spelled: "Uriyah Pascual",
    basis: "Uriyah Pascual (Yerba Buena basketball): MaxPreps' roster writes 'Pascsual' (an earlier row of his 'Pacual'), each a slip of 'Pascual'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Sebastian Carattini",
    spelled: "Sebastian-Carattini",
    basis: "Lacey Sebastian-Carattini (Homestead field hockey): MaxPreps drops the hyphen; SCVAL's 2025-26 all-league list writes 'Sebastian-Carattini'. Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the surname, which no one else has, so the roster row's last name is respelled with its full name.",
  },
  {
    maxpreps: "Beatrix Hom",
    spelled: "Beatrice Hom",
    basis: "Beatrice Hom (St. Ignatius field hockey): MaxPreps writes 'Beatrix'; SI's own roster and the 2025-26 all-league list write 'Beatrice', and the site owner confirmed it (2026-12-06). Corrected at the site owner's request after the 2026-12-06 sweep for MaxPreps misspellings; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: 'Mary Ann Nguyen',
    spelled: 'Mary-An Nguyen',
    wholeName: true,
    parts: [['Mary Ann', 'Mary-An']],
    basis:
      "Mary-An Nguyen (Piedmont Hills volleyball): MaxPreps' 2026-27 roster row, filed under a new career, writes 'Mary " +
      "Ann'; her older MaxPreps career page at the school (2025-26, #2) is titled 'Mary-An Nguyen' and the NCVA's 2026 " +
      "Power League roster of Stingray 17 Black lists 'Mary-An Nguyen'. The site owner asked for last season's and her " +
      "club's spelling (2026-12-06). No other player in the repository is named Mary Ann Nguyen.",
  },
  {
    maxpreps: 'Mary An Nguyen',
    spelled: 'Mary-An Nguyen',
    wholeName: true,
    parts: [['Mary An', 'Mary-An']],
    basis:
      "Mary-An Nguyen (Piedmont Hills volleyball, 2025-26): the stat sheet names her from her career page's address " +
      "(mary-an-nguyen), which cannot show the hyphen the page's own title has. The entry above has the rest.",
  },
  {
    maxpreps: "ODonnell",
    spelled: "O'Donnell",
    basis: "Ava O'Donnell (Bella Vista field hockey): MaxPreps' roster and stat sheet drop the apostrophe and keep the capital after it ('ODonnell'). Found by the 2026-12-22 read of every roster; keyed to the surname, which has no other spelling, so the stat sheet's form with an initial is respelled too.",
  },
  {
    maxpreps: "OMahony",
    spelled: "O'Mahony",
    basis: "Charlotte O'Mahony (San Lorenzo Valley volleyball): MaxPreps drops the apostrophe ('OMahony'); her own Hudl profile (hudl.com/profile/27976897) writes \"O'Mahony\". Found by the 2026-12-22 read of every roster; keyed to the surname, which has no other spelling, so the stat sheet's form with an initial is respelled too.",
  },
  {
    maxpreps: "Addison Obrien",
    spelled: "Addison O'Brien",
    wholeName: true,
    parts: [['Obrien', "O'Brien"]],
    basis: "Addison O'Brien (Los Gatos soccer): MaxPreps' roster writes 'Obrien'; the player's own SportsRecruits and Hudl pages and De Anza Force's ECNL roster write \"O'Brien\". Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "FIgueroa",
    spelled: "Figueroa",
    basis: "Karen Figueroa (Cristo Rey San Jose volleyball): a stray capital ('FIgueroa') in MaxPreps' roster and stat sheet. Found by the 2026-12-22 read of every roster; keyed to the surname, which is only ever recased, so the stat sheet's 'K. FIgueroa' is too.",
  },
  {
    maxpreps: "DInora Pacheco",
    spelled: "Dinora Pacheco",
    basis: "Dinora Pacheco (Watsonville volleyball): a stray capital ('DInora') in MaxPreps' roster. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Colette Huyhn",
    spelled: "Colette Huynh",
    basis: "Colette Huynh (Santa Cruz volleyball): MaxPreps' roster writes 'Huyhn'; the Santa Cruz Sentinel's all-SCCAL list of 2026-12-18 writes 'Huynh', the family name. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Ronald Raynor Iii",
    spelled: "Ronald Raynor III",
    basis: "Ronald Raynor III (Balboa basketball, JV): the numeral typed as a word ('Iii') in MaxPreps' JV roster. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Yoselin Garcia~pelayo",
    spelled: "Yoselin Garcia-Pelayo",
    wholeName: true,
    parts: [['Garcia~pelayo', 'Garcia-Pelayo']],
    basis: "Yoselin Garcia-Pelayo (Granite Hills field hockey): MaxPreps' roster writes 'Garcia~pelayo' and the school's own site 'Garcia~Pelayo', a tilde typed for the hyphen of a double last name. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Dalton Beckley, Jr",
    spelled: "Dalton Beckley Jr",
    wholeName: true,
    parts: [['Beckley, Jr', 'Beckley Jr']],
    basis: "Dalton Beckley Jr (Saint Francis basketball): MaxPreps' roster puts a comma before the suffix, as no other roster in the repository does; the player's own Hudl profile (hudl.com/profile/21576768) writes 'Dalton Beckley Jr'. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Ana Faivailo Player #13",
    spelled: "Ana Faivailo",
    wholeName: true,
    parts: [
      ['Ana Faivailo', 'Ana'],
      ['Player #13', 'Faivailo'],
    ],
    basis: "Ana Faivailo (Seaside volleyball): the coach typed the whole name as the first name over a row MaxPreps' stat entry had made for the number, whose last name stayed 'Player #13'; the player's own Hudl profile (hudl.com/profile/29102994, class of 2029, Seaside) is titled 'Ana Faivailo'. Found by the 2026-12-22 read of every roster; keyed to the whole name, so no one else is respelled.",
  },
];

const words = (name: string) => name.split(/\s+/).filter(Boolean);
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Whole words only: not inside a longer word, a hyphenated name or an apostrophe ("Smith-Van De Braak"). */
const wholeWords = (text: string, flags: string) =>
  new RegExp(`(?<![\\p{L}'’-])${escape(text)}(?![\\p{L}'’-])`, flags);

const SPELLINGS = NAME_SPELLINGS.map(({ maxpreps, spelled, wholeName, parts }) => {
  const from = words(maxpreps);
  const to = words(spelled);
  // The entry's own parts; else word for word where the counts agree; otherwise a part is respelled only when it
  // is the whole run.
  const pairs = parts ?? (from.length === to.length ? from.map((w, i) => [w, to[i]] as const) : []);
  const whole = new RegExp(`^${escape(maxpreps)}$`, 'iu');
  return { re: wholeName ? whole : wholeWords(maxpreps, 'giu'), whole, spelled, pairs };
});

function respell(name: string): string {
  return SPELLINGS.reduce((n, { re, spelled }) => n.replace(re, spelled), name);
}

/**
 * A first or last name respelled word for word by every entry its row's full name matched: "Gretta" is
 * "Greta" only on Gretta Jungjohann's row, never on every Gretta's. An entry's word pairs apply in one pass,
 * so an entry that swaps two words ("Decker Alina" → "Alina Decker") swaps them rather than undoing itself.
 */
function respellPart(part: string, fullName: string): string {
  return SPELLINGS.filter(({ re }) => {
    re.lastIndex = 0;
    return re.test(fullName);
  }).reduce((n, { whole, spelled, pairs }) => {
    if (whole.test(n)) return spelled;
    if (pairs.length === 0) return n;
    const to = new Map(pairs.map(([from, word]) => [from.toLowerCase(), word]));
    const any = new RegExp(`(?<![\\p{L}'’-])(?:${pairs.map(([from]) => escape(from)).join('|')})(?![\\p{L}'’-])`, 'giu');
    return n.replace(any, (word) => to.get(word.toLowerCase()) ?? word);
  }, part);
}

/**
 * `shout`: whether the whole name shouts a word (`hasShout`), so its two-letter capitals are recased too; `keepFirst`:
 * whether this text's first word is the name's first, which keeps its two capitals ("AJ SMITH" is "AJ Smith").
 */
function recaseAs(name: string, uncased: boolean, shout = hasShout(name), keepFirst = true): string {
  if (uncased) return name.replace(/\S+/g, capitalize);
  return name.replace(/\S+/g, (w, at: number) => fixCased(shout && !(keepFirst && at === 0) ? recaseShort(recaseShouted(w)) : recaseShouted(w)));
}

/**
 * "PAIGE PIERSON" → "Paige Pierson", "McKAELA" → "McKaela", "O'BRIEN-SMITH" → "O'Brien-Smith",
 * "addie dawson" → "Addie Dawson", "A. dawson" → "A. Dawson", "Wright-lopez" → "Wright-Lopez",
 * "KATHERINE VU" → "Katherine Vu"; then
 * NAME_SPELLINGS ("Olivia Van De Braak" → "Olivia Van de Braak").
 */
export function recaseName(name: string): string {
  return respell(recaseAs(name, isUncased(name)));
}

/** A run of four digits or more, or "n/a", "." and the like: something typed in a name field that is no name. */
const NO_NAME = /^(?:\d{4,}|n\/a|[.\-–—]+)$/i;

/**
 * The row with a first or last name that is no name taken out of it, or the row itself. A school that uploads its
 * list from its student system can put the student's id number where the first name goes (Silver Creek girls
 * volleyball's JV, 2026-12-22: fourteen rows such as "00000000 Smith"); a student id names nobody to a reader and is
 * no business of the site's, so the row goes by its last name alone, as MaxPreps rows with one name do. A coach who
 * knows one name only fills the other with "n/a" (Waldorf Peninsula) or a full stop (Rancho San Juan).
 * One part at most is taken out: a row with nothing else to go by is left as it is.
 */
function withoutNoName<P extends { firstName: string | null; lastName: string | null; fullName: string }>(p: P): P {
  const { firstName, lastName } = p;
  if (firstName === null || lastName === null || p.fullName !== `${firstName} ${lastName}`) return p;
  const [noFirst, noLast] = [NO_NAME.test(firstName), NO_NAME.test(lastName)];
  if (noFirst === noLast) return p;
  return noFirst ? { ...p, firstName: null, fullName: lastName } : { ...p, lastName: null, fullName: firstName };
}

/**
 * A roster row's three name fields, recased on one decision taken from the full name: judged
 * alone, the "de la cruz" of "Anna de la cruz" would look uncased and come back "De La Cruz".
 * One part alone is judged only where it is a single word: "abigail Johnson" is "Abigail Johnson" and
 * "Addie sanford" is "Addie Sanford" (the full name's first or last word with it).
 */
export function recaseNameParts<P extends { firstName: string | null; lastName: string | null; fullName: string }>(
  row: P,
): P {
  const p = withoutNoName(row);
  const uncased = isUncased(p.fullName);
  const shout = hasShout(p.fullName);
  // A first or last name of one word with no capital, on a row whose other name has one ("abigail Johnson", "Addie
  // sanford": NCVA club rosters, 2026-12), was never cased: one word alone is no particle before a name, which is what a
  // lowercase word in a cased name is otherwise taken for ("de la cruz" is kept).
  const lone = (name: string | null) => !uncased && name !== null && /^\p{Ll}[\p{L}'’-]*$/u.test(name) && !/\p{Lu}/u.test(name);
  const [first, last] = [lone(p.firstName) ? capitalize(p.firstName!) : p.firstName, lone(p.lastName) ? capitalize(p.lastName!) : p.lastName];
  // The full name's own copy of the word: its first word for a first name, its last for a last name.
  let full = p.fullName;
  if (first !== p.firstName && full.startsWith(`${p.firstName} `)) full = `${first}${full.slice(p.firstName!.length)}`;
  if (last !== p.lastName && full.endsWith(` ${p.lastName}`)) full = `${full.slice(0, -p.lastName!.length)}${last}`;
  const fullName = recaseAs(full, uncased, shout);
  const part = (name: string | null, keepFirst: boolean) =>
    name === null ? null : respellPart(recaseAs(name, uncased, shout, keepFirst), fullName);
  // A last name's first word is the name's first only on a row with no first name.
  return { ...p, firstName: part(first, true), lastName: part(last, !p.firstName), fullName: respell(fullName) };
}

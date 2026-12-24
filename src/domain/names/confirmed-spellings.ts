/**
 * The spellings a person has confirmed where MaxPreps gets a name wrong, applied after the recasing
 * (src/domain/names/recase-name.ts) so a refetch keeps them. Curated, never guessed: an entry says who confirmed it.
 *
 * An entry is a run of whole words as MaxPreps writes them and as the family does, matched in any case (a school that
 * types the roster in capitals sends "ANN VAN DE SMITH", and the recasing leaves a short word it cannot judge as it
 * is).
 *   - Where the two sides have the same number of words, a roster row's first and last names are respelled word for
 *     word along with its full name.
 *   - Where they do not (two words joined by a hyphen: "Ann Lee" → "Ann-Lee"), a first or last name is respelled only
 *     when it is the whole run, unless `parts` says which part becomes what, since the words cannot be paired by
 *     position.
 *   - `wholeName`: only for a name that is exactly the run, never inside a longer name that holds it.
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
  {
    maxpreps: "Constance Wendt-Fahey Wendt-Fahey",
    spelled: "Constance Wendt-Fahey",
    wholeName: true,
    parts: [['Constance Wendt-Fahey', 'Constance']],
    basis: "Constance Wendt-Fahey (Absolute Volleyball Club, TM2Sign's roster, not MaxPreps'): the club typed the last name in the first-name field too. Read on the live roster 2026-12-24; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "‘Amelia Leha’uli",
    spelled: "Amelia Leha’uli",
    wholeName: true,
    basis: "Amelia Leha’uli (SF Elite Volleyball Club, TM2Sign's roster, not MaxPreps'): a stray opening quote mark before the first name; Archbishop Riordan's 2025-26 lists write it without one. Read on the live roster 2026-12-24; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Adrian Seaborn",
    spelled: "Adrian Seabron",
    wholeName: true,
    basis: "p8eb5d8fd03 (Santa Clara basketball): MaxPreps' roster has two letters of the last name the wrong way round; the school's own player page (schsathletics.com) and the Hudl profile (hudl.com/profile/33172298, on the school's team) both write it as here. Read 2026-12-24; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Antione Lewis",
    spelled: "Antoine Lewis",
    wholeName: true,
    basis: "pe78a4c74e6 (Salinas basketball, JV): MaxPreps' JV roster has two letters of the first name the wrong way round; the school's own player page (salinascowboys.com) and the NCSA page both write it as here. Read 2026-12-24; keyed to the whole name, so no one else is respelled.",
  },
  {
    maxpreps: "Jhaylen Richards",
    spelled: "Jhaylen Richard",
    wholeName: true,
    basis: "p3b4c51bc7d (MacDonald basketball): MaxPreps' basketball roster adds an s to the last name; the school's own list (macdonald.homecampus.com), the Hudl profile (hudl.com/profile/22611193) and MaxPreps' own football roster write it without one. Read 2026-12-24; keyed to the whole name, so no one else is respelled.",
  },
];

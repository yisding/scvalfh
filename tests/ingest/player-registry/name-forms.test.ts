/**
 * Which two spellings are one person's name (src/ingest/player-registry/name-forms.ts): the pairs a club's roster and a
 * school's roster have given one player, and the pairs that are two people however alike they look.
 */

import { describe, expect, it } from 'vitest';

import { isAnotherFormOf } from '../../../src/ingest/player-registry/name-forms';

describe('isAnotherFormOf', () => {
  it('takes a nickname, a short form, a slip of the pen or a middle name, with the same last name', () => {
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Richert')).toBe(true); // nickname table
    expect(isAnotherFormOf('Ben Camhi', 'Benjamin Camhi')).toBe(true); // short form
    expect(isAnotherFormOf('Viviana Pena', 'Vivianna Pena')).toBe(true); // a letter doubled
    expect(isAnotherFormOf('Garren Hardy', 'Gerren Hardy')).toBe(true); // a vowel
    expect(isAnotherFormOf('Ranvijay Abhimanyu Sinha', 'Ranvijay Sinha')).toBe(true); // middle name
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Gklaros-Stavropoulos')).toBe(true);
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Gklaros Stavropoulos')).toBe(true); // a space for the hyphen
    expect(isAnotherFormOf('Bella Jansen-Olliges', 'Isabella Jansen-Olliges')).toBe(true);
    expect(isAnotherFormOf('Aaron (Yaozeng) Huang', 'Yaozeng Huang')).toBe(true); // a second given name in parentheses
    expect(isAnotherFormOf('Mikkel Palateo', 'Mikkel Palattao')).toBe(true); // a surname respelled, the first name the same
    expect(isAnotherFormOf('Yaozeng Huang', 'Aaron (Yaozeng) Huang')).toBe(true);
    expect(isAnotherFormOf('Aaron "Yaozeng" Huang', 'Yaozeng Huang')).toBe(true); // the site's own quotes (src/domain/names/name-parts.ts)
    expect(isAnotherFormOf('Rudy Lopez Jr.', 'Rudy Lopez')).toBe(true); // a generational suffix is not the surname
    expect(isAnotherFormOf('Marquez Gray Jr', 'Marquez Gray')).toBe(true);
    expect(isAnotherFormOf('John Smith III', 'John Smith')).toBe(true);
    expect(isAnotherFormOf('Mikkel Palateo Jr.', 'Mikkel Palattao')).toBe(true); // a surname respelled, the suffix aside
    expect(isAnotherFormOf('Stella Broshear', 'Regina Stella Broshear')).toBe(true); // the middle name she goes by (2026-12-13)
    expect(isAnotherFormOf('Regina Stella Broshear', 'Stella Broshear')).toBe(true);
    expect(isAnotherFormOf('Marlenne Monge', 'Marlenne Monge Caceres')).toBe(true); // a second surname left out (2026-12-13)
    expect(isAnotherFormOf('Brie Eisenberg', 'Gabrielle Eisenberg')).toBe(true); // nickname table
    expect(isAnotherFormOf('Julia Koksheneva', 'Iuliia Koksheneva')).toBe(true); // one name, two alphabets' spellings
    // The owner's word, 2026-12-13: three forms the table learned.
    expect(isAnotherFormOf('Eve Dixon', 'Genevieve Dixon')).toBe(true);
    expect(isAnotherFormOf('Bella Herrera', 'Issabella Herrera')).toBe(true);
    expect(isAnotherFormOf('Devin Caditan', 'Devynn Caditan')).toBe(true);
  });

  it('refuses another last name, and first names that are only alike', () => {
    // A hyphenated surname is one word: no second surname left out, no middle name gone by.
    expect(isAnotherFormOf('Sam Smith-Jones', 'Sam Smith')).toBe(false);
    // ... save a pair judged one player by name (ONE_PLAYER_NAMES, 2026-12-14), either way round.
    expect(isAnotherFormOf('Della Daniels', 'Della Daniels-Rienecker')).toBe(true);
    expect(isAnotherFormOf('Kamille Young', 'Millie Young')).toBe(true);
    expect(isAnotherFormOf('Genevieve Casamento', 'Vivi Casamento')).toBe(true);
    expect(isAnotherFormOf('Luella Larochelle-Tran', 'Luella LaRochelle')).toBe(true); // the owner's word, 2026-12-14
    expect(isAnotherFormOf('Catarina Brione', 'Catarina Brione de Oliveira')).toBe(true);
    expect(isAnotherFormOf('Luella Larochelle-Smith', 'Luella LaRochelle')).toBe(false); // the pair, not the shape
    expect(isAnotherFormOf('Gabi Basterra', 'Gabriela Basterra Ronda')).toBe(true); // 2026-12-22
    expect(isAnotherFormOf('Gabi Herrera', 'Gabriela Herrera Ronda')).toBe(false);
    // The school and club rows of one volleyball player each (2026-12-24), either way round, and never the shape alone.
    const joined: Array<[string, string]> = [
      ['Emie Aiken', 'Emerson Aiken'],
      ['Lulu Farwell', 'Lyndon Farwell'],
      ['Jessica Zhu', 'Jiayin Zhu'],
      ['Drea Chung', 'Andrea Chung'],
      ['Ella Cabalu', 'Elyse Cabalu'],
      ['Ella Schaumkel', 'Alliel Schaumkel'],
      ['Mymy Lapuz', 'Mileena Lapuz'],
      ['Jasi Lemoge', 'Jaslynn Lemoge'],
      ['Ana S Garcia Cruz', 'Ana Sofia Garcia-Cruz'],
      ['Dani Friend', 'Jordana Friend'],
      ['Allie Lai', 'Alessandra Lai'],
      ['Lauren Parubrub', 'Lauren Thompson-Parubrub'],
      ['Gigi Castaillac', 'Gabrielle Castaillac'],
      ['Gabi Tight', 'Gabriela Tight'],
      ['Mady Reed', 'Madison Reed'],
      ['Lillian Phung', 'Lily Phung'],
    ];
    for (const [school, club] of joined) {
      expect(isAnotherFormOf(school, club), school).toBe(true);
      expect(isAnotherFormOf(club, school), club).toBe(true);
    }
    expect(isAnotherFormOf('Jessica Chung', 'Jiayin Chung')).toBe(false);
    expect(isAnotherFormOf('Lauren Tight', 'Lauren Thompson-Tight')).toBe(false);
    expect(isAnotherFormOf('Della Daniels', 'Della Smith-Rienecker')).toBe(false);
    expect(isAnotherFormOf('Catie Hubbard', 'Catherine Hubbard')).toBe(true); // a short form (src/domain/names/nicknames.ts)
    expect(isAnotherFormOf('Rosa Ana-Lopez', 'Ana Lopez')).toBe(false);
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Rickert')).toBe(false);
    expect(isAnotherFormOf('Gigi Richert', 'Gina Richert')).toBe(false);
    expect(isAnotherFormOf('Olivia Chen', 'Alicia Chen')).toBe(false);
    expect(isAnotherFormOf('Rylan Wong', 'Dylan Wong')).toBe(false);
    expect(isAnotherFormOf('Hayden Smith', 'Jaylen Smith')).toBe(false);
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Papas-Stavropoulos')).toBe(false); // a hyphenated surname is whole
    expect(isAnotherFormOf('Nick Gklaros-Stavropoulos', 'Nicky Stavropoulos')).toBe(false);
    expect(isAnotherFormOf('Al Smith', 'Alexandra Smith')).toBe(false); // a short form of two letters is not one
    expect(isAnotherFormOf('Gigi Richert', 'Giuliana Rickert')).toBe(false); // a respelled surname needs the same first name
    expect(isAnotherFormOf('Mikkel Palateo', 'Mikkel Palmer')).toBe(false); // three letters apart is another surname
    expect(isAnotherFormOf('Ana Li', 'Ana Lu')).toBe(false); // a short surname is never respelled
    expect(isAnotherFormOf('Sam O-Martin', 'Sam Marton')).toBe(false); // a compound surname is compared whole
    expect(isAnotherFormOf('Sam Marton', 'Sam O-Martin')).toBe(false);
    expect(isAnotherFormOf('Aaron (Yaozeng) Huang', 'Kevin Huang')).toBe(false); // neither given name
    expect(isAnotherFormOf('Stella Broshear', 'Regina Estella Broshear')).toBe(false); // a middle name gone by is the same word
    expect(isAnotherFormOf('Stella Broshear', 'Regina Stella Marie Broshear')).toBe(false); // and the one word between
    expect(isAnotherFormOf('Marlenne Monge', 'Marlene Monge Caceres')).toBe(false); // a second surname needs the same first name
    expect(isAnotherFormOf('Rudy Lopez Jr.', 'Randy Lopez')).toBe(false); // the suffix aside, still another first name
    expect(isAnotherFormOf('John Smith Jr.', 'John Smith Sr.')).toBe(false); // two generations are two people
    expect(isAnotherFormOf('John Smith II', 'John Smith III')).toBe(false);
    expect(isAnotherFormOf('Ann Jr', 'Ann Smith')).toBe(false); // a lone last word is the surname, whatever it reads
    expect(isAnotherFormOf('Aaron Huang (Yaozeng)', 'Yaozeng Huang')).toBe(false); // only straight after the first name
    expect(isAnotherFormOf('Aaron (GK) Huang', 'Gk Huang')).toBe(false); // a note is not a name
  });
});

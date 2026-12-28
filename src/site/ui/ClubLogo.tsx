import { type ClubLogoSize, clubLogoFile } from '../../domain/clubs/club-logos';
import { ghostInitials } from './GhostMonogram';

/**
 * A club's logo (DESIGN §80): its own file from public/club-logos/, drawn as a school's is (TeamMonogram.tsx), or
 * the same grey square as GhostMonogram's with one letter for a club without one, so that the names of a list line up.
 *
 * One letter, because two can spell a word ("No" for NorCal Impact). A school's square never has one: beside a result a
 * lone "W" or "L" reads as a result, so this one is for lists that show none. The stylesheet writes it (`data-letter`,
 * app/globals.css), which keeps it out of the row's text: "Find a club" searches that.
 *
 * `logo` is the slug the files are named by, which src/store/tournaments/club-logos.ts gives, or null. A page's header and an
 * open row of /rankings have no such square: they leave the logo out where there is none.
 *
 * The alt is empty, because the club's name is beside it. Only a list's are lazy: a header's is on the first screen.
 */
export interface ClubLogoProps {
  logo: string | null;
  /** The club's name, for the letter. */
  name: string;
  size?: ClubLogoSize;
}

export function ClubLogo({ logo, name, size = 32 }: ClubLogoProps) {
  if (logo === null) {
    const [letter] = ghostInitials(name);
    return <span className="sx-monogram" style={{ width: size, height: size, fontSize: size / 2 }} data-letter={letter} aria-hidden="true" />;
  }
  return (
    // A static, pre-sized square from public/: next/image would add a loader and markup for nothing.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="sx-monogram"
      src={clubLogoFile(logo, size)}
      srcSet={`${clubLogoFile(logo, size * 2)} 2x`}
      width={size}
      height={size}
      alt=""
      loading={size === 32 ? 'lazy' : undefined}
    />
  );
}

export default ClubLogo;

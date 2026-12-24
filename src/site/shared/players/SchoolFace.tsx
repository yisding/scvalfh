import TeamMonogram from '../../ui/TeamMonogram';

/** The link around a school in a player's entry (each caller writes the `<Link>`, so its href is in its own file). */
export const SCHOOL_LINK = 'sx-teamlink inline-flex min-h-7 items-center gap-2 text-ink pointer-coarse:min-h-11';

/** A player's school in an entry: its logo and name, inside the link to the team's roster. */
export function SchoolFace({ school }: { school: { name: string; slug: string } }) {
  return (
    <>
      <TeamMonogram team={school} size={24} />{' '}
      <span>
        {school.name}
        <span className="sr-only"> roster</span>
      </span>
    </>
  );
}

import { DIVISION_LABEL } from '../../../domain/college-rating/divisions';
import type { CollegeTeam } from '../../../domain/college-rating/rankings-schema';
import { RowFrame, StandingsTable } from '../tournaments/rankings/RowFrame';
import { COLLEGES, LABEL, VIEWS, type PageColleges } from './college-view';
import { recordLine } from './college-notes';

/** A sentence whose divisions' names stay on one line each: a line may end after the hyphen of 'D-II'. */
const whole = (text: string) => text.split(/(D-I+)/).map((part, i) => (i % 2 === 1 ? <span key={i} className="whitespace-nowrap">{part}</span> : part));

/**
 * One team of /college-rankings (DESIGN §83), as the server writes it: its Overall row, which opens on
 * where it stands among all teams and in its division, its record and its rating. It links to nothing: this site has no
 * pages of college teams.
 */
export function CollegeRow({ team, index, page, season }: { team: CollegeTeam; index: number; page: PageColleges; season: number }) {
  const entry = page.clubs[index]!;
  const [stand, more] = COLLEGES.standing(entry, VIEWS[0], page);
  const { last, division } = team;
  return (
    <RowFrame index={index} page={page} kind={COLLEGES}>
      <p className="sx-rk-st">
        <b>{stand}</b> <span>{more}</span>
      </p>
      <StandingsTable
        head="Among"
        views={['overall', division]}
        label={LABEL}
        standings={entry.views}
        // A place in another division last season is not one in this.
        lastHead={String(season - 1)}
        last={last ? { overall: last.overall, ...(last.division === division && { [division]: last.rank }) } : {}}
      />
      <p>
        {whole(`${recordLine(team, { season, complete: page.complete })}${last && last.division !== division ? ` It was in ${DIVISION_LABEL[last.division]} in ${season - 1}.` : ''}`)}
      </p>
    </RowFrame>
  );
}

export default CollegeRow;

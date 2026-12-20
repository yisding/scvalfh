import { EN_DASH, ordinal, signedGd } from '../../lib/format';
import type { NitqPreviousDivision, NitqPreviousFile } from '../../lib/festival/nitq-previous';
import ExternalLink from '../ui/ExternalLink';
import SectionHeader from '../ui/SectionHeader';

/**
 * "Last weekend" on the /nitq hub (DESIGN §49.7; owner ask, 2026-12-20: "add the previous week's results to the
 * page"): the qualifier played the weekend before, from data/field-hockey/nitq-previous.json. Per age group: the 12
 * teams USA Field Hockey's list sent to the NIT, the crossovers that decided them, and the pool tables (folded). Its
 * teams are not this event's, so nothing links to a team page; the age group's TourneyMachine page has the rest.
 */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'Sat Dec 12' from '2026-12-12'. */
export function dayWords(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** 'Dec 12–13'. */
function dates(start: string, end: string): string {
  const [, sm, sd] = start.split('-').map(Number);
  const [, , ed] = end.split('-').map(Number);
  return start === end ? `${MONTHS[sm! - 1]} ${sd}` : `${MONTHS[sm! - 1]} ${sd}${EN_DASH}${ed}`;
}

export const PREVIOUS_ANCHOR = 'last-weekend';

export function NitqPrevious({ file }: { file: NitqPreviousFile }) {
  return (
    <section aria-labelledby={PREVIOUS_ANCHOR} className="sx-section">
      <SectionHeader
        id={PREVIOUS_ANCHOR}
        kicker={`Last weekend: ${file.place.replace(/,.*$/, '')}`}
        meta={`${file.place} · ${dates(file.start, file.end)}`}
        action={{ href: file.resultsUrl, label: 'TourneyMachine', external: true }}
      />
      <p className="mt-0 mb-3 max-w-prose text-body text-ink-2">
        The qualifier at {file.venue}, {file.place}, played in the same format: six pools a day, then crossovers. Its
        qualified teams are from{' '}
        <ExternalLink href={file.qualifiedUrl} arrow={false}>
          USA Field Hockey’s list
        </ExternalLink>
        ; its scores from TourneyMachine.
      </p>
      {file.divisions.map((d) => (
        <PreviousDivision key={d.slug} d={d} />
      ))}
    </section>
  );
}

function PreviousDivision({ d }: { d: NitqPreviousDivision }) {
  const qualified = new Set(d.qualified.map((q) => q.team));
  return (
    <div className="mt-4" id={`${PREVIOUS_ANCHOR}-${d.slug}`}>
      <SectionHeader strip kicker={d.name} meta={dayWords(d.date)} action={{ href: d.resultsUrl, label: 'All games', external: true }} />
      <h4 className="mt-3 mb-1 text-cell font-semibold text-ink">Qualified for the NIT ({d.qualified.length})</h4>
      <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-0.5 p-0 text-cell text-ink">
        {d.qualified.map((q) => (
          <li key={q.team}>{q.team}</li>
        ))}
      </ul>
      <h4 className="mt-3 mb-1 text-cell font-semibold text-ink">Crossovers</h4>
      <ul className="m-0 list-none p-0 text-cell">
        {d.crossovers.map((c) => (
          <li key={c.number} className="border-t border-hairline py-1.5 first:border-t-0">
            <p className="m-0 min-w-0 text-ink">
              <Side name={c.sides[0].team} won={c.winner === 0} qualified={qualified.has(c.sides[0].team)} />{' '}
              <span className="sx-num">
                {c.score[0]}
                {EN_DASH}
                {c.score[1]}
              </span>{' '}
              <Side name={c.sides[1].team} won={c.winner === 1} qualified={qualified.has(c.sides[1].team)} />
            </p>{' '}
            <p className="m-0 text-ink-2">
              {ordinal(c.sides[0].place)} v {ordinal(c.sides[1].place)} crossover · {c.sides[0].pool} v {c.sides[1].pool} · {c.number}
            </p>
          </li>
        ))}
      </ul>
      <details className="mt-2">
        <summary className="sx-action cursor-pointer">Pool tables</summary>
        <div className="sx-tablewrap mt-1">
          <table className="sx-table">
            <caption className="sr-only">{d.name} pool tables, in TourneyMachine’s order</caption>
            <thead>
              <tr>
                <th scope="col" className="sx-col-team">
                  Team
                </th>
                <th scope="col">W</th>
                <th scope="col">L</th>
                <th scope="col">T</th>
                <th scope="col">GD</th>
                <th scope="col" className="sx-col-key">
                  Pts
                </th>
              </tr>
            </thead>
            {d.pools.map((p) => (
              <tbody key={p.name}>
                <tr>
                  <th scope="colgroup" colSpan={6} className="text-left text-ink-2">
                    {p.name}
                  </th>
                </tr>
                {p.rows.map((r) => (
                  <tr key={r.team}>
                    <th scope="row" className="sx-col-team font-normal">
                      {r.team}
                    </th>
                    <td className="sx-num">{r.w}</td>
                    <td className="sx-num">{r.l}</td>
                    <td className="sx-num">{r.t}</td>
                    <td className="sx-num">{signedGd(r.gd)}</td>
                    <td className="sx-num sx-col-key">{r.pts}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </details>
    </div>
  );
}

/** A crossover side: bold when it won, with a "Q" (its title spelled out) when it qualified. */
function Side({ name, won, qualified }: { name: string; won: boolean; qualified: boolean }) {
  return (
    <span className={won ? 'font-semibold' : undefined}>
      {name}
      {qualified ? (
        <>
          {' '}
          <abbr title="Qualified for the NIT" className="font-semibold text-win-ink no-underline">
            Q
          </abbr>
        </>
      ) : null}
    </span>
  );
}

export default NitqPrevious;

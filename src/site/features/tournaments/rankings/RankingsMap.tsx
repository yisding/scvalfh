import { EM_DASH } from '../../../../core/words';
import type { RankingView } from '../../../../domain/club-rating/rankings-schema';
import { tallyWords } from './map-headline';
import { EVERYWHERE } from './map-words';
import type { PageRankings } from './rankings-view';

/**
 * The map on /rankings' band (DESIGN §78): the states and the south of Canada (§79), a dot for every club whose town or
 * area is known, and the shell of what the browser's code adds (rankings-map.ts): the numbers, the words over the map, and
 * the count beside each state. Without JavaScript it is the land with every club on it, the top ten larger, and a ring for
 * a waiting club and for a joint squad's second town.
 *
 * Both drawings are hidden from a screen reader: the list, the state select and the counts say everything they show. The
 * states' shapes are a file of their own (public/maps/us-states.svg), drawn by reference, so that they are neither in the
 * page twice nor in the Worker, and take their colours from the page's tokens. The first drawing's viewBox and its place
 * in app/globals.css are the frame the browser's code starts from, so nothing moves when it does.
 */
const VIEW: RankingView = 'overall';

/** Maine to Virginia, north to south: the states whose own shapes hold too many clubs to read, in the open water. */
const ATLANTIC = ['ME', 'NH', 'VT', 'MA', 'RI', 'CT', 'NY', 'NJ', 'PA', 'DE', 'MD', 'VA'] as const;
/** Those of them there is room for on a phone. */
const PHONE: ReadonlySet<string> = new Set(['MA', 'CT', 'NY', 'NJ', 'PA', 'MD', 'VA']);

const TOP = 10;

export function RankingsMap({ page }: { page: PageRankings }) {
  const { clubs, states } = page;
  const homes = new Set(clubs.map((c) => c.state));
  const ranked = (state: string) => clubs.filter((c) => c.state === state && c.views[VIEW]).length;
  return (
    <div className="sx-rk-stage sx-print-hide" data-rk="stage">
      <svg className="sx-rk-map" data-rk="map" viewBox="8 -24 954 624" aria-hidden="true">
        <g data-rk="geo">
          {Object.keys(states).map((code) => (
            <use key={code} data-s={code} href={`/maps/us-states.svg#${code}`} className={homes.has(code) ? 'has' : undefined} />
          ))}
        </g>
        <g data-rk="dots">
          {/* The best club last, so that its dot is on top. */}
          {clubs
            .flatMap((c, i) => {
              if (!c.at) return [];
              const r = (c.views[VIEW]?.rank ?? Infinity) <= TOP ? 6 : 3.5;
              return [
                <circle key={c.slug} data-i={i} cx={c.at[0]} cy={c.at[1]} r={r} className={c.last ? 'open' : undefined} />,
                ...(c.also ?? []).map(({ name, at: [x, y] }) => <circle key={`${c.slug} ${name}`} data-also={i} cx={x} cy={y} r={3.5} className="open" />),
              ];
            })
            .reverse()}
        </g>
      </svg>
      <svg className="sx-rk-over sx-js-only" data-rk="over" aria-hidden="true">
        <g data-rk="lines" />
        <g data-rk="marks" />
        <g data-rk="names" />
      </svg>
      <div className="sx-rk-say sx-js-only" data-rk="say">
        <button type="button" className="sx-rk-back" data-rk="back" hidden>
          <svg width="8" height="12" viewBox="0 0 8 12" aria-hidden="true">
            <path d="M7 1 2 6l5 5" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          {EVERYWHERE}
        </button>
        <p className="sx-rk-big" data-rk="big" />
        <p className="sx-rk-hint" data-rk="hint" />
      </div>
      <div className="sx-rk-tally sx-js-only" data-rk="tally" role="group" aria-label="States">
        {[...ATLANTIC, 'CA'].flatMap((code) => {
          const n = ranked(code);
          return [
            ' ',
            <button key={code} type="button" data-s={code} data-phone={PHONE.has(code) ? '' : undefined}>
              <span className="sx-rk-code">{code}</span> <span className="sx-rk-full">{states[code]!.name}</span>
              <span className="sr-only" data-n="">
                {tallyWords(n)}
              </span>{' '}
              <span data-t="" aria-hidden="true">
                {n > 0 ? `0/${n}` : EM_DASH}
              </span>
              <i />
            </button>,
          ];
        })}
      </div>
    </div>
  );
}

export default RankingsMap;

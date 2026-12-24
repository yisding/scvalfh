import Link from 'next/link';

import { HAS_NATIONAL_CLUBS } from '../../../catalog/sports/features';
import { CLUB_LIST_TITLE } from '../../shared/clubs/club-list-title';

/**
 * The last line of /commits, /clubs and /recruiting: how what the page lists is gathered, on /about. In field hockey's
 * build the clubs are under another tab row (DESIGN §75.3), so the line also links them from the other two pages, and
 * those two from them.
 */
export interface RecruitingFootProps {
  current: 'commits' | 'clubs' | 'recruiting';
  /** '/about#clubs-matched'. */
  about: string;
  /** 'How players are matched'. */
  label: string;
}

const CLUBS = [{ href: '/clubs', label: CLUB_LIST_TITLE }];
const RECRUITING = [
  { href: '/commits', label: 'College commitments' },
  { href: '/recruiting', label: 'Recruiting by school' },
];

export function RecruitingFoot({ current, about, label }: RecruitingFootProps) {
  const others = !HAS_NATIONAL_CLUBS ? [] : current === 'clubs' ? RECRUITING : CLUBS;
  return (
    <ul className="sx-linkrow mt-6">
      {[...others, { href: about, label }].map((link) => (
        <li key={link.href}>
          <Link href={link.href} prefetch={false} className="sx-action">
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default RecruitingFoot;

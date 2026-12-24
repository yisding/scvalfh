import Link from 'next/link';

/**
 * A club's name at a live event, linked to its one page (model/event-model.ts clubHref), or plain text for a club made
 * from a team name, which has none.
 */
export function ClubName({ club, className }: { club: { name: string; href: string | null }; className?: string }) {
  if (club.href === null) return <span className={className}>{club.name}</span>;
  return (
    <Link href={club.href} prefetch={false} className={className}>
      {club.name}
    </Link>
  );
}

export default ClubName;

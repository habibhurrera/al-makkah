/**
 * Single source of truth for site navigation.
 *
 * Sub-categories are query parameters on one page rather than separate routes:
 * /buy?type=house and /buy?type=plot are the same marketplace with a different
 * filter, which keeps one property engine behind all of it.
 */
export type NavChild = { label: string; href: string };
export type NavItem = { label: string; href: string; children?: NavChild[] };

export const NAV_ITEMS: NavItem[] = [
  {
    label: 'Buy',
    href: '/buy',
    children: [
      { label: 'Houses', href: '/buy?type=house' },
      { label: 'Plots', href: '/buy?type=plot' },
      { label: 'Flats', href: '/buy?type=flat' },
      { label: 'Commercial', href: '/buy?type=commercial' },
    ],
  },
  {
    label: 'Rent',
    href: '/rent',
    children: [
      { label: 'Houses', href: '/rent?type=house' },
      { label: 'Bungalows', href: '/rent?type=bungalow' },
      { label: 'Flats', href: '/rent?type=flat' },
      { label: 'Portions', href: '/rent?type=portion' },
    ],
  },
  { label: 'Sell', href: '/sell' },
  { label: 'Contact', href: '/contact' },
];

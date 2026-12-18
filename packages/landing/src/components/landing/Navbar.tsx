'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FC, MouseEventHandler } from 'react';
import {
  PiArticle,
  PiFootball,
  PiGithubLogo,
  PiLinkSimple,
  PiTrophy
} from 'react-icons/pi';
import type { IconType } from 'react-icons';
import ThemeToggle from '@/components/landing/ThemeToggle';

export type NavIcon = 'football' | 'article' | 'trophy';

const NAV_ICONS: Record<NavIcon, IconType> = {
  football: PiFootball,
  article: PiArticle,
  trophy: PiTrophy
};

export interface NavLink {
  label: string;
  href: string;
  icon?: NavIcon;
}

export interface NavGroup {
  label: string;
  items: NavLink[];
}

interface NavbarProps {
  logoSrc?: string;
  links: NavLink[];
  groups?: NavGroup[];
  githubUrl: string;
}

const NAV_LINK =
  'text-base-content/60 hover:text-primary px-3 py-2 text-sm font-semibold transition-colors';

const NavItemLink: FC<{
  link: NavLink;
  className?: string;
  onClick?: MouseEventHandler;
}> = ({ link, className, onClick }) => {
  const Icon = link.icon ? NAV_ICONS[link.icon] : undefined;
  const content = Icon ? (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="h-4 w-4" aria-hidden="true" />
      {link.label}
    </span>
  ) : (
    link.label
  );
  return link.href.startsWith('/') ? (
    <Link href={link.href} className={className} onClick={onClick}>
      {content}
    </Link>
  ) : (
    <a href={link.href} className={className} onClick={onClick}>
      {content}
    </a>
  );
};

const Dropdown: FC<{
  group: NavGroup;
  open: boolean;
  onToggle: () => void;
  onNavigate: () => void;
}> = ({ group, open, onToggle, onNavigate }) => (
  <div className="relative">
    <button
      type="button"
      aria-expanded={open}
      aria-haspopup="true"
      onClick={onToggle}
      className={`${NAV_LINK} inline-flex items-center gap-1`}
    >
      {group.label}
      <span aria-hidden="true" className="text-xs">
        {open ? '▴' : '▾'}
      </span>
    </button>
    {open && (
      <ul className="border-base-content/10 bg-base-100 absolute top-full left-0 z-50 mt-1 min-w-40 rounded-xl border p-1 shadow-lg">
        {group.items.map((item) => (
          <li key={item.href}>
            <NavItemLink
              link={item}
              onClick={onNavigate}
              className="text-base-content/70 hover:bg-base-200 hover:text-primary block rounded-lg px-3 py-2 text-sm font-semibold transition-colors"
            />
          </li>
        ))}
      </ul>
    )}
  </div>
);

const Navbar: FC<NavbarProps> = ({
  logoSrc,
  links,
  groups = [],
  githubUrl
}) => {
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const close = () => setOpenMenu(null);

  return (
    <header className="border-base-content/10 bg-base-100/90 sticky top-0 z-50 border-b backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-5">
        <Link href="/" className="flex items-center gap-2.5">
          {logoSrc && (
            // eslint-disable-next-line @next/next/no-img-element -- static SVG/PNG asset
            <img
              src={logoSrc}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8"
            />
          )}
        </Link>
        <nav className="ml-auto hidden items-center gap-1 md:flex">
          {groups.map((group) => (
            <Dropdown
              key={group.label}
              group={group}
              open={openMenu === group.label}
              onToggle={() =>
                setOpenMenu(openMenu === group.label ? null : group.label)
              }
              onNavigate={close}
            />
          ))}
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            className={NAV_LINK}
          >
            GitHub
          </a>
          {links.map((link) => (
            <NavItemLink key={link.href} link={link} className={NAV_LINK} />
          ))}
          <ThemeToggle className="btn btn-ghost btn-sm btn-square ml-1" />
        </nav>
        <ThemeToggle className="btn btn-ghost btn-sm btn-square ml-auto md:hidden" />
        <nav
          className="flex items-center gap-0.5 md:hidden"
          aria-label="Mobile"
        >
          <a
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            title="GitHub"
            className="btn btn-ghost btn-sm btn-square"
          >
            <PiGithubLogo className="h-4 w-4" aria-hidden="true" />
          </a>
          {links.map((link) => {
            const Icon = (link.icon && NAV_ICONS[link.icon]) ?? PiLinkSimple;
            const cls =
              'btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-primary';
            const icon = <Icon className="h-4 w-4" aria-hidden="true" />;
            return link.href.startsWith('/') ? (
              <Link
                key={link.href}
                href={link.href}
                aria-label={link.label}
                title={link.label}
                className={cls}
              >
                {icon}
              </Link>
            ) : (
              <a
                key={link.href}
                href={link.href}
                aria-label={link.label}
                title={link.label}
                className={cls}
              >
                {icon}
              </a>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

Navbar.displayName = 'Navbar';

export default Navbar;

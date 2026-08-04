import { NavLink } from "react-router-dom";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { to: "/", label: "Chat", end: true },
  { to: "/search", label: "Busca semântica", end: false },
  { to: "/compare", label: "Comparar", end: false },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-10 border-b border-ink-200 bg-ink-50/80 backdrop-blur dark:border-ink-800 dark:bg-ink-950/80">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-lg font-semibold tracking-tight text-ink-900 dark:text-ink-50">
            CodeHub
          </span>
        </div>

        <nav className="flex items-center gap-1 rounded-lg border border-ink-200 bg-white/40 p-1 dark:border-ink-800 dark:bg-ink-900/40">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-brand-500/15 text-brand-600 dark:text-brand-300"
                    : "text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <ThemeToggle />
      </div>
    </header>
  );
}

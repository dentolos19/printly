import { Link } from "@tanstack/react-router";

const groups = [
  {
    title: "Products",
    links: [
      { label: "Catalog", to: "/", hash: "products" },
      { label: "Bulk Orders", to: "/", hash: "bulk" },
      { label: "Design Studio", to: "/designer/new" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Community", to: "/community" },
      { label: "Contact", to: "/", hash: "contact" },
    ],
  },
];

const linkStyle =
  "inline-flex min-h-6 items-center text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline pointer-coarse:min-h-11";

export function Footer() {
  return (
    <footer className="border-t bg-muted/50">
      <div className="mx-auto max-w-7xl px-4 pt-12 pb-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-10 sm:grid-cols-[2fr_1fr_1fr]">
          <div className="col-span-2 flex flex-col gap-3 sm:col-span-1">
            <div className="flex items-center gap-2">
              <img alt="" className="size-7" height={28} src="/icon.png" width={28} />
              <span className="text-xl font-extrabold tracking-tight">Printly</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Custom apparel and merchandise, printed with your own designs.
            </p>
          </div>
          {groups.map((group) => (
            <nav aria-label={group.title} className="flex flex-col gap-3" key={group.title}>
              <h2 className="text-sm font-semibold">{group.title}</h2>
              <ul className="flex flex-col gap-2 pointer-coarse:gap-0">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link className={linkStyle} hash={link.hash} to={link.to}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t pt-6 text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} Dennise Catolos</p>
          <div className="flex gap-6">
            <a className={linkStyle} href="https://dennise.me/privacy">
              Privacy Policy
            </a>
            <a className={linkStyle} href="https://dennise.me/terms">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

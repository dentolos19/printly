import { Link } from "@tanstack/react-router";
import { Image } from "@unpic/react";

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/50 pt-20 pb-10">
      <div className="container mx-auto px-6 lg:px-12">
        <div className="mb-16 grid grid-cols-1 gap-12 sm:grid-cols-3 lg:gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-2">
              <Image alt="Printly Logo" height={32} src={"/icon.png"} width={32} />
              <h2 className="text-2xl font-bold tracking-tighter">Printly</h2>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Empowering brands through high-quality custom apparel.
            </p>
          </div>

          {[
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
          ].map((group) => (
            <div className="space-y-6 md:pl-10 lg:pl-0" key={group.title}>
              <h3 className="text-xs font-bold tracking-widest text-foreground uppercase">{group.title}</h3>
              <ul className="space-y-4">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      className="text-sm text-muted-foreground transition-colors hover:text-primary"
                      hash={link.hash}
                      to={link.to}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-border pt-8 text-sm text-muted-foreground md:flex-row">
          <p>&copy; {new Date().getFullYear()} Dennise Catolos</p>
          <div className="flex gap-8">
            <a className="transition-colors hover:text-primary" href="https://dennise.me/privacy">
              Privacy Policy
            </a>
            <a className="transition-colors hover:text-primary" href="https://dennise.me/terms">
              Terms of Service
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

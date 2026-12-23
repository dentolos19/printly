import { Link } from "@tanstack/react-router";
import { MenuIcon } from "lucide-react";

import { CartButton } from "#/components/cart-button";
import { Button } from "#/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { LoggedIn, LoggedOut } from "#/lib/providers/auth";

const links = [
  { hash: "products", label: "Products", to: "/" },
  { hash: "bulk", label: "Bulk Orders", to: "/" },
  { label: "Community", to: "/community" },
  { hash: "contact", label: "Contact", to: "/" },
];

/** The header of the pages outside the signed-in areas. It is 4rem tall and sticks to the top. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-16 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-full max-w-7xl items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Link
          className="-ml-1 flex items-center gap-2 rounded-md px-1 py-1.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          to="/"
        >
          <img alt="" className="size-7" height={28} src="/icon.png" width={28} />
          <span className="text-xl font-extrabold tracking-tight max-[22rem]:sr-only">Printly</span>
        </Link>

        <nav aria-label="Site" className="ml-6 hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Button asChild className="text-muted-foreground" key={link.label} variant="ghost">
              <Link hash={link.hash} to={link.to}>
                {link.label}
              </Link>
            </Button>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <CartButton />
          <LoggedIn>
            <Button asChild className="px-4">
              <Link to="/dashboard">Dashboard</Link>
            </Button>
          </LoggedIn>
          <LoggedOut>
            <Button asChild className="px-4">
              <Link to="/auth">Sign In</Link>
            </Button>
          </LoggedOut>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button aria-label="Open Menu" className="md:hidden" size="icon" variant="outline">
                <MenuIcon />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuGroup>
                {links.map((link) => (
                  <DropdownMenuItem asChild key={link.label}>
                    <Link hash={link.hash} to={link.to}>
                      {link.label}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

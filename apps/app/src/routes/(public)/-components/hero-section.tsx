import { Link } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import { Button } from "#/components/ui/button";
import { useAuth } from "#/lib/providers/auth";

export function HeroSection() {
  const { tokens } = useAuth();

  return (
    <section className="relative bg-secondary">
      <div className="mx-auto flex max-w-7xl flex-col justify-center gap-6 px-4 py-14 sm:px-6 md:py-20 lg:min-h-[min(42rem,calc(100dvh-4rem-var(--concept-notice-height)))] lg:px-8">
        <div className="flex max-w-xl animate-in flex-col gap-6 duration-500 ease-out fade-in slide-in-from-bottom-3 lg:max-w-[calc(50%-3rem)]">
          <h1 className="text-5xl font-extrabold tracking-tight text-balance sm:text-6xl xl:text-7xl">
            Your Brand, <em>Perfectly</em> Printed.
          </h1>
          <p className="text-lg leading-relaxed text-pretty text-muted-foreground md:text-xl">
            Create your artwork, place it on a 3D model of a shirt, hoodie, or mug, and order the print.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild className="h-12 rounded-full px-6 text-base has-data-[icon=inline-end]:pr-5">
              <Link to={tokens ? "/dashboard" : "/auth"}>
                Start Designing
                <ArrowRightIcon data-icon="inline-end" />
              </Link>
            </Button>
            <Button asChild className="h-12 rounded-full px-6 text-base" variant="outline">
              <Link hash="products" to="/">
                Explore Catalog
              </Link>
            </Button>
          </div>
        </div>
      </div>
      <img
        alt="A print studio with folded shirts on a workbench beside a heat press."
        className="aspect-4/3 w-full object-cover sm:aspect-video lg:absolute lg:inset-y-0 lg:right-0 lg:aspect-auto lg:h-full lg:w-1/2"
        fetchPriority="high"
        height={1024}
        src="/assets/hero.png"
        width={1024}
      />
    </section>
  );
}

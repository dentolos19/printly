import { BoxIcon, PaletteIcon, TruckIcon } from "lucide-react";

const features = [
  {
    icon: PaletteIcon,
    title: "Design",
    description: "Draw on a canvas with layers, shapes, and text, or upload artwork you already have.",
  },
  {
    icon: BoxIcon,
    title: "Preview in 3D",
    description: "Place the design on a product model and turn it around to check every side.",
  },
  {
    icon: TruckIcon,
    title: "Order Prints",
    description: "Pick a size and color, check out, and follow the order until it is delivered.",
  },
];

export function FeaturesSection() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8">
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">From Idea to Print</h2>
      <div className="mt-10 grid gap-8 md:grid-cols-3 md:gap-12">
        {features.map((feature) => (
          <div className="flex gap-4 md:flex-col" key={feature.title}>
            <feature.icon aria-hidden className="size-7 shrink-0 text-link" strokeWidth={1.75} />
            <div className="flex flex-col gap-1.5">
              <h3 className="text-lg font-semibold">{feature.title}</h3>
              <p className="leading-relaxed text-pretty text-muted-foreground">{feature.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

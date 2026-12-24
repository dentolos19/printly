import { ProductsSection } from "./products-section";

export function ProductsListSection() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 md:py-24 lg:px-8" id="products">
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Products</h2>
      <p className="mt-3 mb-10 text-lg text-muted-foreground">Choose a base, then add your own print to it.</p>
      <ProductsSection />
    </section>
  );
}

import { createFileRoute } from "@tanstack/react-router";

import { SiteHeader } from "#/components/site-header";
import { homeHead } from "#/lib/seo";
import { BulkOrderSection } from "#/routes/(public)/-components/bulk-order-section";
import { ContactSection } from "#/routes/(public)/-components/contact-section";
import { FeaturesSection } from "#/routes/(public)/-components/features-section";
import { Footer } from "#/routes/(public)/-components/footer";
import { HeroSection } from "#/routes/(public)/-components/hero-section";
import { ProductsListSection } from "#/routes/(public)/-components/products-list-section";

export const Route = createFileRoute("/(public)/")({
  component: HomePage,
  head: homeHead,
});

function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="[view-transition-name:content]">
        <HeroSection />
        <FeaturesSection />
        <ProductsListSection />
        <BulkOrderSection />
        <ContactSection />
      </main>
      <Footer />
    </>
  );
}

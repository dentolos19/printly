import { Package } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "#/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "#/components/ui/empty";
import { useServer } from "#/lib/providers/server";
import type { ProductResponse } from "#/lib/server/product";
import { ProductModal } from "#/routes/(public)/-components/product-modal";

import { ProductCard } from "./product-card";
import { ProductsSkeleton } from "./products-skeleton";

export function ProductsSection() {
  const server = useServer();
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductResponse | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // Only fetch active products
        const data = await server.api.product.getProducts(true);
        setProducts(data);
      } catch (error) {
        console.error("Failed to fetch products:", error);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [server]);

  const handleProductClick = (product: ProductResponse) => {
    setSelectedProduct(product);
    setModalOpen(true);
  };

  const displayedProducts = showAll ? products : products.slice(0, 4);

  return (
    <>
      {loading ? (
        <ProductsSkeleton />
      ) : products.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Package />
            </EmptyMedia>
            <EmptyTitle>{failed ? "Products Did Not Load" : "No Products Yet"}</EmptyTitle>
            <EmptyDescription>
              {failed ? "Check your connection, then reload the page." : "There is nothing in the catalog right now."}
            </EmptyDescription>
          </EmptyHeader>
          {failed && (
            <EmptyContent>
              <Button onClick={() => window.location.reload()} variant="outline">
                Reload Page
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} onClick={() => handleProductClick(product)} product={product} />
            ))}
          </div>
          {products.length > 4 && (
            <div className="mt-10 flex justify-center">
              <Button className="px-4" onClick={() => setShowAll(!showAll)} size="lg" variant="outline">
                {showAll ? "Show Less" : `Show All Products (${products.length})`}
              </Button>
            </div>
          )}
        </>
      )}

      <ProductModal onOpenChange={setModalOpen} open={modalOpen} product={selectedProduct} />
    </>
  );
}

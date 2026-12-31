import { notFound } from "next/navigation";
import Link from "next/link";
import { db } from "@/db";
import { getCustomerSession } from "@/lib/auth";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import ProductCard from "@/components/ProductCard";
import ProductDetailClient from "./ProductDetailClient";
import ReviewForm from "@/components/ReviewForm";
import { sanitizeDescription } from "@/lib/sanitize-description";
import { getBoolSetting } from "@/lib/site-settings";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await db.query.products.findFirst({ where: (p, { eq }) => eq(p.slug, slug) });
  if (!product) return {};
  return {
    title: product.name,
    description: `${product.name} at ₹${product.price.toLocaleString("en-IN")}. Delivery across India, prepaid only.`,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const customerId = await getCustomerSession();

  const product = await db.query.products.findFirst({
    where: (p, { eq }) => eq(p.slug, slug),
    with: { images: true, sizes: true, colors: true, category: true },
  });

  if (!product) notFound();

  const reviews = await db.query.reviews.findMany({
    where: (r, { eq, and }) => and(eq(r.productId, product.id), eq(r.status, "APPROVED")),
    with: { media: { orderBy: (m, { asc }) => [asc(m.sortOrder)] } },
    orderBy: (r, { desc }) => [desc(r.createdAt)],
  });
  const avgRating = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;

  let wishlisted = false;
  if (customerId) {
    const w = await db.query.wishlistItems.findFirst({
      where: (w, { eq, and }) => and(eq(w.customerId, customerId), eq(w.productId, product.id)),
    });
    wishlisted = !!w;
  }

  const showLowStockLabel = await getBoolSetting("show_low_stock_label");

  let hasExistingReview = false;
  if (customerId) {
    const existing = await db.query.reviews.findFirst({
      where: (r, { eq, and }) => and(eq(r.customerId, customerId), eq(r.productId, product.id)),
    });
    hasExistingReview = !!existing;
  }

  const related = await db.query.products.findMany({
    where: (p, { eq, and, ne }) => and(eq(p.categoryId, product.categoryId), ne(p.id, product.id), eq(p.isActive, true)),
    with: { images: true, sizes: true, colors: true, category: true },
    limit: 4,
  });

  let relatedWishlisted = new Set<string>();
  if (customerId && related.length) {
    const rows = await db.query.wishlistItems.findMany({ where: (w, { eq }) => eq(w.customerId, customerId) });
    relatedWishlisted = new Set(rows.map((r) => r.productId));
  }

  return (
    <>
      <SiteHeader />
      <div className="container">
        <div className="breadcrumb" style={{ marginTop: 22 }}>
          <Link href="/">Home</Link> / <Link href={`/shop?cat=${product.category.parent}`}>{product.category.parent}</Link> / <span>{product.name}</span>
        </div>
      </div>

      <div className="container">
        {/* Cleaned here rather than in the client component: this runs on the
            server, so descriptions already sitting in the database are covered
            too, and no sanitiser has to ship to the browser. */}
        <ProductDetailClient
          product={{ ...product, description: sanitizeDescription(product.description) }}
          isLoggedIn={!!customerId}
          wishlisted={wishlisted}
          showLowStockLabel={showLowStockLabel}
        />
      </div>

      {reviews.length > 0 && (
        <div className="container">
          <div className="reviews-section" style={{ maxWidth: 700 }}>
            <div className="review-summary">
              <span className="avg">{avgRating.toFixed(1)}</span>
              <div>
                <div className="stars">{"★".repeat(Math.round(avgRating))}{"☆".repeat(5 - Math.round(avgRating))}</div>
                <div style={{ fontSize: 12.5, color: "var(--sage)" }}>{reviews.length} review{reviews.length !== 1 ? "s" : ""}</div>
              </div>
            </div>
            {reviews.map((r) => {
              const photos = r.media.filter((m) => m.kind === "photo");
              const video = r.media.find((m) => m.kind === "video");
              const audio = r.media.find((m) => m.kind === "audio");
              return (
                <div key={r.id} className="review-card">
                  <span className="who">{r.customerName}</span>
                  {r.verifiedPurchase && <span className="verified">Verified Purchase</span>}
                  <div className="stars" style={{ marginTop: 6 }}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                  {r.title && <div className="title">{r.title}</div>}
                  <div className="body-text">{r.body}</div>
                  {(photos.length > 0 || video || audio) && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                      {photos.map((p) => (
                        <img key={p.id} src={`/api/images/${p.assetId}`} alt="Review photo" style={{ width: 80, height: 80, objectFit: "cover", borderRadius: 6, border: "1px solid var(--line)" }} />
                      ))}
                      {video && <video src={`/api/images/${video.assetId}`} controls preload="metadata" style={{ maxWidth: 180, maxHeight: 120, borderRadius: 6 }} />}
                      {audio && <audio src={`/api/images/${audio.assetId}`} controls preload="metadata" style={{ height: 36 }} />}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="container">
        <div style={{ maxWidth: 700 }}>
          <ReviewForm
            productId={product.id}
            isLoggedIn={!!customerId}
            hasExistingReview={hasExistingReview}
          />
        </div>
      </div>

      {related.length > 0 && (
        <section className="section" style={{ background: "var(--sand)" }}>
          <div className="container">
            <div className="section-head">
              <div className="eyebrow">You may also love</div>
              <h2>Complete the Look</h2>
            </div>
            <div className="product-grid">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} isLoggedIn={!!customerId} wishlisted={relatedWishlisted.has(p.id)} />
              ))}
            </div>
          </div>
        </section>
      )}

      <SiteFooter />
    </>
  );
}

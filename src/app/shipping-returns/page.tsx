import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import { formatINR } from "@/lib/format";
import { FREE_SHIP_THRESHOLD } from "@/lib/order-pricing";
import { POLICY_LINE, STANDARD_SHIPPING_FEE } from "@/lib/shipping";
import { SITE } from "@/lib/site-config";

export const metadata = {
  title: "Shipping and returns",
  description: "Delivery across India, 3-day returns and 7-day size exchange.",
};

export default function ShippingReturnsPage() {
  return (
    <>
      <SiteHeader />
      <div className="page-hero container">
        <div className="eyebrow">Good to know</div>
        <h1>Shipping &amp; Returns</h1>
      </div>

      <section className="section" style={{ paddingTop: 10 }}>
        <div className="container" style={{ maxWidth: 760, margin: "0 auto" }}>
          <div className="contact-card">
            <h4>Shipping &amp; Delivery</h4>
            <p style={{ fontStyle: "italic", color: "var(--olive)", marginBottom: 12 }}>
              Wherever you are in India, URVI comes to you.
            </p>
            <p>
              We deliver across India, bringing your carefully chosen pieces from our studio to your doorstep,
              wherever you are.
            </p>
            <p>
              Delivery is <strong>free on orders of {formatINR(FREE_SHIP_THRESHOLD)} and above</strong>. On orders
              below {formatINR(FREE_SHIP_THRESHOLD)}, a standard delivery charge of{" "}
              <strong>{formatINR(STANDARD_SHIPPING_FEE)}</strong> applies — it covers packaging and shipping
              anywhere in India.
            </p>
            <p>
              Once your order is confirmed, most pieces are carefully packed and dispatched within 2–3 business
              days. Delivery typically takes 5–8 business days from dispatch, depending on your location.
            </p>
            <p>
              Every URVI order is packed with care, because we believe the experience should begin before you
              open the box.
            </p>
            <p style={{ fontWeight: 600, color: "var(--olive)", marginTop: 12 }}>
              Order. Unbox. Wear it with confidence.
            </p>
          </div>
          <div className="contact-card">
            <h4>Exchanges &amp; Returns</h4>
            <p style={{ fontWeight: 600 }}>{POLICY_LINE}</p>
            <p>
              You can return a piece within 3 days of delivery, provided it is unworn, unwashed, and with tags
              intact.
            </p>
            <p>
              Since every piece is sourced in small batches, we offer size exchanges within 7 days of delivery,
              subject to the piece being unworn, unwashed, and with tags intact. Reach out to us on WhatsApp with
              your order number and we&apos;ll take it from there — we handle every exchange personally.
            </p>
          </div>
          <div className="contact-card" id="cancellations">
            <h4>Cancellations &amp; Refunds</h4>
            <p>
              <strong>Before dispatch:</strong> message us on WhatsApp or email with your order number and we will
              cancel it and refund you in full. Nothing has left the studio, so there is nothing to work around.
            </p>
            <p>
              <strong>After dispatch:</strong> we cannot cancel a parcel that is already on its way, but if a piece
              does not fit, the returns and size exchange terms above apply.
            </p>
            <p>
              <strong>If we cancel:</strong> occasionally a size sells out between your order and our packing it. We
              will tell you the same day and refund you in full, or hold the piece for the next batch if you prefer.
            </p>
            <p>
              <strong>How a refund reaches you:</strong> back to the same card, UPI or bank account you paid from —
              we cannot send it anywhere else. We start the refund within 2 business days of agreeing it, and your
              bank usually takes a further 5–7 business days to show it. Delivery charges are refunded too where the
              cancellation was ours.
            </p>
          </div>
          <div className="contact-card">
            <h4>Order Issues</h4>
            <p>
              If anything arrives damaged or not as described, message us within 48 hours of delivery with photos
              and we&apos;ll make it right — a replacement, exchange, or refund, whichever suits you best.
            </p>
            <a href={`https://wa.me/${SITE.whatsappNumber}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-small" style={{ marginTop: 10 }}>
              Chat on WhatsApp
            </a>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}

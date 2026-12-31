import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import CheckoutClient from "./CheckoutClient";
import { getCustomerSession } from "@/lib/auth";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";

export const metadata = {
  title: "Checkout",
  description: "Pay securely by UPI or card. Delivery across India.",
};

export default async function CheckoutPage() {
  const customerId = await getCustomerSession();
  // An account is no longer required up front — a logged-out visitor can
  // continue as a guest (CheckoutClient shows that choice below). Choosing
  // to login/register instead still returns here via ?next=/checkout, same
  // as before.
  const customer = customerId ? await db.query.customers.findFirst({ where: eq(schema.customers.id, customerId) }) : null;
  const razorpayKeyId = process.env.RAZORPAY_KEY_ID || "";

  return (
    <>
      <SiteHeader active="Cart" />
      <div className="page-hero container">
        <div className="eyebrow">Step 2 of 2</div>
        <h1>Checkout</h1>
      </div>
      <div className="container">
        <CheckoutClient
          loggedIn={Boolean(customerId)}
          prefill={customer ? { name: customer.name, email: customer.email, phone: customer.phone || "" } : null}
          razorpayConfigured={Boolean(razorpayKeyId)}
        />
      </div>
      <SiteFooter />
    </>
  );
}

import PublicPageIntro from "@/components/PublicPageIntro";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "FAQ for Home Appliance Group Buys",
  description:
    "Frequently asked questions about SamaSama group buys in Singapore, including deposits, refunds, warranties, delivery timelines, and appliance compatibility.",
  alternates: {
    canonical: "/faq",
  },
  openGraph: {
    title: "SamaSama FAQ",
    description:
      "Answers about SamaSama group buys, deposits, warranties, and Singapore delivery.",
    url: "/faq",
  },
};

const faqs = [
  {
    question: "Does registering interest place an order?",
    answer: "No. Registration is free and helps us choose what to bring in. If we open a batch, you can see the confirmed details and decide whether to order."
  },
  {
    question: "How is the batch price decided?",
    answer: "Each batch lists its price tiers. We count the units with verified deposits, then confirm the final batch price when the batch closes. Reaching the minimum lets our team approve the batch."
  },
  {
    question: "What happens to my deposit if the batch cannot proceed?",
    answer: "If the batch misses its minimum, we refund your deposit to your original payment method within 10 business days of confirming the batch will not proceed. If capacity is unavailable after you pay, we will contact you and refund your deposit to your original payment method."
  },
  {
    question: "What if I change my mind?",
    answer: "Email hello@samasama.sg with your order code before the batch closes. We review cancellation requests individually and refund approved requests within 10 business days of approval. Once the batch has closed and procurement has started, deposits are generally non-refundable."
  },
  {
    question: "When do I pay the balance?",
    answer: "For self-collection, pay at the desk. For Singapore delivery, we email the final balance request once the delivery charge is confirmed. We verify the funds before releasing your order."
  },
  {
    question: "Do these appliances come with a warranty?",
    answer: "Warranty and replacement terms are stated on each product or batch page before the batch opens. We clarify who is responsible for support, what is covered, and how dead-on-arrival or replacement cases will be handled."
  },
  {
    question: "Will the plug work in Singapore?",
    answer: "Electrical suitability is checked as part of our review, including voltage, frequency and plug configuration. For products that need specific Singapore approvals or marks, we handle those requirements separately and show the relevant information where applicable."
  },
  {
    question: "How long does delivery take?",
    answer: "Each batch has its own estimated timeline, which we share before ordering opens. If that estimate changes, we will update buyers by email."
  }
];

export default function FAQPage() {
  return (
    <div style={{ background: "white", minHeight: "100vh", paddingBottom: "var(--space-4xl)" }}>
      <PublicPageIntro eyebrow="A little clarity" title="Frequently Asked Questions">
        <p>Find out how interest registration, deposits, pricing and delivery work.</p>
      </PublicPageIntro>

      <section className="section">
        <div className="container-site">
          <div className="public-faq-list">
            {faqs.map((faq, index) => (
              <article key={index} className="public-faq-item">
                <h2>
                  {faq.question}
                </h2>
                <p style={{ margin: 0, color: "var(--color-primary-muted)" }}>
                  {faq.answer}
                </p>
              </article>
            ))}

            <article className="public-faq-item">
              <h2>
                How does SamaSama decide what is worth recommending?
              </h2>
              <p style={{ margin: 0, color: "var(--color-primary-muted)" }}>
                We use the SamaSama Standard to review suppliers, claims,
                samples, Singapore requirements, production quality and
                after-sales support.{" "}
                <Link href="/the-samasama-standard" style={{ color: "var(--color-primary)", fontWeight: 600 }}>
                  Read how the Standard works.
                </Link>
              </p>
            </article>
          </div>

          <div className="public-support-card">
            <h2>Still have questions?</h2>
            <p style={{ marginBottom: "2rem" }}>Email hello@samasama.sg and our team will help.</p>
            <a href="mailto:hello@samasama.sg" className="btn btn-primary">
              Email us
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}

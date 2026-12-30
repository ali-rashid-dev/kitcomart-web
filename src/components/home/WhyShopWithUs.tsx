import {
  Truck,
  CircleDollarSign,
  ShieldCheck,
  MousePointerClick,
  LockKeyhole,
  LayoutGrid,
  Tag,
  HeartHandshake,
  RotateCcw,
} from "lucide-react";
import { SectionHeader } from "./SectionHeader";

const benefits = [
  { icon: Truck, title: "Fast Delivery", text: "Get your favorite products delivered quickly to your doorstep." },
  { icon: CircleDollarSign, title: "Affordable Prices", text: "Shop more while spending less." },
  { icon: ShieldCheck, title: "Quality Products", text: "Enjoy reliable products at competitive prices." },
  { icon: MousePointerClick, title: "Easy Online Shopping", text: "Browse, order, and shop anytime, anywhere." },
  { icon: LockKeyhole, title: "Secure Payments", text: "Enjoy safe and convenient payment options." },
  { icon: LayoutGrid, title: "Wide Product Range", text: "Everything you need, all in one place." },
  { icon: Tag, title: "Exclusive Discounts", text: "Save more with special deals and offers." },
  { icon: HeartHandshake, title: "Customer Satisfaction", text: "Your happiness is our priority." },
  { icon: RotateCcw, title: "Easy Returns", text: "Shop with confidence and peace of mind." },
];

export function WhyShopWithUs() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-16">
      <SectionHeader title="Why shop with us?" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {benefits.map((b) => (
          <div
            key={b.title}
            className="rounded-2xl border border-border bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-card)]"
          >
            <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
              <b.icon className="size-5" />
            </span>
            <h3 className="mt-3 font-display text-base text-foreground">{b.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{b.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

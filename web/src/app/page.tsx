import Link from "next/link";
import { Mayu } from "@/components/Mayu";
import { Icon } from "@/components/Icon";
import { publicCatalog } from "@skillsetu/content/public";

const units = publicCatalog.units;
const steps = [
  ["Pick a goal", "Career, business, freelance or curiosity. You get a 5-minute daily plan."],
  ["Do the work", "Write a 30-character ad, order a funnel, and fix a real-looking Instagram post."],
  ["Keep the streak", "XP, hearts and a weekly league. Every lesson, badge and certificate is free."],
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-16 pt-6">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3 text-primary no-underline">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-light shadow-[0_3px_0_#A9DCE6]">
            <Icon name="feather" size={28} />
          </span>
          <span>
            <span className="block text-xl font-black leading-none">SkillSetu</span>
            <span className="mt-1 block text-[11px] font-extrabold uppercase tracking-[1.4px] text-muted">by SES Academy</span>
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-extrabold text-ink md:flex">
          <a href="#path">The path</a>
          <a href="#practice">Practice</a>
          <a href="#free">Free forever</a>
          <a href="/m">Phone app</a>
        </nav>
        <Link href="/learn" className="btn !w-auto !px-5 !py-3 !text-sm">
          Start learning
        </Link>
      </header>

      <section className="mt-12 grid items-center gap-10 md:grid-cols-[1.1fr_.9fr]">
        <div>
          <p className="text-sm font-black uppercase tracking-[1.5px] text-primary">Digital marketing · free for every learner</p>
          <h1 className="mt-3 text-4xl font-black leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Learn <span className="text-primary">digital marketing</span> in 5 minutes a day.
          </h1>
          <p className="mt-4 max-w-xl text-lg font-bold leading-relaxed text-muted">
            Bite-sized lessons, real client briefs and daily streaks. Built by SES Academy for students, job seekers and shop owners across India. No subscription, no hearts for sale, no paywall on certificates.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link href="/learn" className="btn green !w-auto px-6 text-center">
              Get started
            </Link>
            <a href="#path" className="btn ghost !w-auto px-6 text-center">
              See the 6 units
            </a>
          </div>
          <dl className="mt-8 grid grid-cols-3 gap-3 max-w-lg">
            {[
              ["26", "lessons"],
              ["6", "exercise types"],
              ["₹0", "forever"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border-2 border-line bg-white px-3 py-3 shadow-[0_4px_0_#E1E9EB]">
                <dt className="text-2xl font-black text-primary">{value}</dt>
                <dd className="text-xs font-extrabold uppercase tracking-wide text-muted">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative mx-auto w-full max-w-sm rounded-[36px] border-[10px] border-[#0F2A33] bg-white px-6 py-8 text-center shadow-[0_30px_60px_rgba(10,60,80,.2)]">
          <div className="mascot-bounce">
            <Mayu mood="cheer" size={200} />
          </div>
          <p className="mt-2 text-lg font-black text-ink">Name your companion.</p>
          <p className="mt-1 text-sm font-bold text-muted">A peacock egg grows with your course. You choose the name, and a missed day is never held against you.</p>
        </div>
      </section>

      <section id="path" className="mt-20">
        <h2 className="text-3xl font-black">A path you can finish on the bus home</h2>
        <p className="mt-2 max-w-2xl font-bold text-muted">Six units, from the marketing funnel to GA4. The first lesson teaches CTR, conversion rate, AIDA, a bad Instagram caption, a Google Ads headline and an SEO title.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {units.map((unit, index) => (
            <article key={unit.id} className="rounded-2xl p-4 text-white shadow-[0_4px_0_rgba(0,0,0,.12)]" style={{ background: unit.color }}>
              <div className="text-xs font-black uppercase tracking-[1px] opacity-80">Unit {index + 1}</div>
              <h3 className="mt-1 text-xl font-black">{unit.title}</h3>
              <p className="mt-1 text-sm font-bold opacity-90">{unit.desc}</p>
              <p className="mt-3 text-xs font-extrabold">{unit.lessons.length} lessons</p>
            </article>
          ))}
        </div>
      </section>

      <section id="practice" className="mt-16 grid gap-4 md:grid-cols-3">
        {steps.map(([title, body], index) => (
          <article key={title} className="rounded-3xl border-2 border-line bg-white p-5 shadow-[0_4px_0_#E1E9EB]">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary-light font-black text-primary">{index + 1}</div>
            <h3 className="mt-3 text-xl font-black">{title}</h3>
            <p className="mt-2 font-bold text-muted">{body}</p>
          </article>
        ))}
      </section>

      <section id="free" className="mt-16 rounded-[28px] bg-primary px-6 py-8 text-white shadow-[0_6px_0_#0B5A70] md:px-10">
        <div className="grid items-center gap-6 md:grid-cols-[auto_1fr_auto]">
          <Mayu mood="happy" size={120} />
          <div>
            <h2 className="text-3xl font-black">Completely free. Hearts included.</h2>
            <p className="mt-2 max-w-xl font-bold text-primary-light">
              A wrong answer costs a heart. You earn them back by reviewing mistakes, waiting, or taking a free refill. Nothing in SkillSetu is for sale: not streaks, not certificates, not unlimited hearts.
            </p>
          </div>
          <Link href="/learn" className="btn !bg-white !text-primary !shadow-[0_4px_0_rgba(0,0,0,.15)] !w-auto px-6 text-center">
            Open the app
          </Link>
        </div>
      </section>

      <section className="mt-16">
        <h2 className="text-2xl font-black">More skills, same bridge</h2>
        <p className="mt-2 font-bold text-muted">Digital marketing is the first content pack. The lesson engine is skill-agnostic, so the next packs drop in without a new app.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {publicCatalog.skills.map((skill) => (
            <span key={skill.id} className="rounded-full border-2 border-line bg-white px-4 py-2 text-sm font-extrabold">
              {skill.name}
              {skill.active ? " · live" : " · coming soon"}
            </span>
          ))}
        </div>
      </section>

      <footer className="mt-16 border-t-2 border-line pt-6 text-sm font-bold text-muted">
        SkillSetu by SES Academy · Free forever: no subscriptions, no ads, no paywalls.
        {" "}
        <a href="/m" className="font-extrabold text-primary">Phone app</a>
      </footer>
    </div>
  );
}

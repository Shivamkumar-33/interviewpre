import Link from "next/link";
import Brand from "./_components/brand";
import ThemeToggle from "./_components/theme-toggle";
import Workflow from "./_components/workflow";

export default function Home() {
  return (
    <div id="top">
      <a className="skip-link" href="#main">Skip to content</a>

      <header className="sticky top-0 z-40 bg-background border-b border-border">
        <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin h-16 flex items-center justify-between gap-gutter-md">
          <Brand />

          <nav className="hidden md:flex items-center gap-gutter-xl" aria-label="Primary navigation">
            <a href="#features" className="font-sans text-label-lg text-on-surface-secondary hover:text-on-background transition-colors duration-150">Features</a>
            <a href="#how-it-works" className="font-sans text-label-lg text-on-surface-secondary hover:text-on-background transition-colors duration-150">How It Works</a>
          </nav>

          <div className="flex items-center gap-gutter-sm">
            <ThemeToggle />

            <Link href="/login" className="inline-flex items-center justify-center px-gutter-md py-gutter-sm bg-primary hover:bg-primary-hover text-on-primary rounded font-sans text-label-lg transition-colors duration-150">
              <span>Sign in</span>
            </Link>
          </div>
        </div>
      </header>

      <main id="main">

        <section className="arch-grid-bg border-b border-border">
          <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-section-sm lg:py-section-lg">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">

              <div className="lg:col-span-7 flex flex-col items-start gap-gutter-lg">
                <span className="font-mono text-mono-md uppercase text-on-surface-muted">
                  THE INTELLIGENT STUDY WORKSPACE
                </span>
                <h1 className="font-display text-display-xl-mobile lg:text-display-xl text-on-background text-balance">
                  Learn with purpose.<br />
                  <span className="inline-block bg-primary text-on-primary px-gutter-sm py-gutter-xs mt-gutter-xs rounded-sm">Master your craft.</span>
                </h1>
                <p className="font-sans text-body-lg text-on-surface-secondary max-w-prose text-pretty">
                  Prepare for real interviews, practice technical concepts and improve with intelligent AI-powered feedback.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                  <a href="#showcase" className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-primary hover:bg-primary-hover text-on-primary rounded font-sans text-label-lg transition-colors duration-150">
                    <span>Try the demo ↗</span>
                  </a>
                  <a href="#features" className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm bg-surface hover:bg-surface-hover text-on-surface border border-border rounded font-sans text-label-lg transition-colors duration-150">
                    <span>Explore Workspace</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="bg-surface border border-border rounded-md overflow-hidden">

                  <div className="px-gutter-md py-gutter-sm bg-sidebar border-b border-border flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm">
                      <span className="inline-block w-2 h-2 rounded-full bg-primary"></span>
                      <span className="font-mono text-mono-sm uppercase text-on-surface-secondary">DEMO SESSION • QUESTION 03 / 05</span>
                    </div>
                    <span className="font-mono text-mono-sm px-gutter-xs py-gutter-xs bg-surface-elevated border border-border rounded-sm text-on-surface">SENIOR</span>
                  </div>

                  <div className="p-gutter-lg flex flex-col gap-gutter-md">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span className="font-mono text-mono-sm uppercase px-gutter-sm py-gutter-xs bg-surface-elevated border border-border rounded-sm text-on-surface-secondary">NEXT.JS</span>
                      <span className="font-mono text-mono-sm uppercase px-gutter-sm py-gutter-xs bg-surface-elevated border border-border rounded-sm text-on-surface-secondary">RENDERING</span>
                    </div>

                    <h2 className="font-sans text-title-md text-on-surface">
                      Explain the difference between server-side rendering and static site generation in Next.js.
                    </h2>

                    <div className="bg-app-background border border-border rounded p-gutter-md">
                      <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">YOUR ANSWER</span>
                      <p className="font-sans text-body-md text-on-surface-secondary">
                        SSR generates HTML per incoming request on the server, making it ideal for personalized or real-time data. SSG pre-renders pages at build time so they can be cached at the CDN edge...
                      </p>
                    </div>

                    <div className="bg-surface-elevated border border-border rounded p-gutter-md flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-mono text-mono-sm uppercase text-on-surface-muted">AI EVALUATION</span>
                        <p className="font-sans text-body-md text-on-surface">Strong architectural distinction. Mention ISR revalidation windows.</p>
                      </div>
                      <div className="shrink-0 bg-primary text-on-primary px-gutter-md py-gutter-sm rounded text-center">
                        <span className="font-display text-headline-md tabular-nums block">88</span>
                        <span className="font-mono text-mono-sm uppercase">/ 100</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-muted">
                        <span>INTERVIEW PROGRESS</span>
                        <span className="tabular-nums">60%</span>
                      </div>
                      <div className="w-full h-1.5 bg-surface-elevated rounded-full overflow-hidden">
                        <div className="h-full bg-primary w-3/5"></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Workflow />

        <section id="features" className="border-b border-border">
          <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-section-sm lg:py-section-lg">
            <div className="mb-gutter-xl">
              <span className="font-mono text-mono-md uppercase text-on-surface-muted block mb-gutter-sm">01 / THE WORKSPACE</span>
              <h2 className="font-display text-display-lg-mobile lg:text-display-lg text-on-background">Everything you need. Nothing you don&#39;t.</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-gutter-md">

              <article className="md:col-span-4 bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
                <div>
                  <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">AI MOCK INTERVIEWS</span>
                  <h3 className="font-sans text-headline-md text-on-surface mb-gutter-xs">Distraction-free question &amp; answer workspace</h3>
                  <p className="font-sans text-body-md text-on-surface-secondary">Engineered like a code editor so you can think clearly under realistic technical prompts.</p>
                </div>
                <div className="bg-app-background border border-border rounded p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-muted">
                    <span>Q01 • TYPESCRIPT GENERICS</span>
                    <span>INTERMEDIATE</span>
                  </div>
                  <p className="font-sans text-body-md text-on-surface">How do conditional types and <code className="font-mono">infer</code> work together in utility type definitions?</p>
                </div>
              </article>

              <article className="md:col-span-2 bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
                <div>
                  <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">INTELLIGENT FEEDBACK</span>
                  <h3 className="font-sans text-headline-md text-on-surface">Actionable scoring</h3>
                </div>
                <div className="bg-primary text-on-primary rounded p-gutter-md flex items-baseline justify-between">
                  <span className="font-display text-display-lg-mobile tabular-nums">86</span>
                  <span className="font-mono text-mono-sm uppercase">/ 100 • CLARITY +12%</span>
                </div>
              </article>

              <article className="md:col-span-2 bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
                <div>
                  <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">ADAPTIVE FOLLOW-UPS</span>
                  <h3 className="font-sans text-headline-md text-on-surface">Contextual depth</h3>
                </div>
                <div className="bg-app-background border border-border rounded p-gutter-md">
                  <span className="font-mono text-mono-sm text-accent-ink block mb-gutter-xs">FOLLOW-UP</span>
                  <p className="font-sans text-body-md text-on-surface-secondary">What happens to hydration if a Server Component passes a non-serializable prop?</p>
                </div>
              </article>

              <article className="md:col-span-4 bg-surface border border-border rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
                <div className="flex items-start justify-between gap-gutter-md">
                  <div>
                    <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">PERFORMANCE INSIGHTS</span>
                    <h3 className="font-sans text-headline-md text-on-surface">Measurable progress over time</h3>
                  </div>
                  <span className="font-mono text-mono-md tabular-nums text-accent-ink">+14% AVG</span>
                </div>
                <div className="w-full h-28 bg-app-background border border-border rounded p-gutter-sm flex items-end">
                  <svg viewBox="0 0 400 80" className="w-full h-full" aria-label="Score progression chart">
                    <line x1="0" y1="20" x2="400" y2="20" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4"></line>
                    <line x1="0" y1="50" x2="400" y2="50" stroke="var(--border)" strokeWidth="1" strokeDasharray="4 4"></line>
                    <polyline fill="none" stroke="var(--accent-ink)" strokeWidth="2.5" points="10,64 85,54 160,48 235,34 310,26 390,14"></polyline>
                    <circle cx="390" cy="14" r="4" fill="var(--accent-ink)"></circle>
                  </svg>
                </div>
              </article>

              <article className="md:col-span-3 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <div>
                  <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">QUESTION LIBRARY</span>
                  <h3 className="font-sans text-headline-md text-on-surface">Saved technical prompts</h3>
                </div>
                <div className="flex flex-col divide-y divide-border border-t border-border">
                  <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                    <span className="font-sans text-body-md text-on-surface">Event loop microtask queue priority</span>
                    <span className="font-mono text-mono-sm text-on-surface-muted">JS</span>
                  </div>
                  <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm">
                    <span className="font-sans text-body-md text-on-surface">PostgreSQL B-Tree vs GIN indexes</span>
                    <span className="font-mono text-mono-sm text-on-surface-muted">SQL</span>
                  </div>
                </div>
              </article>

              <article className="md:col-span-3 bg-surface border border-border rounded-md p-gutter-lg flex flex-col gap-gutter-md">
                <div>
                  <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">INTERVIEW HISTORY</span>
                  <h3 className="font-sans text-headline-md text-on-surface">Compact session log</h3>
                </div>
                <div className="flex flex-col divide-y divide-border border-t border-border">
                  <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm font-mono text-mono-sm">
                    <span className="text-on-surface">Senior React</span>
                    <span className="tabular-nums text-accent-ink">88%</span>
                  </div>
                  <div className="py-gutter-sm flex items-center justify-between gap-gutter-sm font-mono text-mono-sm">
                    <span className="text-on-surface">Distributed Systems</span>
                    <span className="tabular-nums text-on-surface-secondary">79%</span>
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="border-b border-border bg-app-background">
          <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-section-sm lg:py-section-lg">
            <span className="font-mono text-mono-md uppercase text-on-surface-muted block mb-gutter-xl">02 / THE PROCESS</span>

            <div className="flex flex-col divide-y divide-border border-t border-b border-border">

              <div className="py-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-center">
                <div className="md:col-span-3 font-display text-display-lg tabular-nums text-accent-ink">01</div>
                <div className="md:col-span-4 font-sans text-headline-lg text-on-background">Prepare</div>
                <div className="md:col-span-5 font-sans text-body-lg text-on-surface-secondary">Choose your target role, experience, difficulty and topics.</div>
              </div>

              <div className="py-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-center">
                <div className="md:col-span-3 font-display text-display-lg tabular-nums text-on-surface-muted">02</div>
                <div className="md:col-span-4 font-sans text-headline-lg text-on-background">Practice</div>
                <div className="md:col-span-5 font-sans text-body-lg text-on-surface-secondary">Answer realistic interview questions and contextual follow-ups.</div>
              </div>

              <div className="py-gutter-xl grid grid-cols-1 md:grid-cols-12 gap-gutter-lg items-center">
                <div className="md:col-span-3 font-display text-display-lg tabular-nums text-on-surface-muted">03</div>
                <div className="md:col-span-4 font-sans text-headline-lg text-on-background">Improve</div>
                <div className="md:col-span-5 font-sans text-body-lg text-on-surface-secondary">Review structured feedback and identify learning priorities.</div>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-primary text-on-primary">
          <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-section-lg flex flex-col lg:flex-row items-start lg:items-center justify-between gap-gutter-xl">
            <h2 className="font-display text-display-lg-mobile lg:text-display-xl text-on-primary max-w-3xl text-balance">
              Your next interview starts here.
            </h2>
            <a href="#showcase" className="shrink-0 inline-flex items-center justify-center gap-gutter-sm px-gutter-xl py-gutter-md bg-on-primary text-primary hover:bg-[#202020] rounded font-sans text-label-lg transition-colors duration-150">
              <span>Try the demo ↗</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="bg-background border-t border-border">
        <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-gutter-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-gutter-md">
          <Brand />
          <nav className="flex flex-wrap items-center gap-gutter-lg" aria-label="Footer navigation">
            <a href="#features" className="font-sans text-body-md text-on-surface-secondary hover:text-on-background">Features</a>
            <a href="#how-it-works" className="font-sans text-body-md text-on-surface-secondary hover:text-on-background">How It Works</a>

            <a href="#showcase" className="font-sans text-body-md text-on-surface-secondary hover:text-on-background">View demo</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

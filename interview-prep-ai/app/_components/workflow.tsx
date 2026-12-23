"use client";

import { useState } from "react";

const steps = ["Configure", "Answer", "Evaluate", "Improve"];

export default function Workflow() {
  const [active, setActive] = useState(0);
  return (
    <section id="showcase" className="border-b border-border bg-app-background">
      <div className="max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-section-sm lg:py-section-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-lg mb-gutter-xl">
          <div>
            <span className="font-mono text-mono-md uppercase text-on-surface-muted block mb-gutter-sm">WORKFLOW DEMONSTRATION</span>
            <h2 className="font-display text-display-lg-mobile lg:text-display-lg text-on-background">Four steps from prompt to mastery.</h2>
          </div>

          <div className="flex flex-wrap gap-gutter-xs" role="tablist" aria-label="Workflow steps">
            {steps.map((step, index) => (
              <button key={step} type="button" role="tab" id={`step-${index}`}
                aria-controls={`panel-${index}`} aria-selected={index === active}
                tabIndex={index === active ? 0 : -1} className="workflow-tab"
                onClick={() => setActive(index)} onKeyDown={(event) => {
                  const target = { ArrowRight: (index + 1) % steps.length, ArrowLeft: (index + steps.length - 1) % steps.length, Home: 0, End: steps.length - 1 }[event.key];
                  if (target === undefined) return;
                  event.preventDefault();
                  setActive(target);
                  document.getElementById(`step-${target}`)?.focus();
                }}>
                0{index + 1} — {step}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-border rounded-md p-gutter-lg lg:p-gutter-xl">
          <div id="panel-0" role="tabpanel" aria-labelledby="step-0" tabIndex={0} hidden={active !== 0} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <span className="font-mono text-mono-sm uppercase text-accent-ink">01 — CONFIGURE</span>
              <h3 className="font-sans text-headline-lg text-on-surface">Tailor every session to your target role.</h3>
              <p className="font-sans text-body-md text-on-surface-secondary">Select your engineering level, primary stack, difficulty curve, and question count before generating a structured technical interview.</p>
            </div>
            <div className="lg:col-span-7 bg-app-background border border-border rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="p-gutter-md bg-surface border border-border rounded">
                <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">TARGET ROLE</span>
                <span className="font-sans text-label-lg text-on-surface">Staff Frontend Architect</span>
              </div>
              <div className="p-gutter-md bg-surface border border-border rounded">
                <span className="font-mono text-mono-sm uppercase text-on-surface-muted block mb-gutter-xs">DIFFICULTY</span>
                <span className="font-sans text-label-lg text-accent-ink">Senior / Hard</span>
              </div>
              <div className="sm:col-span-2 p-gutter-md bg-surface border border-border rounded flex flex-wrap gap-gutter-xs">
                <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs bg-lime-tint border border-primary text-accent-ink rounded-sm">Next.js</span>
                <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs bg-lime-tint border border-primary text-accent-ink rounded-sm">TypeScript</span>
                <span className="font-mono text-mono-sm px-gutter-sm py-gutter-xs bg-surface-elevated border border-border rounded-sm">System Design</span>
              </div>
            </div>
          </div>

          <div id="panel-1" role="tabpanel" aria-labelledby="step-1" tabIndex={0} hidden={active !== 1} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <span className="font-mono text-mono-sm uppercase text-accent-ink">02 — ANSWER</span>
              <h3 className="font-sans text-headline-lg text-on-surface">Write with IDE-level focus.</h3>
              <p className="font-sans text-body-md text-on-surface-secondary">No chat bubbles or distractions. Draft structured architectural explanations in a calm, high-contrast editor with clear question navigation.</p>
            </div>
            <div className="lg:col-span-7 bg-app-background border border-border rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <span className="font-mono text-mono-sm uppercase text-on-surface-muted">QUESTION 02 / 05 • SYSTEM DESIGN</span>
                <span className="font-mono text-mono-sm text-accent-ink">SAVED</span>
              </div>
              <p className="font-sans text-title-md text-on-surface">How would you design a distributed rate limiter for an API gateway?</p>
              <div className="p-gutter-md bg-surface border border-border rounded font-sans text-body-md text-on-surface-secondary">
                Use a Token Bucket or Sliding Window Log backed by Redis Lua scripts to ensure atomic read-check-increment operations across gateway nodes...
              </div>
            </div>
          </div>

          <div id="panel-2" role="tabpanel" aria-labelledby="step-2" tabIndex={0} hidden={active !== 2} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <span className="font-mono text-mono-sm uppercase text-accent-ink">03 — EVALUATE</span>
              <h3 className="font-sans text-headline-lg text-on-surface">Structured rubric, zero fluff.</h3>
              <p className="font-sans text-body-md text-on-surface-secondary">Every answer is scored across Technical Accuracy, Completeness, Clarity, and Relevance with concrete gaps highlighted.</p>
            </div>
            <div className="lg:col-span-7 bg-app-background border border-border rounded p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <span className="font-sans text-headline-md text-on-surface">Evaluation Breakdown</span>
                <span className="font-display text-headline-lg tabular-nums text-accent-ink">91 / 100</span>
              </div>
              <div className="grid grid-cols-2 gap-gutter-md">
                <div>
                  <div className="flex justify-between font-mono text-mono-sm mb-gutter-xs"><span>ACCURACY</span><span className="tabular-nums">94%</span></div>
                  <div className="h-1.5 bg-surface rounded-full"><div className="h-full bg-primary w-11/12 rounded-full"></div></div>
                </div>
                <div>
                  <div className="flex justify-between font-mono text-mono-sm mb-gutter-xs"><span>CLARITY</span><span className="tabular-nums">88%</span></div>
                  <div className="h-1.5 bg-surface rounded-full"><div className="h-full bg-primary w-5/6 rounded-full"></div></div>
                </div>
              </div>
            </div>
          </div>

          <div id="panel-3" role="tabpanel" aria-labelledby="step-3" tabIndex={0} hidden={active !== 3} className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
            <div className="lg:col-span-5 flex flex-col gap-gutter-md">
              <span className="font-mono text-mono-sm uppercase text-accent-ink">04 — IMPROVE</span>
              <h3 className="font-sans text-headline-lg text-on-surface">Turn blind spots into priorities.</h3>
              <p className="font-sans text-body-md text-on-surface-secondary">Review adaptive follow-up questions, bookmark weak concepts, and track score progression across categories over time.</p>
            </div>
            <div className="lg:col-span-7 bg-primary text-on-primary rounded p-gutter-lg flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-sm uppercase text-on-primary/80">KEY LEARNING INSIGHT</span>
              <p className="font-sans text-title-md text-on-primary">Address race conditions in distributed caches by discussing Redis atomic scripts and fail-open fallback behavior.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

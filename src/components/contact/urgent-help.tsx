"use client";

import { useRef } from "react";
import { motion, useInView } from "motion/react";
import { Reveal, Stagger, StaggerItem } from "@/components/motion/reveal";
import { SplitHeading } from "@/components/motion/split-heading";
import { Eyebrow } from "@/components/ui/eyebrow";
import { ArrowUpRight, PhoneIcon } from "@/components/ui/icons";
import { EASE_OUT, VIEWPORT } from "@/lib/motion";
import { useReducedMotion } from "@/lib/use-reduced-motion";

/** The two lines to ring when a reply from the center would come too late. */
const LINES = [
  {
    number: "112",
    name: "Emergency",
    note: "If you or someone near you is in immediate danger.",
  },
  {
    number: "14416",
    name: "Tele-MANAS",
    note: "Free mental health support in India, at any hour.",
  },
] as const;

/**
 * "If it cannot wait": the last thing on the Contact page, for a visitor who should not
 * be waiting on a form. Each line is one touch to call. The two phones ring in turn
 * while the band is on screen, so it reads as numbers to call and not as small print.
 */
export function UrgentHelp() {
  const reduce = useReducedMotion();
  const lines = useRef<HTMLDivElement>(null);
  const inView = useInView(lines, { margin: "0px 0px -10% 0px" });
  const live = inView && !reduce;

  return (
    <section aria-label="If it cannot wait" className="grain relative overflow-clip bg-emerald-900 py-11 text-white sm:py-12 lg:py-14">
      <div className="shell grid gap-x-12 gap-y-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Reveal>
            <Eyebrow tone="light">If it cannot wait</Eyebrow>
          </Reveal>
          <SplitHeading text={"Help at *any hour.*"} emClassName="text-emerald-300" className="display-md mt-4 sm:mt-5" />
          <Reveal delay={0.15}>
            <p className="mt-3 max-w-sm text-[0.98rem] leading-relaxed text-emerald-50/75 sm:mt-4">
              This form is not monitored around the clock. If it is urgent, please call one of these lines.
            </p>
          </Reveal>
        </div>

        <div ref={lines} className="lg:col-span-8">
          <Stagger as="ul" stagger={0.14} className="grid gap-x-10 sm:grid-cols-2">
            {LINES.map((line, index) => (
              <StaggerItem as="li" key={line.number} className="relative">
                <motion.span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-px origin-left bg-white/18"
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={VIEWPORT}
                  transition={{ duration: 1.2, ease: EASE_OUT, delay: index * 0.14 }}
                />
                <a
                  href={`tel:${line.number}`}
                  aria-label={`Call ${line.number}, ${line.name}. ${line.note}`}
                  className="group flex items-center gap-4 py-5 focus-visible:outline-emerald-200! sm:gap-5 sm:py-6"
                >
                  <span className="relative grid size-12 flex-none place-items-center rounded-full bg-white/10 text-leaf ring-1 ring-inset ring-white/15 transition-colors duration-500 group-hover:bg-leaf group-hover:text-emerald-950 group-focus-visible:bg-leaf group-focus-visible:text-emerald-950 sm:size-14">
                    {/* the ring a phone gives off, one line after the other */}
                    <span
                      aria-hidden
                      className="absolute inset-0 animate-ripple rounded-full border border-emerald-200/40"
                      style={{ animationDelay: `${index * 3.5}s` }}
                    />
                    <motion.span
                      className="grid place-items-center"
                      animate={live ? { rotate: [0, -16, 13, -10, 7, 0] } : { rotate: 0 }}
                      transition={live ? { duration: 0.9, ease: "easeInOut", repeat: Infinity, repeatDelay: 2.6, delay: index * 1.75 } : { duration: 0.3 }}
                    >
                      <PhoneIcon className="size-5 sm:size-6" />
                    </motion.span>
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className="eyebrow text-emerald-200/80">{line.name}</span>
                      <span className="inline-flex items-center gap-1.5 text-[0.82rem] font-medium text-emerald-200 transition-colors duration-300 group-hover:text-white group-focus-visible:text-white">
                        Call
                        <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-focus-visible:-translate-y-0.5 group-focus-visible:translate-x-0.5" />
                      </span>
                    </span>
                    <span className="mt-1.5 block font-display text-[2rem] font-semibold leading-none tracking-tight tabular-nums text-white sm:mt-2 sm:text-[2.5rem]">
                      {line.number}
                    </span>
                    <span className="mt-2 block text-[0.92rem] leading-snug text-emerald-50/75 sm:mt-2.5">{line.note}</span>
                  </span>
                </a>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

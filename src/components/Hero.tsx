import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { SiteContent } from '../site';
import { SiteIcon } from './SiteIcon';

interface HeroProps {
  content: SiteContent;
  onNavigate: (sectionId: string) => void;
}

export const Hero: React.FC<HeroProps> = ({ content, onNavigate }) => {
  const hero = content.hero;
  return (
    <section id="hero" className="pt-36 pb-24 md:pt-44 md:pb-32 bg-white text-black border-b border-neutral-100">
      <div className="max-w-5xl mx-auto px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-mono uppercase tracking-widest text-neutral-400 mb-6">
            {hero.eyebrow}
          </p>

          <h1
            id="hero-title"
            className="text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight font-display leading-[1.08] mb-8"
          >
            {hero.title}
          </h1>

          <p
            id="hero-subtitle"
            className="text-lg sm:text-xl text-neutral-600 leading-relaxed mb-10 max-w-xl font-normal"
          >
            {hero.subtitle}
          </p>
          {hero.imageMediaId ? (
            <img src={`/media/${hero.imageMediaId}`} alt="" className="mb-10 max-h-72 w-full object-cover rounded-lg" />
          ) : null}

          <div className="flex flex-wrap items-center gap-4 mb-20">
            <button
              id="hero-cta-primary"
              onClick={() => onNavigate('contact')}
              className="site-accent-bg inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-white hover:opacity-90 transition-colors cursor-pointer"
            >
              <span>{hero.primaryCta}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              id="hero-cta-secondary"
              onClick={() => onNavigate('services')}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold text-black bg-white hover:bg-neutral-100 border border-neutral-300 transition-colors cursor-pointer"
            >
              <span>{hero.secondaryCta}</span>
            </button>
          </div>
        </div>

        {/* Architect Trust Tools & Platforms */}
        <div
          id="hero-architect-tools"
          className="pt-10 border-t border-neutral-200"
        >
          <div className="text-xs font-mono uppercase tracking-widest text-neutral-400 mb-6">
            {hero.toolsEyebrow}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {hero.tools.map((tool) => (
              <div key={tool.name} className="flex flex-col items-start">
                <div className="w-9 h-9 rounded-md border border-neutral-200 bg-neutral-50 flex items-center justify-center mb-3">
                  <SiteIcon name={tool.icon} className="w-4 h-4 stroke-[1.75]" />
                </div>
                <div className="text-base sm:text-lg font-bold tracking-tight font-display">{tool.name}</div>
                <div className="text-xs text-neutral-500 mt-0.5 font-mono">{tool.caption}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

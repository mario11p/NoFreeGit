import React from 'react';
import type { SiteContent } from '../site';

export const AboutSection: React.FC<{ content: SiteContent }> = ({ content }) => {
  const about = content.about;
  return (
    <section id="about" className="py-24 border-b border-neutral-100">
      <div className="max-w-5xl mx-auto px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <span className="text-xs font-mono uppercase tracking-widest text-neutral-400 block mb-3">
            {about.eyebrow}
          </span>
          <h2 className="text-3xl sm:text-5xl font-bold tracking-tight mt-2 mb-6 font-display leading-tight">
            {about.title}
          </h2>
          <p className="text-base sm:text-lg text-neutral-600 leading-relaxed max-w-2xl font-normal">
            {about.body}
          </p>
          {about.imageMediaId ? (
            <img src={`/media/${about.imageMediaId}`} alt="" className="mt-8 max-h-80 w-full object-cover rounded-lg" />
          ) : null}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-neutral-200">
          {about.principles.map((principle) => (
            <div key={principle.tag + principle.title}>
              <span className="text-xs font-mono text-neutral-400 block mb-2">{principle.tag}</span>
              <h3 className="text-base font-bold font-display mb-1">{principle.title}</h3>
              <p className="text-xs sm:text-sm text-neutral-500 leading-relaxed">{principle.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

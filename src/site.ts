export interface SiteService {
  id: number;
  slug: string;
  title: string;
  summary: string;
  deliverables: string[];
  tag: string;
  icon: string;
  imageId: number | null;
}

export interface SiteContent {
  seo: { title: string; description: string };
  brand: { shortName: string; name: string; logoMediaId: number | null };
  nav: { ctaLabel: string; servicesLabel: string; aboutLabel: string; contactLabel: string };
  hero: {
    eyebrow: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    toolsEyebrow: string;
    imageMediaId: number | null;
    tools: { name: string; caption: string; icon: string }[];
  };
  servicesIntro: { eyebrow: string; title: string; blurb: string; inquireLabel: string };
  services: SiteService[];
  about: {
    eyebrow: string;
    title: string;
    body: string;
    imageMediaId: number | null;
    principles: { tag: string; title: string; body: string }[];
  };
  contact: {
    eyebrow: string;
    title: string;
    body: string;
    emailLabel: string;
    email: string;
    phoneLabel: string;
    phone: string;
    locationLabel: string;
    location: string;
    socials: { label: string; url: string }[];
    nameLabel: string;
    emailFieldLabel: string;
    serviceLabel: string;
    messageLabel: string;
    submitLabel: string;
    successTitle: string;
    successBody: string;
  };
  footer: { brand: string; copyrightName: string; rights: string; location: string; topLabel: string };
  design: { accent: string; background: string; text: string; font: string };
  fonts?: Record<string, { label: string; sans: string; display: string; href: string }>;
  icons?: string[];
}

declare global {
  interface Window {
    __TRISTOR_CONTENT__?: SiteContent;
  }
}

export function applyDesign(content: SiteContent) {
  const root = document.documentElement;
  root.style.setProperty('--site-accent', content.design.accent);
  root.style.setProperty('--site-bg', content.design.background);
  root.style.setProperty('--site-text', content.design.text);
  const font = content.fonts?.[content.design.font];
  if (font) {
    root.style.setProperty('--font-sans', font.sans);
    root.style.setProperty('--font-display', font.display);
  }
  document.body.style.background = content.design.background;
  document.body.style.color = content.design.text;
  document.title = content.seo.title;
}

// Default public content. Used only to seed an empty database so the site
// looks the same as the original hard-coded pages until the owner edits it.

export const ICON_NAMES = ['Cloud', 'Boxes', 'Blocks', 'Workflow', 'Container', 'Database', 'Network', 'Activity', 'Cpu'];

export const FONT_CHOICES = {
  current: {
    label: 'Plus Jakarta Sans and Outfit',
    sans: "'Plus Jakarta Sans', sans-serif",
    display: "'Outfit', sans-serif",
    href: 'https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
  },
  source: {
    label: 'Source Sans 3 and Source Serif 4',
    sans: "'Source Sans 3', sans-serif",
    display: "'Source Serif 4', serif",
    href: 'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;500;600;700&family=Source+Serif+4:wght@400;500;600;700&display=swap',
  },
  plex: {
    label: 'IBM Plex Sans',
    sans: "'IBM Plex Sans', sans-serif",
    display: "'IBM Plex Sans', sans-serif",
    href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap',
  },
  system: {
    label: 'System fonts',
    sans: 'system-ui, sans-serif',
    display: 'system-ui, sans-serif',
    href: '',
  },
};

export const DEFAULT_SETTINGS = {
  seo: {
    title: 'Tristor Solutions - Professional Software Architecture',
    description: 'Professional software architecture, distributed systems design, and enterprise cloud engineering.',
  },
  brand: {
    shortName: 'TRISTOR',
    name: 'TRISTOR SOLUTIONS',
    logoMediaId: null,
  },
  nav: {
    ctaLabel: 'Consultation',
    servicesLabel: 'Services',
    aboutLabel: 'About',
    contactLabel: 'Contact',
  },
  hero: {
    eyebrow: 'Software Architecture Practice',
    title: 'Built to scale.',
    subtitle: 'We design, audit, and refactor distributed systems, event backbones, and cloud infrastructures.',
    primaryCta: 'Start Engagement',
    secondaryCta: 'Services',
    toolsEyebrow: 'Architectural Tooling & Ecosystem',
    imageMediaId: null,
    tools: [
      {name: 'AWS', caption: 'Cloud Architecture', icon: 'Cloud'},
      {name: 'Kubernetes', caption: 'Orchestration', icon: 'Boxes'},
      {name: 'Terraform', caption: 'Declarative IaC', icon: 'Blocks'},
      {name: 'Kafka', caption: 'Event Streaming', icon: 'Workflow'},
      {name: 'Docker', caption: 'Containers', icon: 'Container'},
      {name: 'PostgreSQL', caption: 'Data Systems', icon: 'Database'},
    ],
  },
  servicesIntro: {
    eyebrow: 'Capabilities',
    title: 'Services',
    blurb: 'Hardened architectural foundations engineered for stability and throughput.',
    inquireLabel: 'Inquire',
  },
  about: {
    eyebrow: 'Practice',
    title: 'Architecture lives in production, not in slides.',
    body: 'Tristor Solutions is an independent software architecture practice. We partner with engineering leaders to design resilient distributed topologies, eliminate concurrency bottlenecks, and establish clear architectural governance.',
    imageMediaId: null,
    principles: [
      {tag: '01', title: 'Hands-On Engagement', body: 'We prototype blueprints, review critical pull requests, and debug distributed telemetry alongside your team.'},
      {tag: '02', title: 'Deterministic Scale', body: 'Architectures engineered with explicit latency budgets, bounded queues, and deterministic recovery protocols.'},
      {tag: '03', title: 'Zero Lock-In', body: 'Open-standard protocols, cloud-agnostic container topologies, and portable event schemas.'},
    ],
  },
  contact: {
    eyebrow: 'Consultation',
    title: 'Start a conversation.',
    body: 'Confidential architectural review under mutual NDA. We respond within 24 hours.',
    emailLabel: 'DIRECT INQUIRY',
    email: 'architecture@tristorsolutions.com',
    phoneLabel: 'PHONE',
    phone: '',
    locationLabel: 'LOCATION',
    location: 'Canada',
    socials: [],
    nameLabel: 'Name',
    emailFieldLabel: 'Work Email',
    serviceLabel: 'Focus Area',
    messageLabel: 'System Context',
    submitLabel: 'Submit Request',
    successTitle: 'Inquiry Received',
    successBody: 'A Principal Architect will reach out within 24 hours.',
  },
  footer: {
    brand: 'TRISTOR SOLUTIONS',
    copyrightName: 'Tristor Solutions',
    rights: 'All rights reserved.',
    location: 'CANADA',
    topLabel: 'Top',
  },
  design: {
    accent: '#000000',
    background: '#ffffff',
    text: '#000000',
    font: 'current',
  },
};

export const DEFAULT_SERVICES = [
  {
    slug: 'service-distributed-systems',
    title: 'Distributed Systems',
    summary: 'High-throughput event streams, consensus protocols, and fault-tolerant architectures.',
    deliverables: ['Event-Driven Topologies', 'Kafka & Streaming', 'CAP Consistency Modeling'],
    tag: '01',
    icon: 'Network',
  },
  {
    slug: 'service-cloud-native',
    title: 'Cloud Infrastructure',
    summary: 'Resilient multi-region cloud designs, declarative IaC, and Kubernetes orchestration.',
    deliverables: ['Kubernetes & Service Mesh', 'Multi-Region High Availability', 'Zero-Trust Security'],
    tag: '02',
    icon: 'Cloud',
  },
  {
    slug: 'service-architecture-audit',
    title: 'Architecture Audits',
    summary: 'Targeted code and system audits to isolate latency spikes, bottlenecks, and failure points.',
    deliverables: ['P99 Latency Profiling', 'SPOF Analysis', 'Prioritized Remediation'],
    tag: '03',
    icon: 'Activity',
  },
  {
    slug: 'service-legacy-modernization',
    title: 'Modernization',
    summary: 'Pragmatic decomposition of monolithic architectures into decoupled services with zero downtime.',
    deliverables: ['Strangler Fig Strategy', 'Dual-Write Cutover', 'Schema Evolution'],
    tag: '04',
    icon: 'Cpu',
  },
];

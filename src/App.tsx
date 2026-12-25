import React, { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { ServicesSection } from './components/ServicesSection';
import { AboutSection } from './components/AboutSection';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import type { SiteContent } from './site';

export default function App({ content }: { content: SiteContent }) {
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [selectedServiceForContact, setSelectedServiceForContact] = useState<string>('');

  const handleNavigate = (sectionId: string) => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSelectService = (serviceTitle: string) => {
    setSelectedServiceForContact(serviceTitle);
    handleNavigate('contact');
  };

  useEffect(() => {
    const sectionIds = ['hero', 'services', 'about', 'contact'];
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      });
    }, { root: null, rootMargin: '-20% 0px -60% 0px', threshold: 0 });

    sectionIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen flex flex-col font-sans" style={{ background: content.design.background, color: content.design.text }}>
      <Navbar content={content} activeSection={activeSection} onNavigate={handleNavigate} />
      <main className="flex-grow">
        <Hero content={content} onNavigate={handleNavigate} />
        <ServicesSection content={content} onSelectService={handleSelectService} />
        <AboutSection content={content} />
        <ContactSection content={content} initialService={selectedServiceForContact} />
      </main>
      <Footer content={content} onNavigate={handleNavigate} />
    </div>
  );
}

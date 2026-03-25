import { useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import HeroSection from '@/components/landing/HeroSection';
import ServicesSection from '@/components/landing/ServicesSection';
import ChatWidget from '@/components/chat/ChatWidget';
import type { Service } from '@/lib/types';

const Index = () => {
  const [chatOpen, setChatOpen] = useState(false);
  const [draftMessage, setDraftMessage] = useState('');

  const openChat = (message?: string) => {
    if (message) {
      setDraftMessage(message);
    }
    setChatOpen(true);
  };

  const handleBookService = (service: Service) => {
    openChat(`I'd like to book ${service.name}. Please show me available times.`);
  };

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <HeroSection onOpenChat={() => openChat()} />
        <ServicesSection onBookService={handleBookService} />
      </main>
      <Footer />
      <ChatWidget isOpen={chatOpen} onToggle={() => setChatOpen(!chatOpen)} draftMessage={draftMessage} />
    </div>
  );
};

export default Index;

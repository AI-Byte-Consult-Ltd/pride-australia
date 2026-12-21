import { Link } from 'react-router-dom';
import { Calendar, MapPin, MonitorPlay, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { formatEventDate, upcomingEvents } from '@/data/events';

const EventsSection = () => {
  const { t, i18n } = useTranslation();

  const events = upcomingEvents().slice(0, 3);

  if (events.length === 0) return null;

  return (
    <section className="py-20 lg:py-28">
      <div className="container">
        <div className="text-center mb-16 animate-fade-in">
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
            {t('eventsSection.title')} <span className="gradient-pride-text">{t('eventsSection.titleHighlight')}</span>
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{t('eventsSection.subtitle')}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {events.map((event, index) => (
            <div key={event.id} className="group p-6 rounded-2xl bg-card border shadow-card transition-all duration-300 hover:shadow-elevated animate-fade-in" style={{ animationDelay: `${index * 0.1}s` }}>
              <div className="h-12 w-12 rounded-xl gradient-pride flex items-center justify-center text-primary-foreground mb-4">{event.type === 'online' ? <MonitorPlay className="h-5 w-5" /> : <Users className="h-5 w-5" />}</div>
              <h3 className="font-display text-xl font-semibold mb-2">{event.title}</h3>
              <p className="text-muted-foreground text-sm mb-4">{event.description}</p>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Calendar className="h-4 w-4" />
                  <span>{formatEventDate(event.date, i18n.language)} • {event.time}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="h-4 w-4" />
                  <span>{event.location}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center mt-12 animate-fade-in">
          <Button variant="outline" size="lg" asChild>
            <Link to="/events">{t('eventsSection.viewAll')}</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default EventsSection;

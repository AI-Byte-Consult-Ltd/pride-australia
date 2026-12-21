import PageSEO from '@/components/PageSEO';
import { Calendar, MapPin, Video, Users, Clock } from 'lucide-react';
import Layout from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { formatEventDate, upcomingEvents } from '@/data/events';

const EventsPage = () => {
  const events = upcomingEvents();

  return (
    <>
      <PageSEO
        title="Community Events | Pride Social Network"
        description="Join Pride Social Network community events across the European Union — online and in-person gatherings for the LGBTQIA+ community."
        path="/events"
      />

      <Layout>
        {/* Hero */}
        <section className="py-16 lg:py-24 gradient-hero">
          <div className="container">
            <div className="max-w-3xl mx-auto text-center animate-fade-in">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl gradient-pride mb-6">
                <Calendar className="h-8 w-8 text-primary-foreground" />
              </div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold mb-6">
                Community <span className="gradient-pride-text">Events</span>
              </h1>
              <p className="text-lg text-muted-foreground">
                EU-focused meetups and gatherings — connect with the community, celebrate together,
                and build real local networks.
              </p>
            </div>
          </div>
        </section>

        {/* Events List */}
        <section className="py-16 lg:py-24">
          <div className="container">
            <div className="max-w-4xl mx-auto space-y-8">
              {events.length === 0 && (
                <div className="p-8 rounded-2xl bg-card border shadow-card text-center">
                  <h2 className="font-display text-2xl font-semibold mb-3">No upcoming events right now</h2>
                  <p className="text-muted-foreground">
                    New meetups will appear here. Organising one? Write to us and we'll help promote it.
                  </p>
                </div>
              )}
              {events.map((event, index) => {
                const isOnline = event.type === 'online';

                return (
                  <div
                    key={event.id}
                    className="p-8 rounded-2xl bg-card border shadow-card animate-fade-in"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    <div className="flex flex-col md:flex-row gap-6">
                      <div
                        className={`h-20 w-20 rounded-2xl flex items-center justify-center shrink-0 ${
                          isOnline ? 'bg-pride-blue/10 text-pride-blue' : 'bg-pride-purple/10 text-pride-purple'
                        }`}
                      >
                        {isOnline ? <Video className="h-6 w-6" /> : <Users className="h-6 w-6" />}
                      </div>

                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="px-3 py-1 text-xs font-medium rounded-full bg-primary/10 text-primary">
                            {isOnline ? 'Online' : 'In Person'}
                          </span>
                        </div>

                        <h2 className="font-display text-2xl font-semibold mb-3">{event.title}</h2>
                        <p className="text-muted-foreground mb-4">{event.description}</p>

                        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-6">
                          <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4" />
                            <span>{formatEventDate(event.date, 'en')}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4" />
                            <span>{event.time}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4" />
                            <span>{event.location}</span>
                          </div>
                        </div>

                        {event.url && (
                          <Button variant="pride" asChild>
                            <a href={event.url} target="_blank" rel="noopener noreferrer">
                              Details and sign-up
                            </a>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Host an Event */}
        <section className="py-16 lg:py-24 bg-muted/30">
          <div className="container">
            <div className="max-w-2xl mx-auto text-center animate-fade-in">
              <h2 className="font-display text-3xl font-bold mb-4">Want to Host an Event?</h2>
              <p className="text-muted-foreground mb-8">
                Have an idea for an EU-based community event? Whether it’s online or in-person,
                we’d love to hear from you — and help promote it.
              </p>
              <Button variant="outline" size="lg" asChild>
                <a href="mailto:info@aibyteconsult.com">Contact Us</a>
              </Button>
            </div>
          </div>
        </section>
      </Layout>
    </>
  );
};

export default EventsPage;

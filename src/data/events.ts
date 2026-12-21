export type EventType = 'online' | 'in_person';

export type EventItem = {
  id: number;
  title: string;
  description: string;
  /** Local date of the event, YYYY-MM-DD. It leaves the app the day after. */
  date: string;
  time: string;
  location: string;
  type: EventType;
  /** Page where people sign up. Without it no button is shown. */
  url?: string;
};

/** Add confirmed events here. Past ones are hidden automatically. */
export const events: EventItem[] = [];

export const upcomingEvents = (now = new Date()): EventItem[] => {
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return events.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
};

export const formatEventDate = (date: string, lang: string) =>
  new Date(`${date}T12:00:00`).toLocaleDateString(lang, { dateStyle: 'long' });

const { google } = require('googleapis');

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
];

exports.getAuthUrl = () => {
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });
};

exports.getTokensFromCode = async (code) => {
  const { tokens } = await oauth2Client.getToken(code);
  return tokens;
};

exports.setCredentials = (tokens) => {
  oauth2Client.setCredentials(tokens);
  return oauth2Client;
};

exports.createCalendarEvent = async (tokens, eventData) => {
  const auth = exports.setCredentials(tokens);
  const calendar = google.calendar({ version: 'v3', auth });

  const event = {
    summary: eventData.title,
    description: eventData.description || '',
    start: {
      dateTime: eventData.start.toISOString(),
      timeZone: eventData.timeZone || 'Africa/Nairobi',
    },
    end: {
      dateTime: eventData.end.toISOString(),
      timeZone: eventData.timeZone || 'Africa/Nairobi',
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 15 },
        { method: 'popup', minutes: 5 },
      ],
    },
  };

  const response = await calendar.events.insert({
    calendarId: 'primary',
    resource: event,
  });

  return response.data;
};

exports.updateCalendarEvent = async (tokens, eventId, eventData) => {
  const auth = exports.setCredentials(tokens);
  const calendar = google.calendar({ version: 'v3', auth });

  const event = {
    summary: eventData.title,
    description: eventData.description || '',
    start: {
      dateTime: eventData.start.toISOString(),
      timeZone: eventData.timeZone || 'Africa/Nairobi',
    },
    end: {
      dateTime: eventData.end.toISOString(),
      timeZone: eventData.timeZone || 'Africa/Nairobi',
    },
  };

  const response = await calendar.events.update({
    calendarId: 'primary',
    eventId,
    resource: event,
  });

  return response.data;
};

exports.deleteCalendarEvent = async (tokens, eventId) => {
  const auth = exports.setCredentials(tokens);
  const calendar = google.calendar({ version: 'v3', auth });

  await calendar.events.delete({
    calendarId: 'primary',
    eventId,
  });
};

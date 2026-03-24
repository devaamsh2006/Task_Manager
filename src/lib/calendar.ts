import { google } from "googleapis";

type CalendarTask = {
  title: string;
  description: string;
  startDateTimeISO: string;
  endDateTimeISO: string;
};

function getOAuthClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;

  if (!clientId || !clientSecret || !refreshToken) {
    throw new Error("Google Calendar OAuth credentials are missing.");
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

export async function createCalendarEvents(tasks: CalendarTask[]) {
  const auth = getOAuthClient();
  const calendar = google.calendar({ version: "v3", auth });
  const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";

  const results: Array<{ eventId: string; taskTitle: string }> = [];

  for (const task of tasks) {
    const response = await calendar.events.insert({
      calendarId,
      requestBody: {
        summary: task.title,
        description: task.description,
        start: { dateTime: task.startDateTimeISO },
        end: { dateTime: task.endDateTimeISO },
        reminders: {
          useDefault: false,
          overrides: [
            { method: "email", minutes: 60 },
            { method: "popup", minutes: 15 },
          ],
        },
      },
    });

    if (response.data.id) {
      results.push({ eventId: response.data.id, taskTitle: task.title });
    }
  }

  return results;
}

export async function deleteCalendarEvent(eventId: string) {
  const auth = getOAuthClient();
  const calendar = google.calendar({ version: "v3", auth });
  const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";

  try {
    await calendar.events.delete({
      calendarId,
      eventId,
    });
    return { success: true as const };
  } catch (error) {
    const status = (error as { code?: number })?.code;

    // Treat missing events as already cleaned up.
    if (status === 404) {
      return { success: true as const };
    }

    throw error;
  }
}

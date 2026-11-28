(() => {
  function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return false;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }

  function validTime(value) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""))) return false;
    return true;
  }

  function escapeText(value) {
    return String(value ?? "")
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  function foldLine(line) {
    const encoder = new TextEncoder();
    let output = "";
    let segment = "";
    let bytes = 0;
    let continuation = false;
    for (const character of String(line)) {
      const size = encoder.encode(character).length;
      const limit = continuation ? 75 : 75;
      if (bytes + size > limit) {
        output += segment + "\r\n ";
        segment = character;
        bytes = 1 + size;
        continuation = true;
      } else {
        segment += character;
        bytes += size;
      }
    }
    return output + segment;
  }

  function dateValue(value) {
    return value.replace(/-/g, "");
  }

  function utcValue(date, time) {
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    return new Date(Date.UTC(year, month - 1, day, hour - 8, minute))
      .toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }

  function nextDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day + 1));
    return date.toISOString().slice(0, 10);
  }

  function serialize(events, now = new Date()) {
    let skippedCount = 0;
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Yeshen Studio//StaffHub Calendar//ZH",
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      "X-WR-CALDESC:Timed events use UTC+8 input and UTC timestamps.",
      "X-WR-CALNAME:夜神教團隊行事曆"
    ];
    const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

    for (const event of Array.isArray(events) ? events : []) {
      const date = String(event?.event_date || "");
      const title = String(event?.title || "").trim();
      if (!validDate(date) || !title) { skippedCount++; continue; }

      const allDay = Number(event.all_day) === 1 || event.all_day === true;
      const startTime = String(event.start_time || "");
      const endTime = String(event.end_time || "");
      if (!allDay && startTime && !validTime(startTime)) { skippedCount++; continue; }
      if (!allDay && endTime && (!validTime(endTime) || !startTime || endTime <= startTime)) { skippedCount++; continue; }

      const uidPart = String(event.id ?? title).replace(/[^a-zA-Z0-9._-]/g, "-").slice(0, 100);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:event-" + uidPart + "@staffhub.yeshenstudio.workers.dev");
      lines.push("DTSTAMP:" + stamp);
      lines.push("SUMMARY:" + escapeText(title));
      if (allDay) {
        lines.push("DTSTART;VALUE=DATE:" + dateValue(date));
        lines.push("DTEND;VALUE=DATE:" + dateValue(nextDate(date)));
      } else if (!startTime) {
        // 未設定時間的項目以日期型 DTSTART 表示，並保留明確的自訂提示，避免虛構時間。
        lines.push("DTSTART;VALUE=DATE:" + dateValue(date));
        lines.push("DTEND;VALUE=DATE:" + dateValue(nextDate(date)));
        lines.push("X-NIGHTGOD-TIME-UNCONFIRMED:TRUE");
      } else {
        lines.push("DTSTART:" + utcValue(date, startTime));
        if (endTime) lines.push("DTEND:" + utcValue(date, endTime));
      }
      if (event.description) lines.push("DESCRIPTION:" + escapeText(event.description));
      if (event.location) lines.push("LOCATION:" + escapeText(event.location));
      if (event.category) lines.push("CATEGORIES:" + escapeText(event.category));
      if (event.event_url) {
        try {
          const url = new URL(String(event.event_url));
          if (url.protocol === "https:" || url.protocol === "http:") lines.push("URL:" + url.href.replace(/[\r\n]/g, ""));
        } catch {}
      }
      lines.push("END:VEVENT");
    }

    lines.push("END:VCALENDAR");
    const content = lines.map(foldLine).join("\r\n") + "\r\n";
    return { content, exportedCount: lines.filter(line => line === "BEGIN:VEVENT").length, skippedCount };
  }

  window.TeamCalendarIcs = { serialize, validDate, validTime, escapeText, foldLine, utcValue };
})();

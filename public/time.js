(() => {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Hong_Kong", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  });
  function toDate(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number" || /^\d+(\.\d+)?$/.test(String(value))) {
      const numeric = Number(value);
      return new Date(numeric < 1e12 ? numeric * 1000 : numeric);
    }
    return new Date(value);
  }
  window.formatUtc8DateTime = value => {
    const date = toDate(value);
    if (!date || Number.isNaN(date.getTime())) return "時間不詳";
    const parts = formatter.formatToParts(date);
    const get = type => parts.find(part => part.type === type)?.value || "00";
    return get("year") + "-" + get("month") + "-" + get("day") +
      " • " + get("hour") + ":" + get("minute") + " • UTC+8";
  };
  window.parseUtc8DateTimeLocal = value => {
    if (typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value)) {
      throw new Error("請輸入有效的 UTC+8 日期及時間。");
    }
    const normalized = value.length === 16 ? value + ":00" : value;
    const date = new Date(normalized + "+08:00");
    if (Number.isNaN(date.getTime())) throw new Error("請輸入有效的 UTC+8 日期及時間。");
    return date.toISOString();
  };
})();

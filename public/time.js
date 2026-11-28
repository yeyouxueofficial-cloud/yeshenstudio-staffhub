(() => {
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
    const utc8 = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    const pad = value => String(value).padStart(2, "0");
    return utc8.getUTCFullYear() + "-" + pad(utc8.getUTCMonth() + 1) + "-" + pad(utc8.getUTCDate()) +
      " • " + pad(utc8.getUTCHours()) + ":" + pad(utc8.getUTCMinutes()) + " • UTC+8";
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

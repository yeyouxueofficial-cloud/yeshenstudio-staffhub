(() => {
  const $ = selector => document.querySelector(selector);
  const dateKey = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
  const todayKey = () => dateKey(new Date());

  window.initTeamCalendar = function(deps) {
    const { api, can, translate: t, escapeHtml: esc, getCurrentStaff } = deps;
    let data = { events: [], canCreate: false, canManage: false };
    let month = new Date();
    let selectedDate = todayKey();
    let editingId = null;

    const dateLabel = value => {
      if (!value) return "";
      const date = new Date(value + "T12:00:00");
      return new Intl.DateTimeFormat(document.documentElement.lang || "zh-Hant", { year:"numeric", month:"long", day:"numeric", weekday:"short" }).format(date);
    };
    const monthLabel = value => new Intl.DateTimeFormat(document.documentElement.lang || "zh-Hant", { year:"numeric", month:"long" }).format(value);
    const categoryLabel = value => t(({meeting:"會議",event:"活動",deadline:"期限",other:"其他"})[value] || "其他");
    const visibleEvents = () => {
      const query = ($("#calendar-search")?.value || "").trim().toLocaleLowerCase();
      const filter = $("#calendar-filter")?.value || "all";
      const me = getCurrentStaff()?.discordId || "";
      const now = todayKey();
      const rows = (data.events || []).filter(item => {
        if (filter === "all" && item.event_date !== selectedDate) return false;
        if (filter === "upcoming" && item.event_date < now) return false;
        if (filter === "past" && item.event_date >= now) return false;
        if (filter === "mine" && item.created_by_discord_id !== me) return false;
        if (query && ![item.title,item.description,item.location,item.creator_name].some(value => String(value || "").toLocaleLowerCase().includes(query))) return false;
        return true;
      });
      return rows.sort((a,b) => filter === "past"
        ? b.event_date.localeCompare(a.event_date) || String(b.start_time || "").localeCompare(String(a.start_time || ""))
        : a.event_date.localeCompare(b.event_date) || String(a.start_time || "").localeCompare(String(b.start_time || "")));
    };

    function renderGrid() {
      const grid = $("#calendar-grid");
      if (!grid) return;
      $("#calendar-month-title").textContent = monthLabel(month);
      const first = new Date(month.getFullYear(), month.getMonth(), 1);
      const start = new Date(first);
      start.setDate(first.getDate() - ((first.getDay()+6)%7));
      const counts = new Map();
      (data.events || []).forEach(item => counts.set(item.event_date, (counts.get(item.event_date)||0)+1));
      const today = todayKey();
      const cells = [];
      for (let index=0; index<42; index++) {
        const day = new Date(start);
        day.setDate(start.getDate()+index);
        const key = dateKey(day);
        const count = counts.get(key) || 0;
        const classes = ["calendar-day",day.getMonth()!==month.getMonth()?"is-outside":"",key===selectedDate?"is-selected":"",key===today?"is-today":""].filter(Boolean).join(" ");
        cells.push(`<button type="button" role="gridcell" class="${classes}" data-calendar-date="${key}" tabindex="${key===selectedDate?0:-1}" aria-current="${key===today?"date":"false"}" aria-pressed="${key===selectedDate}" aria-label="${esc(dateLabel(key))}"><span class="calendar-day-number">${day.getDate()}</span>${count ? `<span class="calendar-day-count">${count}</span>` : ""}</button>`);
      }
      grid.innerHTML = cells.join("");
    }

    function renderEvents() {
      const container = $("#calendar-events");
      if (!container) return;
      const filter = $("#calendar-filter")?.value || "all";
      const heading = filter === "all" ? dateLabel(selectedDate) : t(({upcoming:"即將舉行的項目",past:"過去的項目",mine:"由我建立的項目"})[filter] || "行事曆項目");
      $("#calendar-selected-date").textContent = heading;
      const rows = visibleEvents();
      if (!rows.length) {
        container.innerHTML = `<div class="empty">${esc(t(filter === "all" ? "這一天沒有符合條件的項目。" : "沒有符合條件的行事曆項目。"))}</div>`;
        return;
      }
      container.innerHTML = rows.map(item => {
        const time = item.all_day ? t("全日") : [item.start_time,item.end_time].filter(Boolean).join(" – ") || t("時間待定");
        const rsvp = item.my_rsvp || "";
        return `<article class="calendar-event-card" data-calendar-id="${item.id}">
          <div class="calendar-event-main">
            <div class="calendar-event-heading"><span class="calendar-category category-${esc(item.category)}">${esc(categoryLabel(item.category))}</span><h4>${esc(item.title)}</h4></div>
            <p class="calendar-event-time">${esc(time)}</p>
            ${item.description ? `<p class="calendar-event-description">${esc(item.description)}</p>` : ""}
            <div class="calendar-event-meta">
              ${item.location ? `<span>${esc(t("地點"))}：${esc(item.location)}</span>` : ""}
              <span>${esc(t("日期"))}：${esc(dateLabel(item.event_date))}</span>
              <span>${esc(t("建立者"))}：${esc(item.creator_name || "—")}</span>
              <span>${esc(t("出席"))} ${Number(item.attending_count||0)} · ${esc(t("未決定"))} ${Number(item.maybe_count||0)} · ${esc(t("不出席"))} ${Number(item.declined_count||0)}</span>
              ${item.event_url ? `<a href="${esc(item.event_url)}" target="_blank" rel="noopener noreferrer">${esc(t("開啟相關連結"))}</a>` : ""}
            </div>
            <div class="calendar-rsvp-row"><label>${esc(t("我的出席回覆"))}<select data-calendar-rsvp><option value="">${esc(t("尚未回覆"))}</option><option value="attending" ${rsvp==="attending"?"selected":""}>${esc(t("參加"))}</option><option value="maybe" ${rsvp==="maybe"?"selected":""}>${esc(t("未決定"))}</option><option value="declined" ${rsvp==="declined"?"selected":""}>${esc(t("不參加"))}</option></select></label><button class="button secondary compact" type="button" data-calendar-action="rsvp">${esc(t("保存回覆"))}</button></div>
          </div>
          ${data.canManage ? `<div class="calendar-event-actions"><button class="button secondary compact" type="button" data-calendar-action="edit">${esc(t("修改"))}</button><button class="button danger compact" type="button" data-calendar-action="delete">${esc(t("刪除"))}</button></div>` : ""}
        </article>`;
      }).join("");
    }

    function render() { renderGrid(); renderEvents(); }

    async function load() {
      if (!can("calendar.view")) return;
      data = await api("/api/calendar");
      $("#calendar-create-card").hidden = !data.canCreate;
      if (!$("#calendar-date").value) $("#calendar-date").value = todayKey();
      render();
    }

    function resetForm() {
      const form = $("#calendar-event-form");
      form.reset();
      editingId = null;
      $("#calendar-date").value = selectedDate || todayKey();
      $("#calendar-form-summary").textContent = t("新增行事曆項目");
      $("#calendar-submit").textContent = t("新增項目");
      $("#calendar-cancel-edit").hidden = true;
      $("#calendar-form-status").textContent = "";
      $("#calendar-start-time").disabled = false;
      $("#calendar-end-time").disabled = false;
    }

    function editEvent(item) {
      editingId = String(item.id);
      $("#calendar-title").value = item.title || "";
      $("#calendar-description").value = item.description || "";
      $("#calendar-date").value = item.event_date;
      $("#calendar-category").value = item.category || "other";
      $("#calendar-all-day").checked = Number(item.all_day) === 1;
      $("#calendar-start-time").value = item.start_time || "";
      $("#calendar-end-time").value = item.end_time || "";
      $("#calendar-location").value = item.location || "";
      $("#calendar-url").value = item.event_url || "";
      $("#calendar-start-time").disabled = $("#calendar-all-day").checked;
      $("#calendar-end-time").disabled = $("#calendar-all-day").checked;
      $("#calendar-form-summary").textContent = t("修改行事曆項目");
      $("#calendar-submit").textContent = t("保存修改");
      $("#calendar-cancel-edit").hidden = false;
      $("#calendar-create-card").open = true;
      $("#calendar-title").focus();
    }

    $("#calendar-prev")?.addEventListener("click", () => { month = new Date(month.getFullYear(),month.getMonth()-1,1); selectedDate = dateKey(month); render(); });
    $("#calendar-next")?.addEventListener("click", () => { month = new Date(month.getFullYear(),month.getMonth()+1,1); selectedDate = dateKey(month); render(); });
    $("#calendar-today")?.addEventListener("click", () => { month = new Date(); selectedDate = todayKey(); render(); });
    $("#calendar-grid")?.addEventListener("click", event => {
      const button = event.target.closest("[data-calendar-date]");
      if (!button) return;
      selectedDate = button.dataset.calendarDate;
      const [year,monthNumber] = selectedDate.split("-").map(Number);
      month = new Date(year,monthNumber-1,1);
      render();
    });
    $("#calendar-grid")?.addEventListener("keydown", event => {
      const currentButton = event.target.closest("[data-calendar-date]");
      if (!currentButton) return;
      const key = event.key;
      if (!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End","PageUp","PageDown"].includes(key)) return;
      event.preventDefault();
      const [year, monthNumber, dayNumber] = currentButton.dataset.calendarDate.split("-").map(Number);
      const current = new Date(year, monthNumber - 1, dayNumber);
      let target = new Date(current);
      if (key === "ArrowLeft") target.setDate(target.getDate() - 1);
      else if (key === "ArrowRight") target.setDate(target.getDate() + 1);
      else if (key === "ArrowUp") target.setDate(target.getDate() - 7);
      else if (key === "ArrowDown") target.setDate(target.getDate() + 7);
      else if (key === "Home" || key === "End") {
        const weekdayFromMonday = (target.getDay() + 6) % 7;
        target.setDate(target.getDate() + (key === "Home" ? -weekdayFromMonday : 6 - weekdayFromMonday));
      } else {
        const monthDelta = (key === "PageUp" ? -1 : 1) * (event.shiftKey ? 12 : 1);
        const desiredDay = target.getDate();
        const firstOfTargetMonth = new Date(target.getFullYear(), target.getMonth() + monthDelta, 1);
        const lastDay = new Date(firstOfTargetMonth.getFullYear(), firstOfTargetMonth.getMonth() + 1, 0).getDate();
        firstOfTargetMonth.setDate(Math.min(desiredDay, lastDay));
        target = firstOfTargetMonth;
      }
      selectedDate = dateKey(target);
      month = new Date(target.getFullYear(), target.getMonth(), 1);
      render();
      $("#calendar-grid")?.querySelector('[data-calendar-date="' + selectedDate + '"]')?.focus();
    });
    $("#calendar-export")?.addEventListener("click", () => {
      const status = $("#calendar-export-status");
      const result = window.TeamCalendarIcs?.serialize(visibleEvents());
      if (!result || !result.exportedCount) {
        status.textContent = t("沒有可匯出的行事曆項目。");
        return;
      }
      const blob = new Blob([result.content], { type: "text/calendar;charset=utf-8" });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "team-calendar-" + todayKey() + ".ics";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      status.textContent = t("已匯出") + " " + result.exportedCount + " " + t("個項目") +
        (result.skippedCount ? "；" + t("略過") + " " + result.skippedCount + " " + t("個無效項目") : "。");
    });
    $("#calendar-filter")?.addEventListener("change",renderEvents);
    $("#calendar-search")?.addEventListener("input",renderEvents);
    $("#calendar-all-day")?.addEventListener("change",event => {
      $("#calendar-start-time").disabled = event.currentTarget.checked;
      $("#calendar-end-time").disabled = event.currentTarget.checked;
    });
    $("#calendar-cancel-edit")?.addEventListener("click",resetForm);
    $("#calendar-refresh")?.addEventListener("click",async event => {
      const button = event.currentTarget, status = $("#calendar-status");
      button.disabled = true; button.textContent = t("更新中…");
      try { await load(); status.textContent = t("已更新"); }
      catch(error) { status.textContent = t("更新失敗：") + t(error.message); }
      finally { button.disabled = false; button.textContent = t("重新整理"); }
    });
    $("#calendar-event-form")?.addEventListener("submit",async event => {
      event.preventDefault();
      const button = $("#calendar-submit"), status = $("#calendar-form-status");
      const payload = {
        title:$("#calendar-title").value.trim(),
        description:$("#calendar-description").value.trim(),
        eventDate:$("#calendar-date").value,
        category:$("#calendar-category").value,
        allDay:$("#calendar-all-day").checked,
        startTime:$("#calendar-start-time").value,
        endTime:$("#calendar-end-time").value,
        location:$("#calendar-location").value.trim(),
        eventUrl:$("#calendar-url").value.trim()
      };
      if (!payload.title || !payload.eventDate) { status.textContent = t("請填寫項目名稱及日期。"); return; }
      button.disabled = true; status.textContent = t(editingId ? "正在保存修改…" : "正在新增項目…");
      try {
        if (editingId) await api("/api/calendar/"+encodeURIComponent(editingId),{method:"PATCH",body:JSON.stringify(payload)});
        else await api("/api/calendar",{method:"POST",body:JSON.stringify(payload)});
        selectedDate = payload.eventDate;
        const [year,monthNumber] = selectedDate.split("-").map(Number); month = new Date(year,monthNumber-1,1);
        resetForm(); $("#calendar-create-card").open = false;
        status.textContent = t("行事曆已保存。");
        await load();
      } catch(error) { status.textContent = t(error.message); }
      finally { button.disabled = false; }
    });
    $("#calendar-events")?.addEventListener("click",async event => {
      const button = event.target.closest("button[data-calendar-action]");
      if (!button || button.disabled) return;
      const card = button.closest("[data-calendar-id]");
      const item = (data.events||[]).find(row => String(row.id) === card?.dataset.calendarId);
      if (!item) return;
      const action = button.dataset.calendarAction;
      if (action === "edit") { editEvent(item); return; }
      if (action === "delete" && !confirm(t("確定刪除這個行事曆項目？此操作不能復原。"))) return;
      if (action === "rsvp" && !card.querySelector("[data-calendar-rsvp]")?.value) { alert(t("請先選擇出席回覆。")); return; }
      button.disabled = true;
      try {
        if (action === "delete") await api("/api/calendar/"+encodeURIComponent(item.id),{method:"DELETE"});
        if (action === "rsvp") await api("/api/calendar/"+encodeURIComponent(item.id)+"/rsvp",{method:"POST",body:JSON.stringify({status:card.querySelector("[data-calendar-rsvp]").value})});
        await load();
      } catch(error) { alert(t(error.message)); button.disabled = false; }
    });
    resetForm();
    return { load, render };
  };
})();

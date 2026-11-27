(() => {
  const statusNames = {
    draft: "草稿",
    open: "進行中",
    closed: "已結束",
    cancelled: "已取消"
  };

  function pollDate(value) {
    if (!value) return "未設定";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "時間不詳"
      : window.formatUtc8DateTime(date);
  }

  let pollPage = 1;
  const pollDetailCache = new Map();
  const pollDetailCacheTtlMs = 15000;

  async function loadPolls(page = pollPage) {
    const restoredPage = window.restoreRecordSearchStateOnce("polls", "poll-search", "poll-status");
    if (restoredPage !== null && page === 1 && pollPage === 1) page = restoredPage;
    const params = new URLSearchParams({
      page: String(page),
      q: $("#poll-search")?.value.trim() || "",
      status: $("#poll-status")?.value || "all"
    });
    const cacheIds = ["poll-list","poll-count","poll-page-info","poll-prev","poll-next"];
    const panel = await window.fetchRecordPanel("polls", params, cacheIds, "/api/polls?" + params.toString());
    if (!panel) return;
    const data = panel.data;
    const polls = data.polls || [];
    pollPage = data.pagination?.page || 1;
    window.saveRecordSearchState("polls", "poll-search", "poll-status", pollPage);
    const pagination = data.pagination || { page: 1, totalPages: 1, total: polls.length };
    $("#poll-count").textContent = `${pagination.total} 項`;
    $("#poll-page-info").textContent = `第 ${pagination.page} / ${pagination.totalPages} 頁 · 共 ${pagination.total} 項`;
    $("#poll-prev").disabled = pagination.page <= 1;
    $("#poll-next").disabled = pagination.page >= pagination.totalPages;

    const pollList = $("#poll-list");
    const pollRenderSignature = JSON.stringify(polls);
    if (pollList.dataset.renderSignature !== pollRenderSignature) {
    $("#poll-list").innerHTML = polls.length
      ? polls.map(poll => {
          let actions = `
            <button class="button secondary"
              data-poll-action="details"
              data-id="${poll.id}">查看詳情及結果</button>`;

          if (can("polls.delete")) {
            actions += `<button class="button danger" data-poll-action="delete" data-id="${poll.id}">刪除投票</button>`;
          }

          if (can("polls.manage")) {
            if (poll.status === "draft") {
              actions += `
                <button class="button primary"
                  data-poll-action="status"
                  data-status="open"
                  data-id="${poll.id}">開放投票</button>
                <button class="button secondary"
                  data-poll-action="status"
                  data-status="cancelled"
                  data-id="${poll.id}">取消草稿</button>`;
            } else if (poll.status === "open") {
              actions += `
                <button class="button secondary"
                  data-poll-action="status"
                  data-status="closed"
                  data-id="${poll.id}">結束投票</button>
                <button class="button secondary"
                  data-poll-action="status"
                  data-status="cancelled"
                  data-id="${poll.id}">取消投票</button>`;
            }
          }

          return `
            <article class="record poll-card">
              <div class="record-top">
                <b>#${poll.id} · <span class="poll-title-value" data-locale-protect>${escapeHtml(poll.title)}</span></b>
                <span class="status">${escapeHtml(statusNames[poll.status] || poll.status)}</span>
              </div>
              <p class="poll-description-value" data-locale-protect>${escapeHtml(poll.description || "沒有額外說明")}</p>
              <div class="poll-meta">
                <span>票數：${Number(poll.total_votes || 0)}</span>
                <span>開始：${escapeHtml(pollDate(poll.starts_at))}</span>
                <span>結束：${escapeHtml(pollDate(poll.ends_at))}</span>
              </div>
              <div class="suggestion-actions">${actions}</div>
              <div class="poll-detail" id="poll-detail-${poll.id}" hidden></div>
            </article>`;
        }).join("")
      : '<div class="empty">目前沒有投票項目</div>';
    pollList.dataset.renderSignature = pollRenderSignature;
    }
    await window.saveRecordPanelCache(panel);
  }

  async function showPollDetails(id) {
    const target = $(`#poll-detail-${id}`);
    if (!target) return;

    if (!target.hidden) {
      target.hidden = true;
      return;
    }

    target.hidden = false;
    target.textContent = "正在載入投票資料……";

    try {
      const cacheKey = String(id);
      const cached = pollDetailCache.get(cacheKey);
      let data;
      if (cached && Date.now() - cached.savedAt < pollDetailCacheTtlMs) data = cached.data;
      else {
        data = await api(`/api/polls/${id}`);
        pollDetailCache.set(cacheKey, { data, savedAt: Date.now() });
      }
      const poll = data.poll;
      const options = data.options || [];
      const total = Number(data.totalVotes || 0);
      const myVote = data.myVote;

      const canVoteNow =
        can("polls.vote") &&
        poll.status === "open" &&
        myVote === null;

      target.innerHTML = `
        <div class="poll-detail-inner">
          <p class="muted tiny">建立者：<span data-locale-protect>${escapeHtml(poll.created_by)}</span></p>
          <h3>投票選項及結果</h3>
          ${options.map(option => {
            const count = Number(option.votes || 0);
            const percent = total
              ? Math.round(count / total * 100)
              : 0;
            const selected =
              myVote !== null &&
              Number(myVote) === Number(option.id);

            return `
              <label class="poll-option">
                <span class="poll-option-heading">
                  <span>
                    ${canVoteNow
                      ? `<input type="radio" name="poll-option-${id}" value="${option.id}">`
                      : ""}
                    <span class="poll-option-value" data-locale-protect>${escapeHtml(option.option_text)}</span>
                    ${selected ? "（你的選擇）" : ""}
                  </span>
                  <b>${count} 票 · ${percent}%</b>
                </span>
                <span class="poll-bar">
                  <span style="width:${percent}%"></span>
                </span>
              </label>`;
          }).join("")}
          <p class="muted tiny">總票數：${total}</p>
          ${canVoteNow
            ? `<button class="button primary"
                data-poll-action="vote"
                data-id="${id}">確認投票</button>`
            : myVote !== null
              ? '<p class="poll-notice">你已經投過票，每項投票只可提交一次。</p>'
              : poll.status === "draft"
                ? '<p class="poll-notice">這項投票仍是草稿，尚未開放。</p>'
                : poll.status === "open"
                  ? '<p class="poll-notice">這項投票已不接受新選票。</p>'
                  : '<p class="poll-notice">這項投票已不接受新選票。</p>'}
        </div>`;
    } catch (error) {
      target.textContent = window.translateUiText?.(error.message) || error.message;
    }
  }

  async function bindPollEvents() {
    $("#create-poll")?.addEventListener("click", async () => {
      const button = $("#create-poll");
      const message = $("#poll-message");
      button.disabled = true;
      message.textContent = "建立中……";

      try {
        const options = $("#poll-options").value
          .split(/\r?\n/)
          .map(value => value.trim())
          .filter(Boolean);

        const starts = $("#poll-starts").value;
        const ends = $("#poll-ends").value;

        await api("/api/polls", {
          method: "POST",
          body: JSON.stringify({
            title: $("#poll-title").value,
            description: $("#poll-description").value,
            options,
            startsAt: starts ? window.parseUtc8DateTimeLocal(starts) : null,
            endsAt: ends ? window.parseUtc8DateTimeLocal(ends) : null
          })
        });

        $("#poll-title").value = "";
        $("#poll-description").value = "";
        $("#poll-options").value = "";
        $("#poll-starts").value = "";
        $("#poll-ends").value = "";

        message.textContent = "投票草稿已建立。";
        await loadPolls(1);
      } catch (error) {
        message.textContent = window.translateUiText?.(error.message) || error.message;
      } finally {
        button.disabled = false;
      }
    });

    const applyPollFilters = () => loadPolls(1).catch(error => alert(window.translateUiText?.(error.message) || error.message));
    const runPollSearch = () => window.scheduleRecordSearch("polls", applyPollFilters, 0);
    $("#poll-filter")?.addEventListener("click", runPollSearch);
    $("#poll-search")?.addEventListener("input", () => window.scheduleRecordSearch("polls", applyPollFilters));
    $("#poll-search")?.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); runPollSearch(); }
    });
    $("#poll-status")?.addEventListener("change", runPollSearch);
    $("#poll-clear")?.addEventListener("click", () => {
      $("#poll-search").value = "";
      $("#poll-status").value = "all";
      runPollSearch();
    });
    $("#poll-prev")?.addEventListener("click", () => loadPolls(Math.max(1, pollPage - 1)));
    $("#poll-next")?.addEventListener("click", () => loadPolls(pollPage + 1));

    $("#poll-list")?.addEventListener("click", async event => {
      const button = event.target.closest("button[data-poll-action]");
      if (!button) return;

      const id = button.dataset.id;
      const action = button.dataset.pollAction;
      button.disabled = true;

      try {
        if (action === "details") {
          await showPollDetails(id);
        } else if (action === "vote") {
          const selected = document.querySelector(
            `input[name="poll-option-${id}"]:checked`
          );

          if (!selected) {
            throw new Error("請先選擇一個投票選項。");
          }

          if (!confirm(window.translateUiText?.("確定提交選票？提交後不能更改。") || "確定提交選票？提交後不能更改。")) return;

          await api(`/api/polls/${id}/vote`, {
            method: "POST",
            body: JSON.stringify({
              optionId: Number(selected.value)
            })
          });

          alert(window.translateUiText?.("投票成功。") || "投票成功。");
          pollDetailCache.delete(String(id));
          await loadPolls();
          const detail = $(`#poll-detail-${id}`);
          if (detail) detail.hidden = true;
          await showPollDetails(id);
        } else if (action === "delete") {
          if (!confirm(window.translateUiText?.("確定刪除這項投票？它會從公開列表隱藏，投票及審計資料會保留。") || "確定刪除這項投票？它會從公開列表隱藏，投票及審計資料會保留。")) return;
          await api(`/api/polls/${id}`, { method: "DELETE" });
          pollDetailCache.delete(String(id));
          await loadPolls();
        } else if (action === "status") {
          const next = button.dataset.status;
          if (!confirm(window.translateUiText?.(`確定將投票設定為「${statusNames[next]}」？`) || `確定將投票設定為「${statusNames[next]}」？`)) return;

          await api(`/api/polls/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ status: next })
          });

          alert(window.translateUiText?.("投票狀態已更新。") || "投票狀態已更新。");
          pollDetailCache.delete(String(id));
          await loadPolls();
        }
      } catch (error) {
        alert(window.translateUiText?.(error.message) || error.message);
      } finally {
        button.disabled = false;
      }
    });
  }

  window.loadPolls = loadPolls;
  window.bindPollEvents = bindPollEvents;
})();

(() => {
  "use strict";
  const data = window.STEAM_INSIGHTS_DATA;
  if (!data) {
    document.querySelector("#filterSummary").textContent = "Данные недоступны. Проверьте файл docs/data/dashboard.js";
    return;
  }

  const number = new Intl.NumberFormat("ru-RU");
  const fmt = (value) => number.format(value);
  const percent = (ratio, digits = 0) => `${new Intl.NumberFormat("ru-RU", { maximumFractionDigits: digits }).format(ratio * 100)}%`;
  const $ = (selector) => document.querySelector(selector);
  const node = (tag, className, value) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value !== undefined) element.textContent = value;
    return element;
  };

  $("#heroTotal").firstChild.textContent = fmt(data.overview.applications);
  $("#metricApps").textContent = fmt(data.overview.applications);
  $("#metricReviewed").textContent = fmt(data.overview.reviewed);
  $("#metricEligible").textContent = fmt(data.overview.eligible20);
  $("#reviewedShare").textContent = `${percent(data.overview.reviewed / data.overview.applications, 1)} от всех приложений`;
  $("#platformCaution").textContent = `У всех ${fmt(data.overview.reviewedWithThreePlatforms)} приложений с отзывами в подготовленных данных указаны три платформы. По этой выборке нельзя оценить эффект поддержки разных ОС.`;

  const distribution = $("#reviewDistribution");
  for (const bucket of data.reviewBuckets) {
    const row = node("div", "distribution-row");
    const label = node("span", "distribution-name", bucket.label);
    const track = node("span", "distribution-track");
    const fill = node("span", "distribution-fill");
    fill.style.width = `${100 * bucket.n / data.overview.applications}%`;
    track.append(fill);
    const value = node("span", "distribution-value", fmt(bucket.n));
    row.title = `${bucket.label}: ${fmt(bucket.n)} приложений (${percent(bucket.n / data.overview.applications, 1)})`;
    row.setAttribute("role", "listitem");
    row.setAttribute("aria-label", row.title);
    row.append(label, track, value);
    distribution.append(row);
  }

  const maxRelease = Math.max(...data.release.map((point) => point.n));
  const releaseChart = $("#releaseChart");
  for (const point of data.release) {
    const col = node("div", "release-column");
    const count = node("span", "release-count", fmt(point.n));
    const bar = node("span", "release-bar");
    bar.style.height = `${Math.max(3, Math.round(160 * point.n / maxRelease))}px`;
    const year = node("span", "release-year", String(point.year).slice(2));
    col.title = `${point.year}: ${fmt(point.n)} приложений`;
    col.setAttribute("role", "listitem");
    col.setAttribute("aria-label", col.title);
    col.tabIndex = 0;
    col.append(count, bar, year);
    releaseChart.append(col);
  }

  const periodFilter = $("#periodFilter");
  const minimumFilter = $("#minimumFilter");
  const sortFilter = $("#sortFilter");
  let segment = "genres";

  const renderSegments = () => {
    const key = `${periodFilter.value}_${minimumFilter.value}`;
    const selection = data.explore[key];
    if (!selection) return;
    $("#filterSummary").textContent = `В СРАВНЕНИИ ${fmt(selection.n)} ПРИЛОЖЕНИЙ`;
    const segments = [...selection[segment]];
    if (sortFilter.value === "rating") segments.sort((a, b) => b.median - a.median || b.n - a.n);
    const chart = $("#segmentChart");
    chart.replaceChildren();
    if (!segments.length) {
      chart.append(node("p", "micro-note", "При таком фильтре достаточно крупных сегментов не осталось."));
    }
    for (const entry of segments) {
      const row = node("div", "segment-row");
      const label = node("span", "segment-name");
      label.title = entry.label;
      label.textContent = entry.label;
      const count = node("small", "", ` ${fmt(entry.n)}`);
      label.append(count);
      const track = node("span", "segment-track");
      const fill = node("span", "segment-fill");
      fill.style.width = `${entry.median * 100}%`;
      track.append(fill);
      const value = node("span", "segment-value", percent(entry.median, 1));
      row.title = `${entry.label}: ${fmt(entry.n)} приложений; медианная доля положительных отзывов ${percent(entry.median, 1)}`;
      row.setAttribute("role", "listitem");
      row.setAttribute("aria-label", row.title);
      row.append(label, track, value);
      chart.append(row);
    }

    const price = $("#priceChart");
    price.replaceChildren();
    for (const entry of selection.prices) {
      const row = node("div", "price-row");
      const head = node("div", "price-head");
      const label = node("span", "price-label-wrap");
      label.append(node("span", "", entry.label), node("small", "", `n=${fmt(entry.n)}`));
      const value = node("strong", "", entry.median === null ? "—" : percent(entry.median, 1));
      head.append(label, value);
      const track = node("div", "price-track");
      const fill = node("div", "price-fill");
      fill.style.width = `${(entry.median ?? 0) * 100}%`;
      track.append(fill);
      row.title = `${entry.label}: ${fmt(entry.n)} приложений; медианная доля положительных отзывов ${entry.median === null ? "нет данных" : percent(entry.median, 1)}`;
      row.setAttribute("role", "listitem");
      row.setAttribute("aria-label", row.title);
      row.append(head, track);
      price.append(row);
    }
  };

  periodFilter.addEventListener("change", renderSegments);
  minimumFilter.addEventListener("change", renderSegments);
  sortFilter.addEventListener("change", renderSegments);
  for (const tab of document.querySelectorAll(".tab")) {
    tab.addEventListener("click", () => {
      segment = tab.dataset.segment;
      for (const button of document.querySelectorAll(".tab")) {
        const active = button === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      }
      renderSegments();
    });
  }
  renderSegments();

  const scores = [...data.model.scores].sort((a, b) => a.mae - b.mae);
  const best = scores[0];
  $("#bestModelName").textContent = best.name;
  $("#bestModelMae").textContent = best.mae.toFixed(3).replace(".", ",");
  $("#bestModelR2").textContent = best.r2.toFixed(3).replace(".", ",");
  $("#trainCount").textContent = fmt(data.model.train);
  $("#testCount").textContent = fmt(data.model.test);
  $("#excludedNote").textContent = `${fmt(data.model.excluded)} приложений без корректного года выпуска исключены из проверки по времени.`;
  const rows = $("#modelRows");
  for (const entry of scores) {
    const row = node("tr");
    row.append(
      node("td", "", entry.name),
      node("td", "", entry.mae.toFixed(3).replace(".", ",")),
      node("td", "", entry.r2.toFixed(3).replace(".", ","))
    );
    rows.append(row);
  }

  const hostMatch = window.location.hostname.match(/^([^.]+)\.github\.io$/i);
  const repo = window.location.pathname.split("/").filter(Boolean)[0];
  if (hostMatch && repo) {
    const link = $("#repoLink");
    link.href = `https://github.com/${encodeURIComponent(hostMatch[1])}/${encodeURIComponent(repo)}`;
    link.hidden = false;
  }
})();

import {
  Chart,
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
} from "chart.js";
Chart.register(
  DoughnutController,
  ArcElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
);

export function drawFocus(canvas, values, unit = "دقيقة") {
  const css = getComputedStyle(canvas);
  const color = (name) => css.getPropertyValue("--" + name).trim();
  const ink = color("ink"),
    muted = color("text-secondary");
  const week = values.length === 7;
  const tick = { color: muted, font: { family: css.fontFamily, size: 11 } };
  const chart = new Chart(canvas, {
    type: "line",
    data: {
      labels: values.map((v) => v.date),
      datasets: [
        {
          data: values.map((v) => v.minutes),
          cubicInterpolationMode: "monotone",
          borderWidth: 2.6,
          borderColor: ink,
          fill: true,
          backgroundColor: ({ chart }) => {
            const fade = chart.ctx.createLinearGradient(0, 0, 0, chart.height);
            fade.addColorStop(0, ink + "44");
            fade.addColorStop(1, ink + "00");
            return fade;
          },
          pointBackgroundColor: values.map((_, i) =>
            i === values.length - 1 ? ink : color("surface"),
          ),
          pointRadius: values.map((_, i) =>
            i === values.length - 1 ? 5 : week ? 3 : 1.5,
          ),
          pointHoverRadius: 6,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      locale: "en",
      interaction: { mode: "index", intersect: false },
      plugins: {
        tooltip: {
          rtl: true,
          displayColors: false,
          callbacks: { label: (c) => c.parsed.y + " " + unit },
        },
      },
      scales: {
        x: {
          reverse: true,
          offset: true,
          grid: { display: false },
          ticks: {
            ...tick,
            maxTicksLimit: 7,
            maxRotation: 0,
            callback: (i) => Number(values[i].date.slice(-2)),
          },
        },
        y: {
          position: "right",
          beginAtZero: true,
          grid: { color: color("border") },
          border: { display: false },
          ticks: { ...tick, precision: 0, maxTicksLimit: 5 },
        },
      },
    },
  });
  canvas.dataset.samples = chart.getDatasetMeta(0).data.length;
  return chart;
}

export function drawRing(canvas, done, total) {
  const css = getComputedStyle(canvas);
  return new Chart(canvas, {
    type: "doughnut",
    data: {
      datasets: [
        {
          data: [done, total - done],
          backgroundColor: [
            css.getPropertyValue("--ink"),
            css.getPropertyValue("--tint"),
          ],
          borderWidth: 0,
        },
      ],
    },
    options: {
      cutout: "81%",
      animation: false,
      events: [],
      maintainAspectRatio: false,
      plugins: { tooltip: { enabled: false } },
    },
  });
}

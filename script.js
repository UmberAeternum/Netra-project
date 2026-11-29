// NETRA front-end simulation. Replace this data layer with real ESP32/API data in Stage 3.
const rovers = [
  { id: "R-01", zone: "Library",       status: "Online", battery: 89, temperature: 31.1, sonar: 110, speed: 1.3, distance: 3.2 },
  { id: "R-02", zone: "Admin Block",   status: "Online", battery: 72, temperature: 34.8, sonar: 84,  speed: 1.8, distance: 2.8 },
  { id: "R-03", zone: "R&D Block",     status: "Online", battery: 27, temperature: 42.0, sonar: 115, speed: 0.5, distance: 2.1 },
  { id: "R-04", zone: "Hostel Gate",   status: "Online", battery: 45, temperature: 36.2, sonar: 42,  speed: 1.1, distance: 2.5 },
  { id: "R-05", zone: "Food Court",    status: "Online", battery: 64, temperature: 33.9, sonar: 201, speed: 0.9, distance: 1.9 },
  { id: "R-06", zone: "Sports Arena",  status: "Online", battery: 53, temperature: 35.1, sonar: 199, speed: 2.0, distance: 2.7 }
];
const zones = ["Library", "Admin Block", "R&D Block", "Hostel Gate", "Food Court", "Sports Arena"];
const history = {};
rovers.forEach(r => {
  history[r.id] = Array.from({ length: 18 }, (_, i) => ({
    battery: Math.max(0, r.battery + (Math.random() * 8 - 4) - i * .12),
    temperature: r.temperature + (Math.random() * 3 - 1.5),
    sonar: Math.max(10, r.sonar + (Math.random() * 50 - 25)),
    speed: Math.max(0, r.speed + (Math.random() * .7 - .35))
  }));
});

let selectedId = "R-01";
let searchTerm = "";
let selectedZone = "Library";
const $ = id => document.getElementById(id);
const selectedRover = () => rovers.find(r => r.id === selectedId);

function updateClock() {
  $("clock").textContent = new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true
  }).format(new Date());
}
function getAlerts() {
  const alerts = [];
  rovers.forEach(r => {
    if (r.temperature >= 40) alerts.push({ id:r.id, level:"critical", message:`${r.id}: High temperature (${r.temperature.toFixed(1)}°C).` });
    if (r.battery <= 30) alerts.push({ id:r.id, level:"warning", message:`${r.id}: Low battery (${Math.round(r.battery)}%).` });
    if (r.sonar <= 50) alerts.push({ id:r.id, level:"warning", message:`${r.id}: Obstacle detected at ${Math.round(r.sonar)} cm.` });
    if (r.status !== "Online") alerts.push({ id:r.id, level:"critical", message:`${r.id}: Rover is disconnected.` });
  });
  return alerts;
}
function renderKPIs() {
  const online = rovers.filter(r => r.status === "Online").length;
  const average = Math.round(rovers.reduce((sum,r) => sum + r.battery,0) / rovers.length);
  const alerts = getAlerts();
  const distance = rovers.reduce((sum,r) => sum + r.distance,0);
  $("kpi-online").textContent = `${online} / ${rovers.length}`;
  $("kpi-battery").textContent = `${average}%`;
  $("kpi-alerts").textContent = alerts.length;
  $("kpi-distance").textContent = `${distance.toFixed(1)} km`;
  $("nav-alert-count").textContent = alerts.length;
  $("alert-heading-count").textContent = `${alerts.length} OPEN`;
}
function renderFleet() {
  const filtered = rovers.filter(r =>
    `${r.id} ${r.zone} ${r.status}`.toLowerCase().includes(searchTerm)
  );
  $("fleet-body").innerHTML = filtered.map(r => `
    <tr data-id="${r.id}" class="${r.id === selectedId ? "selected" : ""}" tabindex="0" aria-selected="${r.id === selectedId}">
      <td><strong>${r.id}</strong></td>
      <td>${r.zone}</td>
      <td class="${r.status === "Online" ? "status-online" : "status-offline"}">${r.status}</td>
      <td class="${r.battery <= 30 ? "battery-low" : ""}">${Math.round(r.battery)}%</td>
      <td>${r.temperature.toFixed(1)}°C</td>
      <td>${Math.round(r.sonar)} cm</td>
      <td>${r.speed.toFixed(1)} m/s</td>
    </tr>`).join("");
  $("fleet-empty").hidden = filtered.length !== 0;
}
function renderSelected() {
  const r = selectedRover();
  if (!r) return;
  $("selected-id").textContent = r.id;
  $("selected-rover-name").textContent = `${r.id} · ${r.zone}`;
  $("sensor-battery").textContent = `${Math.round(r.battery)}%`;
  $("sensor-temperature").textContent = `${r.temperature.toFixed(1)}°C`;
  $("sensor-sonar").textContent = `${Math.round(r.sonar)} cm`;
  $("sensor-speed").textContent = `${r.speed.toFixed(1)} m/s`;
  document.querySelectorAll("#fleet-body tr").forEach(row => {
    row.classList.toggle("selected", row.dataset.id === selectedId);
    row.setAttribute("aria-selected", String(row.dataset.id === selectedId));
  });
  renderChart();
}
function renderZones() {
  document.querySelectorAll(".zone-chip").forEach(button => {
    button.classList.toggle("active", button.dataset.zone === selectedZone);
  });
  $("zone-selected").textContent = selectedZone;
  const count = rovers.filter(r => r.zone === selectedZone).length;
  $("zone-rover-count").textContent = `${count} rover${count === 1 ? "" : "s"} assigned`;
}
function renderAlerts() {
  const alerts = getAlerts();
  $("alert-list").innerHTML = alerts.length ? alerts.map(a => `
    <div class="alert-item ${a.level === "critical" ? "critical" : ""}">
      <span>⚠ ${a.message}</span><span class="alert-meta">${a.level.toUpperCase()} · ${a.id}</span>
    </div>`).join("") : `<div class="alert-item safe"><span>✓ All rover systems are operating within the configured limits.</span></div>`;
}
function renderChart() {
  const canvas = $("history-chart");
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(300, rect.width * dpr);
  canvas.height = Math.max(150, rect.height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  const width = canvas.width / dpr, height = canvas.height / dpr;
  const metric = $("chart-metric").value;
  const samples = history[selectedId].map(point => point[metric]);
  const min = Math.min(...samples), max = Math.max(...samples);
  const pad = { left: 38, right: 12, top: 12, bottom: 24 };
  const plotW = width - pad.left - pad.right, plotH = height - pad.top - pad.bottom;
  const low = min === max ? min - 1 : min - (max-min)*.18;
  const high = min === max ? max + 1 : max + (max-min)*.18;
  ctx.clearRect(0,0,width,height);
  ctx.font = "9px system-ui"; ctx.fillStyle = "#b6a8c9"; ctx.strokeStyle = "#49375b"; ctx.lineWidth = 1;
  for (let i=0;i<4;i++) {
    const y = pad.top + plotH * i / 3;
    ctx.beginPath(); ctx.moveTo(pad.left,y); ctx.lineTo(width-pad.right,y); ctx.stroke();
    const label = (high - (high-low)*i/3).toFixed(metric === "temperature" || metric === "speed" ? 1 : 0);
    ctx.fillText(label, 2, y+3);
  }
  const points = samples.map((v,i) => ({
    x: pad.left + plotW * i / (samples.length-1),
    y: pad.top + plotH * (1 - (v-low)/(high-low))
  }));
  const gradient = ctx.createLinearGradient(0,pad.top,0,height-pad.bottom);
  gradient.addColorStop(0,"rgba(195,160,255,.28)"); gradient.addColorStop(1,"rgba(195,160,255,0)");
  ctx.beginPath(); points.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
  ctx.lineTo(points[points.length-1].x,height-pad.bottom); ctx.lineTo(points[0].x,height-pad.bottom); ctx.closePath();
  ctx.fillStyle = gradient; ctx.fill();
  ctx.beginPath(); points.forEach((p,i) => i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y));
  ctx.strokeStyle = "#c3a0ff"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#c3a0ff"; points.forEach(p => { ctx.beginPath(); ctx.arc(p.x,p.y,2.2,0,Math.PI*2); ctx.fill(); });
  ctx.fillStyle = "#b6a8c9"; ctx.fillText("Earlier",pad.left,height-5); ctx.fillText("Latest",width-43,height-5);
}
function renderAll() {
  renderKPIs(); renderFleet(); renderSelected(); renderZones(); renderAlerts();
}
function simulateTelemetry() {
  rovers.forEach(r => {
    r.battery = Math.max(8, Math.min(100, r.battery + (Math.random() > .78 ? -.7 : -.08)));
    r.temperature = Math.max(28, Math.min(48, r.temperature + (Math.random()-.5)*.7));
    r.sonar = Math.max(18, Math.min(240, r.sonar + (Math.random()-.5)*18));
    r.speed = Math.max(0, Math.min(2.8, r.speed + (Math.random()-.5)*.25));
    r.distance += r.speed / 3600 * 2;
    const sample = { battery:r.battery, temperature:r.temperature, sonar:r.sonar, speed:r.speed };
    history[r.id].push(sample);
    if (history[r.id].length > 18) history[r.id].shift();
  });
  renderAll();
}
function openDispatch() {
  $("mission-feedback").textContent = "";
  $("mission-rover").innerHTML = rovers.map(r => `<option value="${r.id}">${r.id} · ${r.zone}</option>`).join("");
  $("mission-rover").value = selectedId;
  $("mission-dialog").showModal();
}
function closeDispatch() { $("mission-dialog").close(); }

$("fleet-search").addEventListener("input", event => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderFleet();
});
$("fleet-body").addEventListener("click", event => {
  const row = event.target.closest("tr[data-id]");
  if (!row) return;
  selectedId = row.dataset.id;
  selectedZone = selectedRover().zone;
  renderFleet(); renderSelected(); renderZones();
});
$("fleet-body").addEventListener("keydown", event => {
  if (event.key === "Enter" || event.key === " ") {
    const row = event.target.closest("tr[data-id]");
    if (row) { event.preventDefault(); selectedId = row.dataset.id; selectedZone = selectedRover().zone; renderAll(); }
  }
});
$("chart-metric").addEventListener("change", renderChart);
$("zone-grid").addEventListener("click", event => {
  const button = event.target.closest("button[data-zone]");
  if (!button) return;
  selectedZone = button.dataset.zone;
  const rover = rovers.find(r => r.zone === selectedZone);
  if (rover) selectedId = rover.id;
  renderAll();
});
$("dispatch-open").addEventListener("click", openDispatch);
$("dispatch-close").addEventListener("click", closeDispatch);
$("dispatch-cancel").addEventListener("click", closeDispatch);
$("mission-form").addEventListener("submit", event => {
  event.preventDefault();
  const rover = rovers.find(r => r.id === $("mission-rover").value);
  const destination = $("mission-zone").value;
  if (!rover) return;
  rover.zone = destination;
  rover.status = "Online";
  selectedId = rover.id; selectedZone = destination;
  $("mission-feedback").textContent = `${rover.id} mission assigned to ${destination}.`;
  renderAll();
  window.setTimeout(closeDispatch, 900);
});
$("menu-toggle").addEventListener("click", () => {
  const nav = document.querySelector(".main-nav");
  const open = nav.classList.toggle("open");
  $("menu-toggle").setAttribute("aria-expanded", String(open));
});
document.querySelectorAll(".main-nav a").forEach(a => a.addEventListener("click", () => {
  document.querySelector(".main-nav").classList.remove("open");
  $("menu-toggle").setAttribute("aria-expanded","false");
}));
window.addEventListener("resize", renderChart);

updateClock();
renderAll();
window.setInterval(updateClock, 1000);
window.setInterval(simulateTelemetry, 3000);

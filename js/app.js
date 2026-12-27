const STORAGE_KEY = "balaghni_reports_v1";
const $ = (id) => document.getElementById(id);
let reports = loadReports();
let selectedImage = "";
let map = null;
let marker = null;
let toastTimer;

function loadReports() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveReports() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    return true;
  } catch (err) {
    showToast("مساحة التخزين غير كافية. جرّب صورة أصغر.");
    return false;
  }
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}
function makeId() {
  return "BLG-" + Math.random().toString(36).slice(2, 6).toUpperCase() + "-" + String(Date.now()).slice(-4);
}
function formatDate(value) {
  return new Date(value).toLocaleDateString("ar-EG", {year:"numeric", month:"short", day:"numeric"});
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function statusClass(status) {
  return {"قيد المراجعة":"status-review","تم تحويله":"status-forwarded","جارٍ الحل":"status-progress","تم الحل":"status-resolved"}[status] || "status-review";
}
function renderReports() {
  const list = $("reportsList");
  const query = $("searchReports").value.trim().toLowerCase();
  const filter = $("statusFilter").value;
  const filtered = reports.filter(r => {
    const matchesQuery = [r.id, r.address, r.category, r.description].join(" ").toLowerCase().includes(query);
    return matchesQuery && (filter === "all" || r.status === filter);
  });
  list.innerHTML = filtered.map(r => `
    <article class="report-card">
      <div class="report-thumb">${r.image ? `<img src="${r.image}" alt="صورة البلاغ">` : "▧"}</div>
      <div class="report-card-content">
        <div class="report-card-top"><span class="report-id">${escapeHTML(r.id)}</span><span class="status-pill ${statusClass(r.status)}">${escapeHTML(r.status)}</span></div>
        <h3>${escapeHTML(r.category)}</h3><p>${escapeHTML(r.description)}</p>
        <div class="report-meta"><span>⌖ ${escapeHTML(r.address)}</span><span>${formatDate(r.createdAt)}</span></div>
        <div class="report-meta" style="margin-top:9px"><span>${r.lat && r.lng ? "تم تحديد الموقع على الخريطة" : "لا توجد إحداثيات"}</span><button type="button" data-view="${escapeHTML(r.id)}">تفاصيل البلاغ ←</button></div>
      </div>
    </article>`).join("");
  $("emptyState").classList.toggle("hidden", filtered.length !== 0);
  if (reports.length && filtered.length === 0) {
    $("emptyState").classList.remove("hidden");
    $("emptyState").querySelector("h3").textContent = "مفيش نتائج مطابقة";
    $("emptyState").querySelector("p").textContent = "جرّب تغيير كلمة البحث أو فلتر الحالة.";
    $("emptyState").querySelector("a").classList.add("hidden");
  } else {
    $("emptyState").querySelector("h3").textContent = "لسه مفيش بلاغات";
    $("emptyState").querySelector("p").textContent = "ابدأ بإرسال أول بلاغ، وهيظهر هنا علشان تقدر تتابعه.";
    $("emptyState").querySelector("a").classList.remove("hidden");
  }
  $("totalStat").textContent = reports.length.toLocaleString("ar-EG");
  $("pendingStat").textContent = reports.filter(r => r.status !== "تم الحل").length.toLocaleString("ar-EG");
  $("resolvedStat").textContent = reports.filter(r => r.status === "تم الحل").length.toLocaleString("ar-EG");
}
function initMap() {
  const mapElement = $("reportMap");
  if (!window.L || !mapElement) {
    mapElement.innerHTML = '<div style="padding:18px;font-size:12px">تعذر تحميل الخريطة. تأكد من اتصال الإنترنت ثم أعد تحميل الصفحة.</div>';
    return;
  }
  // Initial view: Egypt. User can click anywhere on the map to place the report pin.
  map = L.map("reportMap").setView([27.0, 30.8], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    maxZoom: 19
  }).addTo(map);
  map.on("click", e => setLocation(e.latlng.lat, e.latlng.lng, "تم تحديد المكان على الخريطة"));
  setTimeout(() => map.invalidateSize(), 250);
}
function setLocation(lat, lng, message) {
  $("latitude").value = lat.toFixed(6);
  $("longitude").value = lng.toFixed(6);
  if (map) {
    if (marker) marker.setLatLng([lat, lng]);
    else marker = L.marker([lat, lng]).addTo(map);
    map.setView([lat, lng], Math.max(map.getZoom(), 13));
  }
  $("locationStatus").textContent = message || `تم تحديد الموقع: ${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}
function resetImage() {
  selectedImage = "";
  $("photo").value = "";
  $("imagePreview").src = "";
  $("imagePreviewWrap").classList.add("hidden");
}
$("photo").addEventListener("change", event => {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) { showToast("اختار ملف صورة صالح."); resetImage(); return; }
  if (file.size > 5 * 1024 * 1024) { showToast("حجم الصورة أكبر من 5 ميجابايت."); resetImage(); return; }
  const reader = new FileReader();
  reader.onload = () => {
    selectedImage = reader.result;
    $("imagePreview").src = selectedImage;
    $("imageName").textContent = file.name;
    $("imagePreviewWrap").classList.remove("hidden");
  };
  reader.readAsDataURL(file);
});
$("removePhoto").addEventListener("click", resetImage);
$("description").addEventListener("input", () => $("charCount").textContent = $("description").value.length);
$("useLocation").addEventListener("click", () => {
  if (!navigator.geolocation) { showToast("المتصفح لا يدعم تحديد الموقع."); return; }
  $("locationStatus").textContent = "جارٍ تحديد موقعك...";
  navigator.geolocation.getCurrentPosition(pos => {
    setLocation(pos.coords.latitude, pos.coords.longitude, "تم تحديد موقعك الحالي");
    if (!$("address").value.trim()) $("address").value = "موقعي الحالي (يرجى كتابة العنوان)";
  }, () => {
    $("locationStatus").textContent = "تعذر تحديد الموقع. اسمح بالوصول للموقع أو اختره على الخريطة.";
    showToast("لم نتمكن من تحديد موقعك. تحقق من صلاحيات المتصفح.");
  }, {enableHighAccuracy:true, timeout:10000});
});
$("reportForm").addEventListener("submit", event => {
  event.preventDefault();
  if (!$("reportForm").reportValidity()) return;
  const report = {
    id: makeId(),
    category: $("category").value,
    description: $("description").value.trim(),
    address: $("address").value.trim(),
    lat: $("latitude").value,
    lng: $("longitude").value,
    image: selectedImage,
    status: "قيد المراجعة",
    createdAt: new Date().toISOString()
  };
  reports.unshift(report);
  if (!saveReports()) { reports.shift(); return; }
  renderReports();
  $("newReportId").textContent = report.id;
  $("reportDialog").showModal();
  $("reportForm").reset();
  $("charCount").textContent = "0";
  resetImage();
  $("latitude").value = ""; $("longitude").value = "";
  if (marker && map) { map.removeLayer(marker); marker = null; }
  $("locationStatus").textContent = "أو اضغط على الخريطة لاختيار المكان";
});
$("searchReports").addEventListener("input", renderReports);
$("statusFilter").addEventListener("change", renderReports);
$("reportsList").addEventListener("click", event => {
  const button = event.target.closest("[data-view]");
  if (!button) return;
  const report = reports.find(r => r.id === button.dataset.view);
  if (!report) return;
  const info = `رقم البلاغ: ${report.id}\\nالنوع: ${report.category}\\nالحالة: ${report.status}\\nالعنوان: ${report.address}\\nالتاريخ: ${formatDate(report.createdAt)}\\nالوصف: ${report.description}`;
  alert(info);
});
$("closeDialog").addEventListener("click", () => $("reportDialog").close());
$("goTracking").addEventListener("click", () => {
  $("reportDialog").close();
  location.hash = "tracking";
  $("searchReports").value = $("newReportId").textContent;
  renderReports();
  $("searchReports").value = "";
  renderReports();
});
$("menuToggle").addEventListener("click", () => document.querySelector(".nav-links").classList.toggle("open"));
document.querySelectorAll(".nav-links a").forEach(a => a.addEventListener("click", () => document.querySelector(".nav-links").classList.remove("open")));
$("year").textContent = new Date().getFullYear();
renderReports();
initMap();

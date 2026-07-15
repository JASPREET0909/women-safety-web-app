requireAuth();

const user = getUser();
document.getElementById('userName').textContent = user ? user.name.split(' ')[0] : 'there';

let map, userMarker, accuracyCircle;
let currentPosition = null;
let contactsCache = [];

/* ---------------- Toast ---------------- */
function showToast(message, isError = false) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = 'toast show' + (isError ? ' error' : '');
  setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ---------------- Map + geolocation ---------------- */
function initMap(lat, lng) {
  map = L.map('map', { zoomControl: true }).setView([lat, lng], 15);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19
  }).addTo(map);

  userMarker = L.circleMarker([lat, lng], {
    radius: 8, color: '#22D3B0', fillColor: '#22D3B0', fillOpacity: 1, weight: 2
  }).addTo(map).bindPopup('You are here');
}

function updatePosition(position) {
  const { latitude, longitude } = position.coords;
  currentPosition = { latitude, longitude };

  if (!map) {
    initMap(latitude, longitude);
  } else {
    userMarker.setLatLng([latitude, longitude]);
  }
}

function locationError() {
  showToast('Location access is off. Turn it on so Guardian can share where you are.', true);
}

if ('geolocation' in navigator) {
  navigator.geolocation.getCurrentPosition(updatePosition, locationError, { enableHighAccuracy: true });
  navigator.geolocation.watchPosition(updatePosition, locationError, { enableHighAccuracy: true });
} else {
  initMap(28.6139, 77.2090); // fallback view
  showToast('Your browser does not support location sharing.', true);
}

/* ---------------- SOS button (press & hold) ---------------- */
const sosButton = document.getElementById('sosButton');
const statusLine = document.getElementById('statusLine');
let holdTimer = null;

function armVisual(active) {
  sosButton.classList.toggle('triggered', active);
}

function startHold() {
  armVisual(true);
  holdTimer = setTimeout(triggerSOS, 1000);
}

function cancelHold() {
  clearTimeout(holdTimer);
  if (statusLine.textContent.includes('Sending') === false) armVisual(false);
}

sosButton.addEventListener('mousedown', startHold);
sosButton.addEventListener('touchstart', (e) => { e.preventDefault(); startHold(); }, { passive: false });
sosButton.addEventListener('mouseup', cancelHold);
sosButton.addEventListener('mouseleave', cancelHold);
sosButton.addEventListener('touchend', cancelHold);

async function triggerSOS() {
  statusLine.textContent = 'Sending alert…';
  statusLine.classList.remove('armed');

  const loc = currentPosition || { latitude: 28.6139, longitude: 77.2090 };

  try {
    const res = await api('/sos', {
      method: 'POST',
      body: { latitude: loc.latitude, longitude: loc.longitude, message: 'Emergency! I need help.' }
    });
    statusLine.textContent = `Alert sent to ${res.notifiedContacts} contact${res.notifiedContacts === 1 ? '' : 's'}`;
    const emailNote = res.emailedContacts > 0 ? ` (${res.emailedContacts} emailed for real)` : '';
    showToast(`SOS alert sent with your live location.${emailNote}`);
    loadHistory();
    loadStats();
  } catch (err) {
    statusLine.textContent = 'Alert failed to send';
    showToast(err.message, true);
  } finally {
    armVisual(false);
    setTimeout(() => {
      statusLine.textContent = 'Guardian is armed and ready';
      statusLine.classList.add('armed');
    }, 4000);
  }
}

/* ---------------- Tabs ---------------- */
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');

    if (btn.dataset.tab === 'places') loadPlaces();
  });
});

/* ---------------- Contacts ---------------- */
const contactsList = document.getElementById('contactsList');
const contactForm = document.getElementById('contactForm');

async function loadContacts() {
  try {
    contactsCache = await api('/contacts');
    renderContacts();
    document.getElementById('statContacts').textContent = contactsCache.length;
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderContacts() {
  if (contactsCache.length === 0) {
    contactsList.innerHTML = '<div class="empty-state">No emergency contacts yet. Add the first person you trust below.</div>';
    return;
  }
  contactsList.innerHTML = contactsCache.map(c => `
    <div class="contact-row">
      <div>
        <div class="name">${escapeHtml(c.name)}</div>
        <div class="meta">${escapeHtml(c.relation)} · ${escapeHtml(c.phone)}${c.email ? ' · ' + escapeHtml(c.email) : ''}</div>
      </div>
      <button class="remove-btn" data-id="${c.id}" title="Remove contact">✕</button>
    </div>
  `).join('');

  contactsList.querySelectorAll('.remove-btn').forEach(btn => {
    btn.addEventListener('click', () => removeContact(btn.dataset.id));
  });
}

contactForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('contactName').value.trim();
  const phone = document.getElementById('contactPhone').value.trim();
  const email = document.getElementById('contactEmail').value.trim();
  const relation = document.getElementById('contactRelation').value.trim();

  try {
    await api('/contacts', { method: 'POST', body: { name, phone, email, relation } });
    contactForm.reset();
    loadContacts();
    showToast('Contact added.');
  } catch (err) {
    showToast(err.message, true);
  }
});

async function removeContact(id) {
  try {
    await api(`/contacts/${id}`, { method: 'DELETE' });
    loadContacts();
  } catch (err) {
    showToast(err.message, true);
  }
}

/* ---------------- Alert history ---------------- */
const historyList = document.getElementById('historyList');

async function loadHistory() {
  try {
    const alerts = await api('/sos');
    if (alerts.length === 0) {
      historyList.innerHTML = '<div class="empty-state">No alerts sent yet — that\'s a good thing.</div>';
      return;
    }
    historyList.innerHTML = alerts.map(a => `
      <div class="alert-row">
        <div>
          <div class="name">${new Date(a.createdAt).toLocaleString()}</div>
          <div class="meta">${a.latitude.toFixed(4)}, ${a.longitude.toFixed(4)}</div>
        </div>
        <span class="pill ${a.status === 'active' ? 'active' : 'resolved'}">${a.status}</span>
      </div>
    `).join('');
  } catch (err) {
    showToast(err.message, true);
  }
}

async function loadStats() {
  try {
    const alerts = await api('/sos');
    document.getElementById('statAlerts').textContent = alerts.length;
    document.getElementById('statActive').textContent = alerts.filter(a => a.status === 'active').length;
  } catch (err) { /* silent */ }
}

/* ---------------- Nearby help ---------------- */
const placesList = document.getElementById('placesList');
let placesLoaded = false;

async function loadPlaces() {
  if (placesLoaded || !currentPosition) return;
  try {
    const places = await api(`/places/nearby?lat=${currentPosition.latitude}&lng=${currentPosition.longitude}`);
    placesLoaded = true;
    const icons = { police: '🚓', pharmacy: '💊', hospital: '🏥', help_center: '🤝' };
    placesList.innerHTML = places.map(p => `
      <div class="place-row">
        <div>
          <div class="name">${icons[p.type] || '📍'} ${escapeHtml(p.name)}</div>
          <div class="meta">${p.latitude.toFixed(4)}, ${p.longitude.toFixed(4)}</div>
        </div>
      </div>
    `).join('');

    places.forEach(p => {
      L.circleMarker([p.latitude, p.longitude], {
        radius: 6, color: '#FFB020', fillColor: '#FFB020', fillOpacity: 0.9, weight: 1
      }).addTo(map).bindPopup(p.name);
    });
  } catch (err) {
    showToast(err.message, true);
  }
}

/* ---------------- Fake call ---------------- */
const fakeCallBtn = document.getElementById('fakeCallBtn');
const fakeCallOverlay = document.getElementById('fakeCallOverlay');
const callStatus = document.getElementById('callStatus');
const acceptCallBtn = document.getElementById('acceptCallBtn');
const declineCallBtn = document.getElementById('declineCallBtn');
let ringInterval = null;
let audioCtx = null;

function ringtoneTick() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.35);
  } catch (e) { /* audio not available */ }
}

fakeCallBtn.addEventListener('click', () => {
  fakeCallOverlay.classList.add('show');
  callStatus.textContent = 'Incoming call…';
  ringInterval = setInterval(ringtoneTick, 1400);
  ringtoneTick();
  if (navigator.vibrate) navigator.vibrate([400, 200, 400]);
});

function endFakeCall() {
  clearInterval(ringInterval);
  setTimeout(() => fakeCallOverlay.classList.remove('show'), 600);
}

acceptCallBtn.addEventListener('click', () => {
  clearInterval(ringInterval);
  callStatus.textContent = '00:01';
  let seconds = 1;
  const timer = setInterval(() => {
    seconds++;
    const m = String(Math.floor(seconds / 60)).padStart(2, '0');
    const s = String(seconds % 60).padStart(2, '0');
    callStatus.textContent = `${m}:${s}`;
  }, 1000);
  declineCallBtn.onclick = () => { clearInterval(timer); endFakeCall(); };
});

declineCallBtn.addEventListener('click', endFakeCall);

/* ---------------- Logout ---------------- */
document.getElementById('logoutBtn').addEventListener('click', () => {
  clearSession();
  window.location.href = 'index.html';
});

/* ---------------- Utils ---------------- */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

/* ---------------- Smart Check-in ---------------- */
const checkinToggleBtn = document.getElementById('checkinToggleBtn');
const checkinStatus = document.getElementById('checkinStatus');
const checkinIntervalSelect = document.getElementById('checkinInterval');
const checkinGraceSelect = document.getElementById('checkinGrace');
const checkinOverlay = document.getElementById('checkinOverlay');
const checkinCountdown = document.getElementById('checkinCountdown');
const checkinImOkBtn = document.getElementById('checkinImOkBtn');

let checkinActive = false;
let checkinIntervalTimer = null;
let checkinGraceTimer = null;
let checkinGraceCountdownTimer = null;

function startCheckinJourney() {
  checkinActive = true;
  const intervalMin = parseFloat(checkinIntervalSelect.value);
  checkinToggleBtn.textContent = 'End journey';
  checkinStatus.textContent = `Journey active — checking in every ${intervalMin} min`;
  checkinStatus.classList.add('armed');
  checkinIntervalSelect.disabled = true;
  checkinGraceSelect.disabled = true;

  checkinIntervalTimer = setInterval(promptCheckin, intervalMin * 60 * 1000);
}

function stopCheckinJourney() {
  checkinActive = false;
  clearInterval(checkinIntervalTimer);
  clearTimeout(checkinGraceTimer);
  clearInterval(checkinGraceCountdownTimer);
  checkinOverlay.classList.remove('show');
  checkinToggleBtn.textContent = 'Start journey';
  checkinStatus.textContent = 'Not active';
  checkinStatus.classList.remove('armed');
  checkinIntervalSelect.disabled = false;
  checkinGraceSelect.disabled = false;
}

function promptCheckin() {
  checkinOverlay.classList.add('show');
  if (navigator.vibrate) navigator.vibrate([300, 100, 300]);

  const graceMin = parseFloat(checkinGraceSelect.value);
  let secondsLeft = graceMin * 60;
  updateCheckinCountdownText(secondsLeft);

  checkinGraceCountdownTimer = setInterval(() => {
    secondsLeft--;
    updateCheckinCountdownText(secondsLeft);
    if (secondsLeft <= 0) clearInterval(checkinGraceCountdownTimer);
  }, 1000);

  checkinGraceTimer = setTimeout(async () => {
    checkinOverlay.classList.remove('show');
    clearInterval(checkinGraceCountdownTimer);
    await sendMissedCheckinAlert();
  }, graceMin * 60 * 1000);
}

function updateCheckinCountdownText(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  checkinCountdown.textContent = `Respond within ${m}:${String(s).padStart(2, '0')}`;
}

checkinImOkBtn.addEventListener('click', () => {
  clearTimeout(checkinGraceTimer);
  clearInterval(checkinGraceCountdownTimer);
  checkinOverlay.classList.remove('show');
  showToast("Good to know you're okay — check-ins continue.");
});

async function sendMissedCheckinAlert() {
  showToast('No response to check-in — alerting your contacts.', true);
  const loc = currentPosition || { latitude: 28.6139, longitude: 77.2090 };
  try {
    const res = await api('/sos', {
      method: 'POST',
      body: { latitude: loc.latitude, longitude: loc.longitude, message: 'Missed a scheduled Guardian check-in — please make sure I am safe.' }
    });
    loadHistory();
    loadStats();
    showToast(`Missed check-in alert sent to ${res.notifiedContacts} contact${res.notifiedContacts === 1 ? '' : 's'}.`, true);
  } catch (err) {
    showToast(err.message, true);
  }
}

checkinToggleBtn.addEventListener('click', () => {
  if (checkinActive) {
    stopCheckinJourney();
  } else {
    startCheckinJourney();
  }
});

/* ---------------- Voice Emergency ---------------- */
const voiceToggleBtn = document.getElementById('voiceToggleBtn');
const voiceStatus = document.getElementById('voiceStatus');
const voiceConfirmOverlay = document.getElementById('voiceConfirmOverlay');
const voiceCountdown = document.getElementById('voiceCountdown');
const voiceConfirmBtn = document.getElementById('voiceConfirmBtn');
const voiceCancelBtn = document.getElementById('voiceCancelBtn');

let recognition = null;
let voiceListening = false;
let voiceAutoTimer = null;
let voiceAutoSeconds = 10;
let voiceAutoInterval = null;

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function initVoiceRecognition() {
  if (!SpeechRecognition) return null;
  const rec = new SpeechRecognition();
  rec.continuous = true;
  rec.interimResults = false;
  rec.lang = 'en-US';

  rec.onresult = (event) => {
    const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase();
    if (transcript.includes('help') || transcript.includes('emergency')) {
      triggerVoiceConfirmation();
    }
  };

  rec.onend = () => {
    if (voiceListening) rec.start(); // keep listening continuously
  };

  rec.onerror = (e) => {
    if (e.error === 'not-allowed') {
      showToast('Microphone access was blocked — allow it to use Voice Emergency.', true);
      stopVoiceListening();
    }
  };

  return rec;
}

function startVoiceListening() {
  if (!SpeechRecognition) {
    showToast('Voice recognition is not supported in this browser — try Chrome.', true);
    return;
  }
  recognition = recognition || initVoiceRecognition();
  voiceListening = true;
  recognition.start();
  voiceToggleBtn.textContent = '🎤 Stop listening';
  voiceStatus.textContent = 'Listening for "help" or "emergency"…';
  voiceStatus.classList.add('armed');
}

function stopVoiceListening() {
  voiceListening = false;
  if (recognition) recognition.stop();
  voiceToggleBtn.textContent = '🎤 Start listening';
  voiceStatus.textContent = 'Not listening';
  voiceStatus.classList.remove('armed');
}

voiceToggleBtn.addEventListener('click', () => {
  if (voiceListening) stopVoiceListening();
  else startVoiceListening();
});

function triggerVoiceConfirmation() {
  voiceConfirmOverlay.classList.add('show');
  voiceAutoSeconds = 10;
  voiceCountdown.textContent = `Sending SOS in ${voiceAutoSeconds}s unless you cancel`;
  if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 200]);

  voiceAutoInterval = setInterval(() => {
    voiceAutoSeconds--;
    voiceCountdown.textContent = `Sending SOS in ${voiceAutoSeconds}s unless you cancel`;
    if (voiceAutoSeconds <= 0) clearInterval(voiceAutoInterval);
  }, 1000);

  voiceAutoTimer = setTimeout(() => {
    voiceConfirmOverlay.classList.remove('show');
    triggerSOS();
  }, 10000);
}

voiceCancelBtn.addEventListener('click', () => {
  clearTimeout(voiceAutoTimer);
  clearInterval(voiceAutoInterval);
  voiceConfirmOverlay.classList.remove('show');
});

voiceConfirmBtn.addEventListener('click', () => {
  clearTimeout(voiceAutoTimer);
  clearInterval(voiceAutoInterval);
  voiceConfirmOverlay.classList.remove('show');
  triggerSOS();
});

/* ---------------- Init ---------------- */
loadContacts();
loadHistory();
loadStats();

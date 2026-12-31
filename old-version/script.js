
'use strict';

// FindIt frontend prototype.
// Reports are saved only in this browser using localStorage.
// A shared live service requires a backend and database.

const STORAGE_KEY = 'findit_demo_reports_v1';

const locations = {
  'Ground Floor': {
    'Classroom': [
      'BCA 1A','BCA 1B','BCA 1C','BCA 1D',
      'BCA 2A','BCA 2B','BCA 2C',
      'BCA 3A','BCA 3B','BCA 3C',
      'BBA 1A','BBA 1B','BBA 1C',
      'BBA 2A','BBA 2B','BBA 2C',
      'BBA 3A','BBA 3B','BBA 3C'
    ],
    'College facilities': [
      "Principal's Room",
      'Men’s washroom',
      'Corridor',
      'Vending Machine',
      "Teachers' eating area"
    ],
    'Outdoor / nearby': [
      'Starlight Cafe',
      'Volleyball Court',
      'Game Room'
    ],
    'Other': ['Other / Not sure']
  },

  'First Floor': {
    'Washroom': ['Ladies’ washroom','Gents’ washroom'],
    'Academic / staff': [
      'Faculty Room',
      'Medical Room',
      'IEDC Department',
      'Classroom',
      'Corridor'
    ],
    'Laboratory': [
      'Lab 1–3 (one room; sections 1, 2, 3)',
      'Lab 6'
    ],
    'Services': ['Xerox Centre'],
    'Other': ['Other / Not sure']
  },

  'Second Floor': {
    'Academic / staff': [
      'Classroom',
      'Faculty Room',
      'Corridor'
    ],
    'Hall': ['APJ Hall','BBA Hall'],
    'Department': ['Placement Department'],
    'Washroom': ['Ladies’ washroom'],
    'Other': ['Other / Not sure']
  },

  'Third Floor': {
    'General': ['Corridor','Other / Not sure']
  },

  'Fourth Floor': {
    'General': ['Corridor','Other / Not sure']
  },

  'Fifth Floor': {
    'Classroom / staff': [
      'Classroom',
      'Faculty Room',
      'Corridor'
    ],
    'Laboratory': [
      'Lab 9–10 (one room; two sections)'
    ],
    'Washroom': [
      'Ladies’ washroom',
      'Gents’ washroom'
    ],
    'Other': ['Other / Not sure']
  },

  'Sixth Floor': {
    'General': ['Corridor','Other / Not sure']
  },

  'Lift / staircase': {
    'Lift': ['Lift 1','Lift 2'],
    'Staircase': ['Staircase 1','Staircase 2'],
    'Other': ['Other / Not sure']
  },

  'Outside / campus grounds': {
    'Outdoor / nearby': [
      'Starlight Cafe',
      'Volleyball Court',
      'Game Room',
      'Other / Not sure'
    ]
  },

  'Other / not sure': {
    'Other': ['Other / Not sure']
  }
};

const $ = id => document.getElementById(id);

const state = {
  userType: '',
  campus: '',
  reportType: 'lost',
  imageData: ''
};

function getReports() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveReports(reports) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
}

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function showToast(message) {
  const toast = $('toast');

  toast.textContent = message;
  toast.classList.add('show');

  window.setTimeout(() => {
    toast.classList.remove('show');
  }, 2800);
}

function switchTab(name) {
  document.querySelectorAll('.tab').forEach(tab => {
    const active = tab.dataset.tab === name;

    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  $('reportPanel').classList.toggle('hidden', name !== 'report');
  $('browsePanel').classList.toggle('hidden', name !== 'browse');
  $('minePanel').classList.toggle('hidden', name !== 'mine');

  if (name === 'browse') renderReports();
  if (name === 'mine') renderMyReports();
}

function updateCampusSelection() {
  const userType = $('userType').value;
  const campus = $('campusSelect').value;

  state.userType = userType;
  state.campus = campus;

  $('setupMessage').textContent =
    'Choose your user type and campus to continue.';

  $('workspaceSection').classList.add('hidden');
  $('comingSection').classList.add('hidden');

  if (!userType || !campus) return;

  if (campus !== 'Ashram Campus') {
    $('comingTitle').textContent = `${campus} is coming soon.`;

    $('comingSection').classList.remove('hidden');

    $('setupMessage').textContent =
      'Detailed reporting is currently being developed for Ashram Campus.';

    $('comingSection').scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    });

    return;
  }

  $('workspaceEyebrow').textContent =
    `ASHRAM CAMPUS · ${userType.toUpperCase()}`;

  $('workspaceTitle').textContent =
    'Find it. Report it. Return it.';

  $('visitorFields').classList.toggle(
    'hidden',
    userType !== 'visitor'
  );

  $('workspaceSection').classList.remove('hidden');

  populateFloors();

  $('workspaceSection').scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
}

function populateFloors() {
  const floor = $('floorSelect');

  floor.innerHTML =
    '<option value="">Choose floor / area</option>';

  Object.keys(locations).forEach(name => {
    const option = document.createElement('option');

    option.value = name;
    option.textContent = name;

    floor.appendChild(option);
  });

  $('locationType').innerHTML =
    '<option value="">Choose location type</option>';

  $('specificLocation').innerHTML =
    '<option value="">Choose a specific place (optional)</option>';
}

function updateLocationTypes() {
  const floorName = $('floorSelect').value;
  const typeSelect = $('locationType');

  typeSelect.innerHTML =
    '<option value="">Choose location type</option>';

  $('specificLocation').innerHTML =
    '<option value="">Choose a specific place (optional)</option>';

  if (!locations[floorName]) return;

  Object.keys(locations[floorName]).forEach(type => {
    const option = document.createElement('option');

    option.value = type;
    option.textContent = type;

    typeSelect.appendChild(option);
  });
}

function updateSpecificLocations() {
  const floorName = $('floorSelect').value;
  const typeName = $('locationType').value;

  const select = $('specificLocation');

  select.innerHTML =
    '<option value="">Choose a specific place (optional)</option>';

  const options = locations[floorName]?.[typeName] || [];

  options.forEach(place => {
    const option = document.createElement('option');

    option.value = place;
    option.textContent = place;

    select.appendChild(option);
  });
}

function setReportType(type) {
  state.reportType = type;

  $('reportType').value = type;

  $('itemDateLabel').innerHTML =
    type === 'lost'
      ? 'Date lost <b>*</b>'
      : 'Date found <b>*</b>';

  document.querySelectorAll('.choice-card').forEach(card => {
    card.classList.toggle(
      'selected',
      card.dataset.reportType === type
    );
  });

  $('formMessage').textContent = '';
}

function handleImage() {
  const file = $('itemImage').files[0];

  state.imageData = '';

  $('imagePreview').classList.add('hidden');

  if (!file) return;

  if (!file.type.startsWith('image/')) {
    showToast('Please choose an image file.');
    $('itemImage').value = '';
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    showToast('Choose an image smaller than 2 MB for this preview.');
    $('itemImage').value = '';
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    state.imageData = reader.result;

    $('previewImage').src = state.imageData;

    $('imagePreview').classList.remove('hidden');
  };

  reader.readAsDataURL(file);
}

function validateVisitorContact(contact) {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phonePattern = /^[+()\d\s-]{7,20}$/;

  return emailPattern.test(contact) || phonePattern.test(contact);
}

function submitReport(event) {
  event.preventDefault();

  const isVisitor = state.userType === 'visitor';

  const itemName = $('itemName').value.trim();
  const description = $('itemDescription').value.trim();
  const date = $('itemDate').value;
  const floor = $('floorSelect').value;

  if (!itemName || !description || !date || !floor) {
    $('formMessage').textContent =
      'Please complete all required fields.';
    return;
  }

  const today = new Date().toISOString().slice(0, 10);

  if (date > today) {
    $('formMessage').textContent =
      'The lost/found date cannot be in the future.';
    return;
  }

  let visitorName = '';
  let contact = '';

  if (isVisitor) {
    visitorName = $('visitorName').value.trim();
    contact = $('visitorContact').value.trim();

    if (
      !visitorName ||
      !contact ||
      !validateVisitorContact(contact)
    ) {
      $('formMessage').textContent =
        'Visitors must enter their name and a valid email address or phone number.';
      return;
    }
  }

  const report = {
    id: `FI-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2,6).toUpperCase()}`,

    type: state.reportType,
    itemName,
    description,
    date,
    time: $('itemTime').value,

    campus: state.campus,
    floor,

    locationType: $('locationType').value,
    specificLocation: $('specificLocation').value,

    eventName: isVisitor
      ? $('eventName').value.trim()
      : '',

    eventDate: isVisitor
      ? $('eventDate').value
      : '',

    visitorName,
    contact,

    imageData: state.imageData,

    status: state.reportType === 'lost'
      ? 'Lost'
      : 'Found',

    createdAt: new Date().toISOString(),
    reporterType: state.userType
  };

  const reports = getReports();

  reports.unshift(report);

  try {
    saveReports(reports);
  } catch {
    $('formMessage').textContent =
      'This browser could not save the report. Try removing the image or using a smaller image.';
    return;
  }

  $('reportForm').reset();

  state.imageData = '';

  $('imagePreview').classList.add('hidden');

  $('formMessage').textContent =
    `Report saved in this browser preview. Reference: ${report.id}`;

  $('floorSelect').value = '';

  updateLocationTypes();

  setReportType('lost');

  showToast('Report saved in this browser preview.');

  renderReports();
}

function reportLocation(report) {
  return [
    report.campus,
    report.floor,
    report.specificLocation || report.locationType
  ].filter(Boolean).join(' · ');
}

function renderCard(report, allowActions = false) {
  const image = report.imageData
    ? `<img src="${report.imageData}" alt="Photo of ${escapeHTML(report.itemName)}">`
    : `<span aria-hidden="true">${report.type === 'lost' ? '⌕' : '✦'}</span>`;

  const statusClass =
    report.type === 'lost' ? 'lost' : 'found';

  const officeAction =
    report.status === 'Found'
      ? `<button class="mini-button" data-action="office" data-id="${escapeHTML(report.id)}">Mark at Principal's Office</button>`
      : '';

  const returnedAction =
    report.status === 'At Principal’s Office'
      ? `<button class="mini-button" data-action="returned" data-id="${escapeHTML(report.id)}">Mark returned</button>`
      : '';

  return `
    <article class="report-card">

      <div class="report-thumb">
        ${image}
      </div>

      <div class="report-card-content">

        <h4>${escapeHTML(report.itemName)}</h4>

        <p>${escapeHTML(report.description)}</p>

        <div class="report-meta">
          <span class="pill ${statusClass}">
            ${report.type === 'lost' ? 'LOST' : 'FOUND'}
          </span>

          <span class="pill">
            ${escapeHTML(report.status)}
          </span>
        </div>

        <p style="margin-top:8px">
          ${escapeHTML(reportLocation(report))}
        </p>

        <p>
          ${report.type === 'lost' ? 'Date lost: ' : 'Date found: '}
          ${escapeHTML(report.date)}
          · Ref: ${escapeHTML(report.id)}
        </p>

        ${report.eventName
          ? `<p>Event: ${escapeHTML(report.eventName)}${report.eventDate ? ` · Event date: ${escapeHTML(report.eventDate)}` : ''}</p>`
          : ''}

        ${allowActions
          ? `<div class="report-actions">${officeAction}${returnedAction}</div>`
          : ''}

      </div>
    </article>
  `;
}

function renderReports() {
  const query = $('searchReports').value.trim().toLowerCase();
  const filter = $('statusFilter').value;

  const reports = getReports().filter(report => {
    const text = `
      ${report.itemName}
      ${report.description}
      ${report.floor}
      ${report.specificLocation}
      ${report.eventName || ''}
    `.toLowerCase();

    const matchesText = text.includes(query);

    const matchesFilter =
      filter === 'all' ||
      (filter === 'lost' && report.type === 'lost') ||
      (filter === 'found' && report.type === 'found') ||
      (filter === 'office' &&
        report.status === 'At Principal’s Office') ||
      (filter === 'returned' &&
        report.status === 'Returned');

    return matchesText && matchesFilter;
  });

  $('reportList').innerHTML = reports.length
    ? reports.map(report => renderCard(report, true)).join('')
    : '<div class="empty-state">No matching reports yet. Be the first to submit a report.</div>';
}

function renderMyReports() {
  // This preview displays reports saved in this browser.
  // Real private account access must be handled by the backend.

  const reports = getReports();

  $('myReportList').innerHTML = reports.length
    ? reports.map(report => renderCard(report, true)).join('')
    : '<div class="empty-state">You have no reports in this browser preview yet.</div>';
}

function updateReportStatus(id, status) {
  const reports = getReports();

  const report = reports.find(item => item.id === id);

  if (!report) return;

  report.status = status;

  saveReports(reports);

  renderReports();
  renderMyReports();

  showToast(`Report status updated: ${status}`);
}


// EVENT LISTENERS

$('userType').addEventListener('change', updateCampusSelection);
$('campusSelect').addEventListener('change', updateCampusSelection);

$('floorSelect').addEventListener('change', updateLocationTypes);
$('locationType').addEventListener('change', updateSpecificLocations);

document.querySelectorAll('.choice-card').forEach(card => {
  card.addEventListener('click', () => {
    setReportType(card.dataset.reportType);
  });
});

$('reportForm').addEventListener('submit', submitReport);

$('itemImage').addEventListener('change', handleImage);

$('removeImageBtn').addEventListener('click', () => {
  $('itemImage').value = '';
  state.imageData = '';
  $('imagePreview').classList.add('hidden');
});

document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    switchTab(tab.dataset.tab);
  });
});

$('browseNav').addEventListener('click', () => {
  $('workspaceSection').classList.remove('hidden');
  switchTab('browse');

  $('workspaceSection').scrollIntoView({
    behavior: 'smooth'
  });
});

$('myReportsNav').addEventListener('click', () => {
  $('workspaceSection').classList.remove('hidden');
  switchTab('mine');

  $('workspaceSection').scrollIntoView({
    behavior: 'smooth'
  });
});

$('startReportBtn').addEventListener('click', () => {
  $('setupSection').scrollIntoView({
    behavior: 'smooth'
  });
});

$('browseHeroBtn').addEventListener('click', () => {
  if (!state.campus) {
    $('setupSection').scrollIntoView({
      behavior: 'smooth'
    });

    showToast('Choose a user type and campus first.');
  } else {
    $('workspaceSection').classList.remove('hidden');
    switchTab('browse');

    $('workspaceSection').scrollIntoView({
      behavior: 'smooth'
    });
  }
});

$('changeSelectionBtn').addEventListener('click', () => {
  $('setupSection').scrollIntoView({
    behavior: 'smooth'
  });
});

$('backToAshramBtn').addEventListener('click', () => {
  $('campusSelect').value = 'Ashram Campus';
  updateCampusSelection();
});

$('accountNav').addEventListener('click', () => {
  $('accountModal').showModal();
});

$('searchReports').addEventListener('input', renderReports);
$('statusFilter').addEventListener('change', renderReports);

document.addEventListener('click', event => {
  const button = event.target.closest('[data-action]');

  if (!button) return;

  if (button.dataset.action === 'office') {
    updateReportStatus(
      button.dataset.id,
      'At Principal’s Office'
    );
  }

  if (button.dataset.action === 'returned') {
    updateReportStatus(
      button.dataset.id,
      'Returned'
    );
  }
});

$('homeLink').addEventListener('click', event => {
  event.preventDefault();

  window.scrollTo({
    top: 0,
    behavior: 'smooth'
  });
});

setReportType('lost');

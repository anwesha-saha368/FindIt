import { useEffect, useState } from 'react'
import './App.css'
import Auth from './Auth'

const API = 'https://findit-backend-podu.onrender.com'

const campuses = [
  'Ashram Campus',
  'Gurukul Campus',
  'Management Campus',
  'Newtown Campus',
]

const locations = {
  'Ground Floor': [
    'BCA / BBA Classroom',
    "Principal's Room",
    "Men's Washroom",
    'Vending Machine',
    "Teachers' Sitting Area",
    'Corridor',
    'Volleyball Area',
    'Game Room',
    'Starlite Cafe',
    'Other / Not sure',
  ],
  'First Floor': [
    'BCA / BBA Classroom',
    'Faculty Room',
    'Medical Room',
    'IEDC Department',
    'Lab 1–3 (one room, three sections)',
    'Lab 6',
    'Xerox Centre',
    "Ladies' Washroom",
    "Gents' Washroom",
    'Corridor',
    'Other / Not sure',
  ],
  'Second Floor': [
    'BCA / BBA Classroom',
    'BCA Faculty Room',
    'APJ Hall',
    'BBA Hall',
    'Library',
    'Placement Department',
    "Ladies' Washroom",
    'Corridor',
    'Other / Not sure',
  ],
  'Third Floor': [
    'Corridor',
    'Other / Not sure',
  ],
  'Fourth Floor': [
    'Corridor',
    'Other / Not sure',
  ],
  'Fifth Floor': [
    'BCA 3C Classroom',
    'Q BBA Classroom',
    'Faculty Room',
    'Lab 9–10 (one room, two sections)',
    "Ladies' Washroom",
    "Gents' Washroom",
    'Corridor',
    'Other / Not sure',
  ],
  'Sixth Floor': [
    'Corridor',
    'Other / Not sure',
  ],
  'Lift / Staircase': [
    'Lift 1',
    'Lift 2',
    'Staircase 1',
    'Staircase 2',
  ],
}

function readLocalData(key, fallback = {}) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback
  } catch {
    return fallback
  }
}

function App() {
  const [userType, setUserType] = useState('Visitor')
  const [campus, setCampus] = useState('Ashram Campus')
  const [reportType, setReportType] = useState('Lost')
  const [itemName, setItemName] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState('')
  const [floor, setFloor] = useState('Ground Floor')
  const [location, setLocation] = useState('')
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [eventName, setEventName] = useState('')
  const [eventDate, setEventDate] = useState('')
  const [image, setImage] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All')
  const [editingId, setEditingId] = useState(null)

  const [currentUser, setCurrentUser] = useState(null)
  const [showAuth, setShowAuth] = useState(false)

  // Older reports remain in local storage.
  // They are kept visible but cannot be edited or deleted.
  const [legacyReports] = useState(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem('findit-reports')
      )

      return Array.isArray(saved)
        ? saved.map(report => ({
            ...report,
            isLegacy: true,
            canEdit: false,
          }))
        : []
    } catch {
      return []
    }
  })

  // Reports saved by the backend.
  const [serverReports, setServerReports] = useState([])

  const [loadingReports, setLoadingReports] = useState(true)
  const [serverMessage, setServerMessage] = useState('')

  // Visitor ownership tokens are private and stay in this browser.
  const [visitorTokens, setVisitorTokens] = useState(() =>
    readLocalData('findit-visitor-tokens')
  )

  // Private visitor details are kept locally for the report owner.
  const [visitorPrivateData, setVisitorPrivateData] = useState(() =>
    readLocalData('findit-visitor-private')
  )

  function saveVisitorTokens(updatedTokens) {
    setVisitorTokens(updatedTokens)

    localStorage.setItem(
      'findit-visitor-tokens',
      JSON.stringify(updatedTokens)
    )
  }

  function saveVisitorPrivateData(updatedData) {
    setVisitorPrivateData(updatedData)

    localStorage.setItem(
      'findit-visitor-private',
      JSON.stringify(updatedData)
    )
  }

  function getVisitorToken(id) {
    return visitorTokens[id] || ''
  }

  function getReportHeaders(id) {
    const token = getVisitorToken(id)

    return token
      ? { 'x-findit-owner-token': token }
      : {}
  }

  function mergePrivateDetails(report) {
    if (!report) return report

    const privateDetails = visitorPrivateData[report.id]

    if (!privateDetails || !visitorTokens[report.id]) {
      return report
    }

    return {
      ...report,
      ...privateDetails,
      canEdit: true,
    }
  }

  async function loadReports() {
    setLoadingReports(true)
    setServerMessage('')

    try {
      const response = await fetch(`${API}/api/reports`, {
        credentials: 'include',
      })

      if (!response.ok) {
        throw new Error('Could not load reports.')
      }

      const data = await response.json()

      const loadedReports = (data.reports || []).map(report => {
        const isVisitorOwner = Boolean(
          visitorTokens[report.id]
        )

        return mergePrivateDetails({
          ...report,
          canEdit: report.canEdit || isVisitorOwner,
          isLegacy: false,
        })
      })

      setServerReports(loadedReports)
    } catch (error) {
      console.error(error)
      setServerMessage(
        'Could not connect to the report server. Please check that the backend is running.'
      )
    } finally {
      setLoadingReports(false)
    }
  }

  // Restore login and load reports when the page opens.
  useEffect(() => {
    async function restoreSession() {
      try {
        const response = await fetch(`${API}/api/me`, {
          credentials: 'include',
        })

        if (response.ok) {
          const data = await response.json()

          setCurrentUser(data.user)

          setUserType(
            data.user.role === 'staff'
              ? 'IEM Staff'
              : 'IEM Student'
          )
        }
      } catch (error) {
        console.error('Could not restore login:', error)
      }
    }

    restoreSession()
    loadReports()
  }, [])

  // -------------------- AUTHENTICATION --------------------

  function handleLogin(user) {
    setCurrentUser(user)

    setUserType(
      user.role === 'staff'
        ? 'IEM Staff'
        : 'IEM Student'
    )

    setShowAuth(false)
    alert(`Welcome, ${user.name}!`)

    loadReports()
  }

  function handleVisitor() {
    setCurrentUser(null)
    setUserType('Visitor')
    setShowAuth(false)
  }

  async function handleLogout() {
    try {
      await fetch(`${API}/api/logout`, {
        method: 'POST',
        credentials: 'include',
      })
    } catch (error) {
      console.error(error)
    }

    setCurrentUser(null)
    setUserType('Visitor')
    setShowAuth(false)

    setServerReports(previous =>
      previous.map(report => ({
        ...report,
        canEdit: Boolean(visitorTokens[report.id]),
      }))
    )

    alert('You are now logged out.')
  }

  function chooseUserType(type) {
    if (type === 'Visitor') {
      setUserType('Visitor')
      return
    }

    if (!currentUser) {
      setShowAuth(true)
      alert('Please log in with your account first.')
      return
    }

    const requiredRole =
      type === 'IEM Staff' ? 'staff' : 'student'

    if (currentUser.role !== requiredRole) {
      alert('Please log in with the correct account type.')
      return
    }

    setUserType(type)
  }

  // -------------------- FORM FUNCTIONS --------------------

  function resetForm() {
    setItemName('')
    setDescription('')
    setDate('')
    setLocation('')
    setName('')
    setContact('')
    setEventName('')
    setEventDate('')
    setImage('')
    setEditingId(null)

    setUserType(
      currentUser
        ? currentUser.role === 'staff'
          ? 'IEM Staff'
          : 'IEM Student'
        : 'Visitor'
    )

    setReportType('Lost')
    setCampus('Ashram Campus')
    setFloor('Ground Floor')
  }

  function handleImage(event) {
    const file = event.target.files[0]

    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.')
      event.target.value = ''
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      alert('Please choose an image smaller than 2 MB.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()

    reader.onload = () => {
      setImage(reader.result)
    }

    reader.readAsDataURL(file)
  }

  function makeReportData() {
    return {
      type: reportType,
      itemName: itemName.trim(),
      description: description.trim(),
      date,
      campus,
      floor,
      location,
      name: userType === 'Visitor'
        ? name.trim()
        : 'IEM Member',
      contact: userType === 'Visitor'
        ? contact.trim()
        : '',
      eventName: userType === 'Visitor'
        ? eventName.trim()
        : '',
      eventDate: userType === 'Visitor'
        ? eventDate
        : '',
      image,
      status: reportType,
    }
  }

  // -------------------- CREATE / UPDATE REPORT --------------------

  async function submitReport(event) {
    event.preventDefault()

    if (!location) {
      alert('Please select the location.')
      return
    }

    if (userType !== 'Visitor' && !currentUser) {
      alert('Please log in before submitting an IEM member report.')
      setShowAuth(true)
      return
    }

    if (userType === 'Visitor' && (!name.trim() || !contact.trim())) {
      alert('Please enter your name and contact details.')
      return
    }

    const reportData = makeReportData()

    try {
      let response

      if (editingId !== null) {
        const existingReport = serverReports.find(
          report => report.id === editingId
        )

        if (!existingReport || !existingReport.canEdit) {
          alert('You do not have permission to edit this report.')
          return
        }

        response = await fetch(
          `${API}/api/reports/${editingId}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...getReportHeaders(editingId),
            },
            credentials: 'include',
            body: JSON.stringify(reportData),
          }
        )
      } else {
        response = await fetch(`${API}/api/reports`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(reportData),
        })
      }

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Could not save your report.')
        return
      }

      if (editingId === null) {
        const savedReport = data.report

        // Save visitor ownership token privately.
        if (data.visitorOwnerToken) {
          saveVisitorTokens({
            ...visitorTokens,
            [savedReport.id]: data.visitorOwnerToken,
          })

          saveVisitorPrivateData({
            ...visitorPrivateData,
            [savedReport.id]: {
              name: reportData.name,
              contact: reportData.contact,
              eventName: reportData.eventName,
              eventDate: reportData.eventDate,
            },
          })
        }

        setServerReports(previous => [
          mergePrivateDetails({
            ...savedReport,
            canEdit: Boolean(
              data.visitorOwnerToken || currentUser
            ),
            isLegacy: false,
          }),
          ...previous,
        ])

        alert('Your report has been submitted!')
      } else {
        const updatedReport = mergePrivateDetails({
          ...data.report,
          ...reportData,
          id: editingId,
          canEdit: true,
          isLegacy: false,
        })

        setServerReports(previous =>
          previous.map(report =>
            report.id === editingId
              ? updatedReport
              : report
          )
        )

        if (userType === 'Visitor') {
          saveVisitorPrivateData({
            ...visitorPrivateData,
            [editingId]: {
              name: reportData.name,
              contact: reportData.contact,
              eventName: reportData.eventName,
              eventDate: reportData.eventDate,
            },
          })
        }

        alert('Your report has been updated!')
      }

      resetForm()
    } catch (error) {
      console.error(error)

      alert(
        'Could not connect to the server. Please check that the backend is running.'
      )
    }
  }

  // -------------------- EDIT REPORT --------------------

  function startEdit(report) {
    if (report.isLegacy || !report.canEdit) {
      alert('You cannot edit this report.')
      return
    }

    setEditingId(report.id)

    setUserType(
      report.name === 'IEM Member'
        ? currentUser
          ? currentUser.role === 'staff'
            ? 'IEM Staff'
            : 'IEM Student'
          : 'Visitor'
        : 'Visitor'
    )

    setCampus(report.campus || 'Ashram Campus')
    setReportType(report.type || 'Lost')
    setItemName(report.itemName || '')
    setDescription(report.description || '')
    setDate(report.date || '')
    setFloor(report.floor || 'Ground Floor')
    setLocation(report.location || '')

    setName(report.name === 'IEM Member'
      ? ''
      : report.name || ''
    )

    setContact(report.contact || '')
    setEventName(report.eventName || '')
    setEventDate(report.eventDate || '')
    setImage(report.image || '')

    document.getElementById('report')?.scrollIntoView({
      behavior: 'smooth',
    })
  }

  // -------------------- DELETE REPORT --------------------

  async function deleteReport(report) {
    if (report.isLegacy || !report.canEdit) {
      alert('You cannot delete this report.')
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to delete this report? This cannot be undone.'
    )

    if (!confirmed) return

    try {
      const response = await fetch(
        `${API}/api/reports/${report.id}`,
        {
          method: 'DELETE',
          headers: getReportHeaders(report.id),
          credentials: 'include',
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Could not delete the report.')
        return
      }

      setServerReports(previous =>
        previous.filter(item => item.id !== report.id)
      )

      if (editingId === report.id) {
        resetForm()
      }

      if (visitorTokens[report.id]) {
        const updatedTokens = { ...visitorTokens }
        delete updatedTokens[report.id]
        saveVisitorTokens(updatedTokens)
      }

      if (visitorPrivateData[report.id]) {
        const updatedPrivateData = { ...visitorPrivateData }
        delete updatedPrivateData[report.id]
        saveVisitorPrivateData(updatedPrivateData)
      }

      alert('The report has been deleted.')
    } catch (error) {
      console.error(error)
      alert('Could not connect to the server.')
    }
  }

  // -------------------- UPDATE STATUS --------------------

  async function updateStatus(report, status) {
    if (report.isLegacy || !report.canEdit) {
      alert('Only the report creator can update its status.')
      return
    }

    try {
      const response = await fetch(
        `${API}/api/reports/${report.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...getReportHeaders(report.id),
          },
          credentials: 'include',
          body: JSON.stringify({ status }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        alert(data.message || 'Could not update the status.')
        return
      }

      setServerReports(previous =>
        previous.map(item =>
          item.id === report.id
            ? { ...item, status }
            : item
        )
      )
    } catch (error) {
      console.error(error)
      alert('Could not connect to the server.')
    }
  }

  // -------------------- REPORT DISPLAY --------------------

  const allReports = [
    ...serverReports,
    ...legacyReports,
  ]

  const visibleReports = allReports.filter(report => {
    const matchesSearch =
      (report.itemName || '')
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (report.description || '')
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (report.location || '')
        .toLowerCase()
        .includes(search.toLowerCase())

    const matchesFilter =
      filter === 'All' || report.type === filter

    return matchesSearch && matchesFilter
  })

  // -------------------- WEBSITE --------------------

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#home">
          <span className="brand-icon">F</span>

          <span>
            <strong>IEM's FindIt</strong>
            <small>LOST & FOUND PORTAL</small>
          </span>
        </a>

        <nav>
          <a href="#home">Home</a>
          <a href="#report">Report an Item</a>
          <a href="#browse">Browse Reports</a>
        </nav>

        {currentUser ? (
          <div>
            <span className="nav-tag">
              {currentUser.name}
            </span>

            <button
              type="button"
              className="secondary-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowAuth(!showAuth)}
          >
            Login / Register
          </button>
        )}
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-content">
            <span className="eyebrow">
              THE IEM LOST & FOUND COMMUNITY
            </span>

            <h1>
              Lost something?
              <br />
              <em>Let's find it.</em>
            </h1>

            <p>
              A campus community platform to report, discover and
              reunite lost belongings with their owners.
            </p>

            <div className="hero-actions">
              <a className="primary-button" href="#report">
                Report an Item →
              </a>

              <a className="secondary-button" href="#browse">
                Browse Reports
              </a>
            </div>
          </div>

          <div className="hero-note">
            <span>01 / 02</span>

            <p>
              One campus. One community. A better way to find what matters.
            </p>
          </div>
        </section>

        {showAuth && (
          <Auth
            onLogin={handleLogin}
            onVisitor={handleVisitor}
          />
        )}

        <section className="campus-section">
          <div>
            <span className="eyebrow">GET STARTED</span>
            <h2>Choose your campus</h2>

            <p>
              Select the campus where the item was lost or found.
            </p>
          </div>

          <div className="campus-control">
            <label htmlFor="campus">CAMPUS</label>

            <select
              id="campus"
              value={campus}
              onChange={event => {
                setCampus(event.target.value)
                setFloor('Ground Floor')
                setLocation('')
              }}
            >
              {campuses.map(place => (
                <option key={place}>{place}</option>
              ))}
            </select>

            {campus !== 'Ashram Campus' && (
              <small>
                Basic reporting is available. Detailed campus locations
                are coming soon.
              </small>
            )}
          </div>
        </section>

        <section className="report-section" id="report">
          <div className="section-heading">
            <span className="eyebrow">
              {editingId !== null
                ? 'EDIT YOUR REPORT'
                : 'MAKE A REPORT'}
            </span>

            <h2>
              {editingId !== null
                ? 'Update the details.'
                : 'Tell us what happened.'}
            </h2>

            <p>
              {editingId !== null
                ? 'Make your changes and save the updated report.'
                : 'Fill in the details so the campus community can help.'}
            </p>
          </div>

          <form
            className="report-form"
            onSubmit={submitReport}
          >
            <div className="form-group">
              <label>I AM A</label>

              <div className="choice-row">
                {['IEM Student', 'IEM Staff', 'Visitor'].map(type => (
                  <button
                    type="button"
                    key={type}
                    className={
                      userType === type
                        ? 'choice active'
                        : 'choice'
                    }
                    onClick={() => chooseUserType(type)}
                  >
                    {type}
                  </button>
                ))}
              </div>

              {currentUser && (
                <small>
                  Logged in as {currentUser.name} (
                  {currentUser.role === 'staff'
                    ? 'IEM Staff'
                    : 'IEM Student'}).
                </small>
              )}
            </div>

            <div className="form-group">
              <label>REPORT TYPE</label>

              <div className="choice-row">
                {['Lost', 'Found'].map(type => (
                  <button
                    type="button"
                    key={type}
                    className={
                      reportType === type
                        ? 'choice active'
                        : 'choice'
                    }
                    onClick={() => setReportType(type)}
                  >
                    {type === 'Lost'
                      ? 'I lost an item'
                      : 'I found an item'}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label htmlFor="itemName">ITEM NAME *</label>

                <input
                  id="itemName"
                  value={itemName}
                  onChange={event => setItemName(event.target.value)}
                  placeholder="e.g. Black water bottle"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="date">
                  DATE {reportType === 'Lost' ? 'LOST' : 'FOUND'} *
                </label>

                <input
                  id="date"
                  type="date"
                  value={date}
                  onChange={event => setDate(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="description">
                ITEM DESCRIPTION *
              </label>

              <textarea
                id="description"
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Describe the item. Include its colour, brand or other identifying details."
                rows="4"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="image">
                ITEM PHOTO (OPTIONAL)
              </label>

              <input
                id="image"
                type="file"
                accept="image/*"
                onChange={handleImage}
              />

              {image && (
                <div>
                  <img
                    className="image-preview"
                    src={image}
                    alt="Item preview"
                  />

                  {editingId !== null && (
                    <small>
                      Current photo is kept unless you choose a replacement.
                    </small>
                  )}
                </div>
              )}
            </div>

            <div className="form-group">
              <label>WHERE DID IT HAPPEN?</label>

              <div className="form-grid">
                <div>
                  <label htmlFor="floor">FLOOR / AREA *</label>

                  <select
                    id="floor"
                    value={floor}
                    onChange={event => {
                      setFloor(event.target.value)
                      setLocation('')
                    }}
                    required
                  >
                    {Object.keys(locations).map(place => (
                      <option key={place}>{place}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="location">
                    SPECIFIC LOCATION *
                  </label>

                  <select
                    id="location"
                    value={location}
                    onChange={event => setLocation(event.target.value)}
                    required
                  >
                    <option value="">Choose a location</option>

                    {(campus === 'Ashram Campus'
                      ? locations[floor] || ['Other / Not sure']
                      : ['Other / Not sure']
                    ).map(place => (
                      <option key={place}>{place}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {userType === 'Visitor' && (
              <div className="visitor-fields">
                <h3>Visitor information</h3>

                <p>
                  Visitors can report items without creating an account.
                </p>

                <div className="form-grid">
                  <div className="form-group">
                    <label htmlFor="visitorName">
                      YOUR NAME *
                    </label>

                    <input
                      id="visitorName"
                      value={name}
                      onChange={event => setName(event.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="contact">
                      EMAIL OR PHONE *
                    </label>

                    <input
                      id="contact"
                      value={contact}
                      onChange={event => setContact(event.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="eventName">
                      EVENT / HACKATHON NAME
                    </label>

                    <input
                      id="eventName"
                      value={eventName}
                      onChange={event => setEventName(event.target.value)}
                      placeholder="If applicable"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="eventDate">
                      EVENT DATE
                    </label>

                    <input
                      id="eventDate"
                      type="date"
                      value={eventDate}
                      onChange={event => setEventDate(event.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            <button
              className="submit-button"
              type="submit"
            >
              {editingId !== null
                ? 'Save Changes →'
                : `Submit ${reportType} Report →`}
            </button>

            {editingId !== null && (
              <button
                className="secondary-button"
                type="button"
                onClick={resetForm}
              >
                Cancel Editing
              </button>
            )}

            <p className="form-note">
              Please do not include passwords, private identification
              numbers or other sensitive information in your report.
            </p>
          </form>
        </section>

        <section className="browse-section" id="browse">
          <div className="section-heading">
            <span className="eyebrow">CAMPUS COMMUNITY</span>

            <h2>Recent reports</h2>

            <p>
              Look through reports submitted by the community.
            </p>
          </div>

          <div className="browse-controls">
            <input
              type="search"
              placeholder="Search items or locations..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />

            <select
              value={filter}
              onChange={event => setFilter(event.target.value)}
            >
              <option>All</option>
              <option>Lost</option>
              <option>Found</option>
            </select>
          </div>

          {serverMessage && (
            <p className="form-note" role="status">
              {serverMessage}
            </p>
          )}

          {loadingReports ? (
            <div className="empty-state">
              <h3>Loading reports...</h3>
            </div>
          ) : visibleReports.length === 0 ? (
            <div className="empty-state">
              <span>✳</span>
              <h3>No reports found yet.</h3>

              <p>
                Be the first to submit a lost or found item report.
              </p>
            </div>
          ) : (
            <div className="report-grid">
              {visibleReports.map(report => (
                <article
                  className="report-card"
                  key={report.id}
                >
                  {report.image && (
                    <img
                      src={report.image}
                      alt={report.itemName}
                    />
                  )}

                  <div className="report-card-content">
                    <span className="report-type">
                      {report.type}
                    </span>

                    <h3>{report.itemName}</h3>

                    <p>{report.description}</p>

                    <div className="report-details">
                      <span>{report.campus}</span>

                      <span>
                        {report.floor} · {report.location}
                      </span>

                      <span>
                        {report.type === 'Lost'
                          ? 'Lost on: '
                          : 'Found on: '}
                        {report.date}
                      </span>
                    </div>

                    <label htmlFor={`status-${report.id}`}>
                      STATUS
                    </label>

                    <select
                      id={`status-${report.id}`}
                      value={report.status || report.type}
                      disabled={!report.canEdit}
                      onChange={event =>
                        updateStatus(report, event.target.value)
                      }
                    >
                      <option value="Lost">Lost</option>
                      <option value="Found">Found</option>
                      <option value="At Principal's Office">
                        At Principal's Office
                      </option>
                      <option value="Returned">Returned</option>
                    </select>

                    {report.canEdit ? (
                      <div className="report-actions">
                        <button
                          className="secondary-button"
                          type="button"
                          onClick={() => startEdit(report)}
                        >
                          Edit Report
                        </button>

                        <button
                          className="delete-button"
                          type="button"
                          onClick={() => deleteReport(report)}
                        >
                          Delete Report
                        </button>
                      </div>
                    ) : (
                      <small className="form-note">
                        {report.isLegacy
                          ? 'Older report · Read only'
                          : 'Only the report creator can edit or delete this report.'}
                      </small>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="footer">
        <strong>IEM's FindIt</strong>

        <p>A campus lost-and-found initiative.</p>

        <small>
          Made for the IEM Kolkata community.
        </small>
      </footer>
    </div>
  )
}

export default App
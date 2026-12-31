
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import session from 'express-session'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

// -------------------- SETUP --------------------

const serverDirectory = path.dirname(fileURLToPath(import.meta.url))

dotenv.config({
  path: path.join(serverDirectory, '.env'),
})

const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY
console.log(
  'Supabase URL format:',
  new URL(SUPABASE_URL).pathname
)

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error('Supabase environment variables are missing.')
}

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SECRET_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  }
)

const app = express()
const PORT = process.env.PORT || 5000

const accountsFile = path.join(serverDirectory, 'data', 'accounts.json')
const reportsFile = path.join(serverDirectory, 'data', 'reports.json')

// -------------------- LEGACY DATA --------------------

async function readLegacyFile(file, key) {
  try {
    const content = await fs.readFile(file, 'utf8')
    const parsed = JSON.parse(content)

    return Array.isArray(parsed[key]) ? parsed[key] : []
  } catch (error) {
    if (error.code === 'ENOENT') return []

    console.error(`Could not read ${file}:`, error)
    throw error
  }
}

// Migrate existing JSON accounts and reports.
// Original JSON files are never deleted or modified.

async function migrateLegacyData() {
  const oldAccounts = await readLegacyFile(accountsFile, 'accounts')
  const oldReports = await readLegacyFile(reportsFile, 'reports')

  if (oldAccounts.length > 0) {
    const accountRows = oldAccounts
      .filter(account =>
        account.id &&
        account.name &&
        account.role &&
        account.email &&
        account.instituteIdHash &&
        account.password
      )
      .map(account => ({
        id: account.id,
        name: account.name,
        role: account.role,
        institute_id_hash: account.instituteIdHash,
        email: account.email,
        password_hash: account.password,
        created_at: account.createdAt || new Date().toISOString(),
      }))

    if (accountRows.length > 0) {
      const { error } = await supabase
        .from('accounts')
        .upsert(accountRows, { onConflict: 'id' })

      if (error) {
        console.error('Account migration warning:', error.message)
      } else {
        console.log('Legacy accounts migrated or already present.')
      }
    }
  }

  if (oldReports.length > 0) {
    const reportRows = oldReports
      .filter(report => report.id)
      .map(report => {
        const {
          ownerAccountId,
          visitorOwnerTokenHash,
          visitorContact,
          contact,
          phone,
          email,
          name,
          eventName,
          eventDate,
          ...publicData
        } = report

        return {
          id: report.id,
          public_data: publicData,
          private_data: {
            visitorContact,
            contact,
            phone,
            email,
            name,
            eventName,
            eventDate,
          },
          owner_type: ownerAccountId ? 'account' : 'visitor',
          owner_id:
            ownerAccountId ||
            visitorOwnerTokenHash ||
            `legacy-${report.id}`,
          created_at: report.createdAt || new Date().toISOString(),
          updated_at: report.updatedAt || report.createdAt || new Date().toISOString(),
        }
      })

    if (reportRows.length > 0) {
      const { error } = await supabase
        .from('reports')
        .upsert(reportRows, { onConflict: 'id' })

      if (error) {
        console.error('Report migration warning:', error.message)
      } else {
        console.log('Legacy reports migrated or already present.')
      }
    }
  }
}

// -------------------- MIDDLEWARE --------------------

app.use(express.json({ limit: '3mb' }))

app.set('trust proxy', 1)

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}))

app.use(session({
  secret:
    process.env.SESSION_SECRET ||
    crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 24 * 60 * 60 * 1000,
  },
}))

// -------------------- HELPER FUNCTIONS --------------------

function hashInstituteId(value) {
  return crypto
    .createHash('sha256')
    .update(value.trim().toUpperCase())
    .digest('hex')
}

function hashVisitorToken(value) {
  return crypto
    .createHash('sha256')
    .update(value)
    .digest('hex')
}

function publicAccount(account) {
  return {
    id: account.id,
    name: account.name,
    role: account.role,
    email: account.email,
  }
}

function publicReport(report, canEdit = false) {
  return {
    ...report.public_data,
    id: report.id,
    createdAt: report.created_at,
    updatedAt: report.updated_at,
    canEdit,
  }
}

function canManageReport(req, report) {
  if (
    req.session.accountId &&
    report.owner_type === 'account' &&
    report.owner_id === req.session.accountId
  ) {
    return true
  }

  const visitorToken = req.get('x-findit-owner-token')

  if (
    visitorToken &&
    report.owner_type === 'visitor' &&
    report.owner_id === hashVisitorToken(visitorToken)
  ) {
    return true
  }

  return false
}

async function findAccountById(id) {
  if (!id) return null

  const { data, error } = await supabase
    .from('accounts')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (error) throw error

  return data
}

const publicReportFields = [
  'itemName',
  'description',
  'type',
  'campus',
  'floor',
  'location',
  'date',
  'image',
  'status',
]

const privateReportFields = [
  'name',
  'contact',
  'visitorContact',
  'phone',
  'email',
  'eventName',
  'eventDate',
]

function pickFields(source, fields) {
  const result = {}

  for (const field of fields) {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      result[field] = source[field]
    }
  }

  return result
}

// -------------------- REGISTER --------------------

app.post('/api/register', async (req, res) => {
  try {
    const {
      name,
      role,
      instituteId,
      email,
      password,
      confirmPassword,
    } = req.body

    if (
      !name ||
      !role ||
      !instituteId ||
      !email ||
      !password ||
      !confirmPassword
    ) {
      return res.status(400).json({
        message: 'Please fill in all required fields.',
      })
    }

    if (!['student', 'staff'].includes(role)) {
      return res.status(400).json({
        message: 'Choose Student or Staff.',
      })
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: 'Password must contain at least 8 characters.',
      })
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: 'Passwords do not match.',
      })
    }

    const cleanEmail = email.trim().toLowerCase()
    const cleanId = instituteId.trim().replace(/\s+/g, '')

    if (role === 'student') {
      if (!/^\d{15}$/.test(cleanId)) {
        return res.status(400).json({
          message: 'Student registration number must contain exactly 15 digits.',
        })
      }

      const registrationYear = cleanId.slice(3, 7)

      const emailMatch = cleanEmail.match(
        /^([a-z]+)\.([a-z]+)(\d{4})(?:\.\d+)?@iem\.edu\.in$/i
      )

      if (!emailMatch) {
        return res.status(400).json({
          message: 'Enter the student email in the required IEM format.',
        })
      }

      if (emailMatch[3] !== registrationYear) {
        return res.status(400).json({
          message: 'The year in your email must match your registration number.',
        })
      }
    }

    const cleanIdHash = hashInstituteId(cleanId)

    const { data: existingEmail, error: emailError } = await supabase
      .from('accounts')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle()

    if (emailError) throw emailError

    const { data: existingId, error: idError } = await supabase
      .from('accounts')
      .select('id')
      .eq('institute_id_hash', cleanIdHash)
      .maybeSingle()

    if (idError) throw idError

    if (existingEmail || existingId) {
      return res.status(409).json({
        message: 'This email or institute ID is already registered.',
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const { error } = await supabase
      .from('accounts')
      .insert({
        name: name.trim(),
        role,
        institute_id_hash: cleanIdHash,
        email: cleanEmail,
        password_hash: passwordHash,
      })

    if (error) {
      if (error.code === '23505') {
        return res.status(409).json({
          message: 'This email or institute ID is already registered.',
        })
      }

      throw error
    }

    return res.status(201).json({
      message: 'Account created. Email verification is not active yet.',
    })
  } catch (error) {
    console.error('Registration error:', error.message)

    return res.status(500).json({
      message: 'Could not create your account.',
    })
  }
})

// -------------------- LOGIN --------------------

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({
        message: 'Enter your email and password.',
      })
    }

    const { data: account, error } = await supabase
      .from('accounts')
      .select('*')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle()

    if (error) throw error

    if (!account) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    const passwordMatches = await bcrypt.compare(
      password,
      account.password_hash
    )

    if (!passwordMatches) {
      return res.status(401).json({
        message: 'Invalid email or password.',
      })
    }

    req.session.accountId = account.id

    return res.json({
      message: 'Login successful.',
      user: publicAccount(account),
    })
  } catch (error) {
    console.error('Login error:', error.message)

    return res.status(500).json({
      message: 'Could not log in.',
    })
  }
})

// -------------------- CHECK LOGIN --------------------

app.get('/api/me', async (req, res) => {
  try {
    const account = await findAccountById(req.session.accountId)

    if (!account) {
      return res.status(401).json({
        message: 'You are not logged in.',
      })
    }

    return res.json({
      user: publicAccount(account),
    })
  } catch (error) {
    console.error('Account check error:', error.message)

    return res.status(500).json({
      message: 'Could not check your login.',
    })
  }
})

// -------------------- LOGOUT --------------------

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid')

    res.json({
      message: 'Logged out successfully.',
    })
  })
})

// -------------------- GET REPORTS --------------------

app.get('/api/reports', async (req, res) => {
  try {
    const { data: reports, error } = await supabase
      .from('reports')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    const safeReports = reports.map(report => ({
      ...publicReport(
        report,
        Boolean(
          req.session.accountId &&
          report.owner_type === 'account' &&
          report.owner_id === req.session.accountId
        )
      ),
    }))

    return res.json({ reports: safeReports })
  } catch (error) {
    console.error('Get reports error:', error.message)

    return res.status(500).json({
      message: 'Could not load reports.',
    })
  }
})

// -------------------- CREATE REPORT --------------------

app.post('/api/reports', async (req, res) => {
  try {
    const reportData = req.body

    if (
      !reportData ||
      typeof reportData !== 'object' ||
      Array.isArray(reportData)
    ) {
      return res.status(400).json({
        message: 'Invalid report details.',
      })
    }

    if (
      !reportData.itemName ||
      !reportData.description ||
      !reportData.date ||
      !reportData.location
    ) {
      return res.status(400).json({
        message: 'Please provide all required report details.',
      })
    }

    const account = await findAccountById(req.session.accountId)

    let visitorOwnerToken = null
    let ownerType = 'account'
    let ownerId = account?.id

    if (!account) {
      visitorOwnerToken = crypto.randomBytes(32).toString('hex')
      ownerType = 'visitor'
      ownerId = hashVisitorToken(visitorOwnerToken)
    }

    const publicData = pickFields(reportData, publicReportFields)
    const privateData = pickFields(reportData, privateReportFields)

    const { data: newReport, error } = await supabase
      .from('reports')
      .insert({
        public_data: publicData,
        private_data: privateData,
        owner_type: ownerType,
        owner_id: ownerId,
      })
      .select('*')
      .single()

    if (error) throw error

    return res.status(201).json({
      report: publicReport(newReport, Boolean(account)),
      visitorOwnerToken,
      message: 'Report created successfully.',
    })
  } catch (error) {
    console.error('Create report error:', error.message)

    return res.status(500).json({
      message: 'Could not save the report.',
    })
  }
})

// -------------------- EDIT REPORT --------------------

app.patch('/api/reports/:id', async (req, res) => {
  try {
    const { data: report, error: findError } = await supabase
      .from('reports')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle()

    if (findError) throw findError

    if (!report) {
      return res.status(404).json({
        message: 'Report not found.',
      })
    }

    if (!canManageReport(req, report)) {
      return res.status(403).json({
        message: 'Only the person who created this report can edit it.',
      })
    }

    const updatedPublicData = {
      ...report.public_data,
      ...pickFields(req.body, publicReportFields),
    }

    const updatedPrivateData = {
      ...report.private_data,
      ...pickFields(req.body, privateReportFields),
    }

    const { data: updatedReport, error } = await supabase
      .from('reports')
      .update({
        public_data: updatedPublicData,
        private_data: updatedPrivateData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single()

    if (error) throw error

    return res.json({
      report: publicReport(updatedReport, true),
      message: 'Report updated successfully.',
    })
  } catch (error) {
    console.error('Edit report error:', error.message)

    return res.status(500).json({
      message: 'Could not update the report.',
    })
  }
})

// -------------------- DELETE REPORT --------------------

app.delete('/api/reports/:id', async (req, res) => {
  try {
    const { data: report, error: findError } = await supabase
      .from('reports')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle()

    if (findError) throw findError

    if (!report) {
      return res.status(404).json({
        message: 'Report not found.',
      })
    }

    if (!canManageReport(req, report)) {
      return res.status(403).json({
        message: 'Only the person who created this report can delete it.',
      })
    }

    const { error } = await supabase
      .from('reports')
      .delete()
      .eq('id', req.params.id)

    if (error) throw error

    return res.json({
      message: 'Report deleted successfully.',
    })
  } catch (error) {
    console.error('Delete report error:', error.message)

    return res.status(500).json({
      message: 'Could not delete the report.',
    })
  }
})

// -------------------- START SERVER --------------------

async function startServer() {
  await migrateLegacyData()

  app.listen(PORT, () => {
    console.log(`FindIt backend running at http://localhost:${PORT}`)
    console.log('Supabase database connection configured.')
  })
}

startServer().catch(error => {
  console.error('Could not start FindIt:', error.message)
  process.exit(1)
})

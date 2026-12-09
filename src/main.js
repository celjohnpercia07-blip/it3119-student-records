import './style.css'
import { supabase } from './supabaseClient.js'

const $ = (id) => document.getElementById(id)
const authArea = $('auth-area')
const authForm = $('auth-form')
const authStatus = $('auth-status')
const mainApp = $('main-app')
const userDisplay = $('user-display')
const studentForm = $('student-form')
const rows = $('student-rows')
const listStatus = $('list-status')
const formStatus = $('form-status')
const courseSelect = $('scourse')
const searchInput = $('search-input')

let currentUser = null
let students = []
let courses = []

function showMessage(element, message, type = '') {
  element.textContent = message
  element.className = 'status' + (type ? ' ' + type : '')
}

function setSignedInView(signedIn) {
  authArea.classList.toggle('hidden', signedIn)
  mainApp.classList.toggle('hidden', !signedIn)
  $('signout-btn').classList.toggle('hidden', !signedIn)
  document.querySelector('.topbar .account').classList.toggle('hidden', !signedIn)
}

async function loadCourses() {
  const { data, error } = await supabase.from('courses')
    .select('course_id, course_name, course_code')
    .order('course_name')
  if (error) throw error
  courses = data || []
  courseSelect.innerHTML = '<option value="">Select course</option>'
  courses.forEach(course => {
    const option = document.createElement('option')
    option.value = String(course.course_id)
    option.textContent = course.course_code ? course.course_code + ' — ' + course.course_name : course.course_name
    courseSelect.appendChild(option)
  })
  $('total-courses').textContent = String(courses.length)
}

async function verifyAdministrator(user) {
  const { data, error } = await supabase.from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

async function handleSession(session) {
  currentUser = session?.user || null
  if (!currentUser) {
    setSignedInView(false)
    students = []
    rows.innerHTML = '<tr><td colspan="6" class="empty">Sign in to view student records.</td></tr>'
    return
  }

  try {
    const isAdmin = await verifyAdministrator(currentUser)
    if (!isAdmin) {
      await supabase.auth.signOut()
      currentUser = null
      setSignedInView(false)
      showMessage(authStatus, 'This account is not registered as an administrator. Please use an authorized Celjohn admin account.', 'error')
      return
    }
    setSignedInView(true)
    userDisplay.textContent = currentUser.email || 'Administrator'
    await loadCourses()
    await loadStudents()
  } catch (error) {
    setSignedInView(false)
    showMessage(authStatus, 'Access check failed: ' + error.message, 'error')
  }
}

async function loadStudents() {
  if (!currentUser) return
  showMessage(listStatus, 'Loading student records...')
  const { data, error } = await supabase.from('students')
    .select('id, student_no, first_name, last_name, email, course, year_level, course_id')
    .order('student_no', { ascending: true })
  if (error) {
    showMessage(listStatus, 'Unable to load records: ' + error.message, 'error')
    return
  }
  students = data || []
  $('total-students').textContent = String(students.length)
  renderStudents()
}

function makeCell(text, className = '') {
  const cell = document.createElement('td')
  cell.textContent = text || '—'
  if (className) cell.className = className
  return cell
}

function renderStudents() {
  const query = searchInput.value.trim().toLowerCase()
  const filtered = students.filter(student => [
    student.student_no, student.first_name, student.last_name,
    student.email, student.course, student.year_level
  ].some(value => String(value ?? '').toLowerCase().includes(query)))

  rows.innerHTML = ''
  if (!filtered.length) {
    rows.innerHTML = '<tr><td colspan="6" class="empty">' +
      (students.length ? 'No matching student records.' : 'No student records found.') +
      '</td></tr>'
    showMessage(listStatus, students.length + ' student record(s)')
    return
  }

  filtered.forEach(student => {
    const tr = document.createElement('tr')
    tr.appendChild(makeCell(student.student_no))
    const nameCell = document.createElement('td')
    nameCell.className = 'student-name'
    nameCell.textContent = [student.first_name, student.last_name].filter(Boolean).join(' ') || '—'
    tr.appendChild(nameCell)

    const course = courses.find(item => Number(item.course_id) === Number(student.course_id))
    const courseCell = document.createElement('td')
    const pill = document.createElement('span')
    pill.className = 'course-pill'
    pill.textContent = course?.course_code || student.course || course?.course_name || 'Not assigned'
    courseCell.appendChild(pill)
    tr.appendChild(courseCell)

    tr.appendChild(makeCell(student.year_level ? student.year_level + (Number(student.year_level) === 1 ? 'st' : Number(student.year_level) === 2 ? 'nd' : Number(student.year_level) === 3 ? 'rd' : 'th') : '—'))
    tr.appendChild(makeCell(student.email))
    const actionCell = document.createElement('td')
    const actions = document.createElement('div')
    actions.className = 'action-group'
    const edit = document.createElement('button')
    edit.type = 'button'
    edit.className = 'button button-edit'
    edit.textContent = 'Edit'
    edit.addEventListener('click', () => startEdit(student.id))
    const del = document.createElement('button')
    del.type = 'button'
    del.className = 'button button-delete'
    del.textContent = 'Delete'
    del.addEventListener('click', () => deleteStudent(student.id))
    actions.append(edit, del)
    actionCell.appendChild(actions)
    tr.appendChild(actionCell)
    rows.appendChild(tr)
  })
  showMessage(listStatus, filtered.length + ' of ' + students.length + ' student record(s)')
}

function resetStudentForm() {
  studentForm.reset()
  $('edit-id').value = ''
  $('form-heading').textContent = 'Add New Student'
  $('save-btn').textContent = 'Save Student'
  $('cancel-edit').classList.add('hidden')
  showMessage(formStatus, '')
}

function startEdit(id) {
  const student = students.find(item => String(item.id) === String(id))
  if (!student) return
  $('edit-id').value = student.id
  $('snum').value = student.student_no || ''
  $('first-name').value = student.first_name || ''
  $('last-name').value = student.last_name || ''
  $('semail').value = student.email || ''
  $('year-level').value = student.year_level == null ? '' : String(student.year_level)
  courseSelect.value = student.course_id == null ? '' : String(student.course_id)
  $('form-heading').textContent = 'Edit Student Record'
  $('save-btn').textContent = 'Update Student'
  $('cancel-edit').classList.remove('hidden')
  $('snum').scrollIntoView({ behavior: 'smooth', block: 'center' })
}

async function deleteStudent(id) {
  const student = students.find(item => String(item.id) === String(id))
  if (!student || !window.confirm('Delete student ' + student.student_no + '? This cannot be undone.')) return
  const { error } = await supabase.from('students').delete().eq('id', id)
  if (error) {
    showMessage(listStatus, 'Delete failed: ' + error.message, 'error')
    return
  }
  if ($('edit-id').value === String(id)) resetStudentForm()
  showMessage(listStatus, 'Student record deleted.', 'success')
  await loadStudents()
}

authForm.addEventListener('submit', async event => {
  event.preventDefault()
  showMessage(authStatus, 'Signing in...')
  const { data, error } = await supabase.auth.signInWithPassword({
    email: $('email').value.trim(),
    password: $('password').value
  })
  if (error) {
    showMessage(authStatus, error.message, 'error')
    return
  }
  showMessage(authStatus, 'Signed in successfully.', 'success')
  await handleSession(data.session)
})

$('signout-btn').addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut()
  if (error) showMessage(listStatus, error.message, 'error')
  else await handleSession(null)
})

studentForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (!currentUser) return
  const selectedCourse = courses.find(item => String(item.course_id) === courseSelect.value)
  const record = {
    student_no: $('snum').value.trim(),
    first_name: $('first-name').value.trim(),
    last_name: $('last-name').value.trim(),
    email: $('semail').value.trim() || null,
    course: selectedCourse?.course_name || null,
    course_id: selectedCourse ? selectedCourse.course_id : null,
    year_level: $('year-level').value ? Number($('year-level').value) : null
  }
  const id = $('edit-id').value
  showMessage(formStatus, id ? 'Updating student...' : 'Saving student...')
  const result = id
    ? await supabase.from('students').update(record).eq('id', id)
    : await supabase.from('students').insert(record)
  if (result.error) {
    showMessage(formStatus, 'Save failed: ' + result.error.message, 'error')
    return
  }
  resetStudentForm()
  showMessage(formStatus, 'Student record saved successfully.', 'success')
  await loadStudents()
})

$('cancel-edit').addEventListener('click', resetStudentForm)
searchInput.addEventListener('input', renderStudents)

supabase.auth.onAuthStateChange((_event, session) => {
  setTimeout(() => handleSession(session), 0)
})
supabase.auth.getSession().then(({ data, error }) => {
  if (error) showMessage(authStatus, error.message, 'error')
  else handleSession(data.session)
})

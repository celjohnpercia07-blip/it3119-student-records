import './style.css'
import { supabase } from './supabaseClient.js'

const authArea = document.getElementById('auth-area')
const authForm = document.getElementById('auth-form')
const email = document.getElementById('email')
const password = document.getElementById('password')
const registerBtn = document.getElementById('register-btn')
const authStatus = document.getElementById('auth-status')
const mainApp = document.getElementById('main-app')
const userDisplay = document.getElementById('user-display')
const signoutBtn = document.getElementById('signout-btn')
const studentForm = document.getElementById('student-form')
const editId = document.getElementById('edit-id')
const snum = document.getElementById('snum')
const sname = document.getElementById('sname')
const semail = document.getElementById('semail')
const scourse = document.getElementById('scourse')
const formHeading = document.getElementById('form-heading')
const formStatus = document.getElementById('form-status')
const cancelEdit = document.getElementById('cancel-edit')
const listStatus = document.getElementById('list-status')
const list = document.getElementById('list')

let currentUser = null

function msg(el, text, isErr=false) {
  el.textContent = text
  el.className = isErr ? 'error' : 'success'
}

async function checkSession() {
  const { data: { session } } = await supabase.auth.getSession()
  currentUser = session?.user
  if (currentUser) {
    authArea.classList.add('hidden')
    mainApp.classList.remove('hidden')
    userDisplay.textContent = currentUser.email
    loadStudents()
  } else {
    authArea.classList.remove('hidden')
    mainApp.classList.add('hidden')
    list.innerHTML = ''
  }
}

async function loadStudents() {
  if (!currentUser) return
  msg(listStatus, 'Loading...')
  
  const { data, error } = await supabase
    .from('students')
    .select('*')
    .order('full_name')
  
  if (error) return msg(listStatus, `Error: ${error.message}`, true)
  
  list.innerHTML = ''
  if (!data.length) return msg(listStatus, 'No records yet — add one below!')
  
  msg(listStatus, `${data.length} record(s) found`)
  data.forEach(s => {
    const div = document.createElement('div')
    div.className = 'item'
    div.innerHTML = `
      <strong>${s.student_no} — ${s.full_name}</strong>
      ${s.email ? '📧 ' + s.email : ''} ${s.course ? '📖 ' + s.course : ''}
      <br>
      <button class="edit" data-id="${s.id}">✏️ Edit</button>
      <button class="del" data-id="${s.id}">🗑️ Delete</button>
    `
    list.appendChild(div)
  })
  
  document.querySelectorAll('.edit').forEach(b => 
    b.onclick = () => startEdit(b.dataset.id))
  document.querySelectorAll('.del').forEach(b => 
    b.onclick = () => deleteStudent(b.dataset.id))
}

async function startEdit(id) {
  const { data, error } = await supabase
    .from('students').select('*').eq('id', id).single()
  if (error) return msg(formStatus, 'Load failed', true)
  
  editId.value = data.id
  snum.value = data.student_no
  sname.value = data.full_name
  semail.value = data.email || ''
  scourse.value = data.course || ''
  formHeading.textContent = 'Edit Student'
  cancelEdit.classList.remove('hidden')
}

function resetForm() {
  studentForm.reset()
  editId.value = ''
  formHeading.textContent = 'Add Student'
  cancelEdit.classList.add('hidden')
  formStatus.textContent = ''
}

async function deleteStudent(id) {
  if (!confirm('Delete this record?')) return
  const { error } = await supabase.from('students').delete().eq('id', id)
  if (error) msg(listStatus, 'Delete failed', true)
  loadStudents()
}

authForm.onsubmit = async e => {
  e.preventDefault()
  msg(authStatus, 'Signing in...')
  const { error } = await supabase.auth.signInWithPassword({
    email: email.value.trim(),
    password: password.value
  })
  msg(authStatus, error ? `Error: ${error.message}` : 'Welcome back!', !!error)
  checkSession()
}

registerBtn.onclick = async () => {
  if (password.value.length < 6) 
    return msg(authStatus, 'Password needs 6+ characters', true)
  msg(authStatus, 'Creating account...')
  const { error } = await supabase.auth.signUp({
    email: email.value.trim(),
    password: password.value
  })
  msg(authStatus, error ? `Error: ${error.message}` : 'Account created! Please sign in.', !!error)
}

signoutBtn.onclick = async () => {
  await supabase.auth.signOut()
  checkSession()
}

studentForm.onsubmit = async e => {
  e.preventDefault()
  const record = {
    student_no: snum.value.trim(),
    full_name: sname.value.trim(),
    email: semail.value.trim() || null,
    course: scourse.value.trim() || null
  }
  
  let result
  if (editId.value) {
    result = await supabase.from('students').update(record).eq('id', editId.value)
  } else {
    result = await supabase.from('students').insert(record)
  }
  
  if (result.error) msg(formStatus, `Error: ${result.error.message}`, true)
  else {
    msg(formStatus, '✅ Saved successfully!')
    resetForm()
    loadStudents()
  }
}

cancelEdit.onclick = resetForm

supabase.auth.onAuthStateChange(checkSession)
checkSession()

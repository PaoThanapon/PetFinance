import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const RC = '.firebaserc'
const saved = existsSync(RC) ? JSON.parse(readFileSync(RC, 'utf8')).projects?.default : undefined
const project = process.argv[2] ?? saved

const stop = (message) => {
  console.error(`\n${message}`)
  process.exit(1)
}
if (!project) stop('ใส่ Project ID ของ Firebase ด้วย เช่น  npm run deploy -- petfinance-1234')

const run = (command, args, options = {}) =>
  spawnSync('npx', ['--no-install', command, ...args], { shell: process.platform === 'win32', ...options })

function show(command, ...args) {
  if (run(command, args, { stdio: 'inherit' }).status !== 0) stop('หยุดตรงนี้ก่อน ดูข้อความด้านบนว่าติดอะไร')
}
function ask(...args) {
  const { stdout } = run('firebase', [...args, '--project', project, '--json'], { encoding: 'utf8' })
  const reply = JSON.parse(stdout || '{}')
  if (reply.status !== 'success') stop(`Firebase ตอบว่า: ${reply.error ?? 'ไม่ทราบสาเหตุ'}`)
  return reply.result
}

show('firebase', 'login')

const [app] = ask('apps:list', 'WEB')
const { appId } = app ?? ask('apps:create', 'WEB', 'PetFinance')
const { sdkConfig } = ask('apps:sdkconfig', 'WEB', appId)

writeFileSync(RC, JSON.stringify({ projects: { default: project } }, null, 2) + '\n')
writeFileSync('.env.production.local', `VITE_FIREBASE_CONFIG='${JSON.stringify(sdkConfig)}'\n`)

show('tsc', '--noEmit')
show('vite', 'build')
show('firebase', 'deploy', '--only', 'firestore,hosting', '--project', project)

console.log(`\nเสร็จแล้ว เปิดเว็บได้ที่ https://${sdkConfig.authDomain}`)

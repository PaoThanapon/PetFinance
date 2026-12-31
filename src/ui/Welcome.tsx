import { type FormEvent, type ReactNode, useEffect, useState } from 'react'
import { acceptInvite, readInvite, signUp } from '../data/groups'
import type { Invite } from '../data/model'
import { signIn } from '../data/session'
import type { Uid } from '../domain/bill'
import { Room } from './Room'
import { CodeEntry } from './bits'
import { explain } from './errors'

function useSubmit(run: () => Promise<void>) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    setBusy(true)
    setError('')
    try {
      await run()
    } catch (err) {
      setError(explain(err))
    }
    setBusy(false)
  }
  return { busy, error, submit }
}

const Page = (props: { say: string; children: ReactNode }) => (
  <>
    <Room kind="cat" level={2} pose="happy" say={props.say} />
    <main className="pg">{props.children}</main>
  </>
)

const inApp = navigator.userAgent.match(/\bLine\/|FBAN|FBAV|Instagram/)

function OpenOutside({ code }: { code: string | null }) {
  const url = new URL(location.origin)
  if (code) url.searchParams.set('join', code)
  url.searchParams.set('openExternalBrowser', '1')
  return (
    <>
      <p>Google ไม่ให้ล็อกอินจากในแอปแชต ต้องเปิดหน้านี้ในเบราว์เซอร์ก่อน</p>
      {inApp?.[0].startsWith('Line') ? (
        <a className="button" href={url.href}>
          เปิดในเบราว์เซอร์
        </a>
      ) : (
        <p>กดเมนูของแอปแล้วเลือกเปิดใน Safari หรือ Chrome</p>
      )}
    </>
  )
}

export function SignIn({ code }: { code: string | null }) {
  const invited = code !== null
  const { busy, error, submit } = useSubmit(signIn)
  return (
    <Page say={invited ? 'มีคนชวนมาเลี้ยงหนูด้วยกันนะ' : 'วันนี้ใครมาหาหนูนะ'}>
      <h1>{invited ? 'มีคนชวนคุณมาช่วยเลี้ยงแมว' : 'PetFinance'}</h1>
      <p>{invited ? 'เข้าสู่ระบบก่อน แล้วจะเห็นว่าใครชวน' : 'จดรายจ่าย หารบิล แล้วเลี้ยงแมวไปด้วยกัน'}</p>
      {inApp ? (
        <OpenOutside code={code} />
      ) : (
        <button type="button" className="main" disabled={busy} onClick={() => submit()}>
          เข้าสู่ระบบด้วย Google
        </button>
      )}
      <p className="err" role="alert">
        {error}
      </p>
    </Page>
  )
}

const NameField = (props: { value: string; onChange: (v: string) => void }) => (
  <label>
    ชื่อของคุณ
    <input maxLength={20} required value={props.value} onChange={(e) => props.onChange(e.target.value)} />
  </label>
)

export function SignUp(props: { uid: Uid; suggestedName: string; onCode: (code: string) => void }) {
  const { uid, suggestedName } = props
  const [name, setName] = useState(suggestedName)
  const [petName, setPetName] = useState('')
  const { busy, error, submit } = useSubmit(() => signUp(uid, name.trim(), petName.trim()))
  return (
    <Page say="ตั้งชื่อให้หนูหน่อยนะ">
      <form className="pg" onSubmit={submit}>
        <h1>เริ่มเลี้ยงน้อง</h1>
        <NameField value={name} onChange={setName} />
        <label>
          ตั้งชื่อแมว
          <input
            maxLength={20}
            required
            placeholder="เช่น โมจิ"
            value={petName}
            onChange={(e) => setPetName(e.target.value)}
          />
        </label>
        <button className="main" disabled={busy || !name.trim() || !petName.trim()}>
          เริ่มเลี้ยงเลย
        </button>
        <p className="err" role="alert">
          {error}
        </p>
        <p>
          <small>เริ่มคนเดียวได้เลย จะชวนอีกคนมาช่วยเลี้ยงเมื่อไรก็ได้</small>
        </p>
      </form>
      <CodeEntry onCode={props.onCode} />
    </Page>
  )
}

export function Join(props: { uid: Uid; code: string; suggestedName: string; onDone: () => void }) {
  const { uid, code, onDone } = props
  const [invite, setInvite] = useState<Invite | null | undefined>()
  const [name, setName] = useState(props.suggestedName)
  const [loadError, setLoadError] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    await acceptInvite(uid, name.trim(), invite!)
    onDone()
  })
  useEffect(() => {
    readInvite(code).then(setInvite, (e) => setLoadError(explain(e)))
  }, [code])

  if (loadError || invite === null)
    return (
      <Page say="หาคำชวนไม่เจอเลย">
        <h1>{loadError || 'คำชวนนี้ใช้ไม่ได้แล้ว'}</h1>
        {!loadError && <p>อาจหมดอายุ ถูกยกเลิก หรือมีคนใช้ไปแล้ว ขอลิงก์ใหม่จากคนที่ชวนได้เลย</p>}
        <button type="button" className="main" onClick={onDone}>
          ไปต่อโดยไม่ใช้คำชวน
        </button>
      </Page>
    )
  if (!invite) return <Page say="กำลังดูคำชวนให้นะ">{null}</Page>
  return (
    <Page say={`มาเลี้ยง${invite.petName}ด้วยกันนะ`}>
      <form className="pg" onSubmit={submit}>
        <h1>
          {invite.from}ชวนคุณมาช่วยเลี้ยง
          <wbr />
          {invite.petName}
        </h1>
        <div className="debt">
          <b>เลี้ยงด้วยกันแล้ว อีกฝ่ายจะเห็น</b>
          <p>รายการที่คุณเพิ่มเขาไว้ และวันนี้คุณจดแล้วหรือยัง</p>
          <b className="gap" style={{ display: 'block' }}>
            อีกฝ่ายจะไม่เห็น
          </b>
          <p>รายจ่ายส่วนตัวของคุณ ทั้งของเก่าและของใหม่</p>
        </div>
        <NameField value={name} onChange={setName} />
        <button className="main" disabled={busy || !name.trim()}>
          เข้าร่วม
        </button>
        <p className="err" role="alert">
          {error}
        </p>
        <button type="button" className="text" onClick={onDone}>
          ไม่รับคำชวน
        </button>
      </form>
    </Page>
  )
}

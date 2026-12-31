import { EntryGone, NothingToOffset } from '../data/entries'
import { AlreadyPaired } from '../data/groups'
import { UnsentWrites } from '../data/session'

export function explain(e: unknown): string {
  if (e instanceof NothingToOffset) return 'รายการที่เลือกเพิ่งถูกเคลียร์ไปแล้ว ลองเลือกใหม่'
  if (e instanceof EntryGone) return 'รายการนี้เพิ่งถูกลบไปแล้ว'
  if (e instanceof AlreadyPaired) return 'คุณเลี้ยงกับคนอื่นอยู่แล้ว ต้องออกจากกลุ่มเดิมก่อน'
  if (e instanceof UnsentWrites) return 'ยังมีรายการที่ส่งไม่เสร็จ ต่อเน็ตแล้วลองออกจากระบบอีกครั้ง'
  switch ((e as { code?: string }).code) {
    case 'unavailable':
    case 'auth/network-request-failed':
      return 'ต่อเน็ตไม่ได้ ลองใหม่เมื่อมีสัญญาณ'
    case 'permission-denied':
      return 'บันทึกไม่ได้ ข้อมูลอาจเพิ่งถูกอีกคนเปลี่ยน ลองเปิดใหม่อีกครั้ง'
    case 'resource-exhausted':
      return 'วันนี้ใช้โควตาฟรีครบแล้ว ลองใหม่พรุ่งนี้'
    case 'auth/unauthorized-domain':
      return 'โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication'
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'ยังไม่ได้เปิดล็อกอินด้วย Google ใน Firebase'
    default:
      console.error(e)
      return 'มีบางอย่างผิดพลาด ลองใหม่อีกครั้ง'
  }
}

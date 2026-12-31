import type { PetKind } from '../domain/pet'

export function petMarkup(k: PetKind, l: number): string {
  const P = {
      cat: ['#fff0dc', '#edd2b4', '#5a3527', '#7a4a37'],
      dog: ['#e99b4a', '#cf7c30', '#8d4a1f', '#fff3e2'],
      rabbit: ['#fff', '#e4dcd8', '#b9aaa5', '#f7b9b4'],
    }[k],
    [a, b, c, d] = P
  const ears = {
    cat: `<g class="earL"><path d="M147 128q-4-46 6-54 14 4 38 32z" fill="${c}"/><path d="M155 114q-2-22 3-27 9 5 19 18z" fill="#d98d7c"/></g><path d="M253 128q4-46-6-54-14 4-38 32z" fill="${c}"/><path d="M245 114q2-22-3-27-9 5-19 18z" fill="#d98d7c"/>`,
    dog: '',
    rabbit: `<g transform="translate(0 35) scale(1 .7)"><g class="earL"><path d="M172 116c-22-34-24-78-8-82s28 40 26 78z" fill="${a}"/><path d="M174 106c-12-26-15-56-8-60s15 30 16 58z" fill="${d}"/></g><path d="M228 116c22-34 24-78 8-82s-28 40-26 78z" fill="${b}"/><path d="M226 106c12-26 15-56 8-60s-15 30-16 58z" fill="${d}"/></g>`,
  }[k]
  const flop =
    k == 'dog'
      ? `<g class="earL"><path d="M160 108c-26-6-38 22-34 52 2 16 20 16 26 2 5-14 6-36 8-54z" fill="${c}"/></g><path d="M240 108c26-6 38 22 34 52-2 16-20 16-26 2-5-14-6-36-8-54z" fill="${c}"/>`
      : ''
  const mask =
    k == 'cat'
      ? `<path d="M200 118c22 0 34 22 32 42-2 18-16 28-32 28s-30-10-32-28c-2-20 10-42 32-42z" fill="${d}"/>`
      : k == 'dog'
        ? `<path d="M200 104c8 18 6 30 20 44 14 12 6 40-20 40s-34-28-20-40c14-14 12-26 20-44z" fill="${d}"/>`
        : `<ellipse cx="200" cy="172" rx="22" ry="14" fill="#f3ebe8"/>`
  const iris = k == 'cat' ? '#3f8fe0' : k == 'dog' ? '#4b2715' : '#7a2f3a',
    ey = (x: number) =>
      `<ellipse cx="${x}" cy="151" rx="11" ry="12.5" fill="${k == 'cat' ? '#eaf5ff' : iris}"/>${k == 'cat' ? `<circle cx="${x}" cy="152" r="9.5" fill="${iris}"/><ellipse cx="${x}" cy="152" rx="5" ry="8" fill="#1d120e"/>` : ''}<circle cx="${x + 4}" cy="146" r="3.6" fill="#fff"/>`
  const mouthInk = k == 'cat' ? '#2c1710' : '#5a3527'
  const tail = {
    cat: `<path d="M232 264c44 6 66-20 56-52-3-10-18-7-16 4 4 20-10 30-36 26z" fill="${c}"/>`,
    dog: `<path d="M230 262c34 0 56-22 54-46-1-12-16-12-20-2-6 16-18 24-36 26z" fill="${b}"/>`,
    rabbit: `<circle cx="250" cy="258" r="17" fill="${b}"/>`,
  }[k]
  const s = Math.min(1.12, 0.9 + l * 0.03)
  return `<ellipse cx="204" cy="283" rx="66" ry="9" fill="#5a2a1433"/><g transform="translate(${200 - 200 * s} ${282 - 282 * s}) scale(${s})"><g id="hop"><g class="tail">${tail}</g>
  <g class="body"><path d="M200 172c36 0 56 48 56 82 0 22-24 28-56 28s-56-6-56-28c0-34 20-82 56-82z" fill="${a}"/><path d="M216 176c26 12 40 48 40 78 0 22-24 28-50 28 26-20 28-70 10-106z" fill="${b}"/><ellipse cx="196" cy="236" rx="22" ry="30" fill="${k == 'dog' ? d : '#fff'}" opacity=".7"/>
  <ellipse cx="176" cy="276" rx="21" ry="10.5" fill="${k == 'cat' ? c : k == 'dog' ? d : a}"/><ellipse cx="224" cy="276" rx="21" ry="10.5" fill="${k == 'cat' ? c : k == 'dog' ? d : b}"/></g>
  <g class="bowl"><path d="M158 262h84l-9 26h-66z" fill="#2c63cf"/><path d="M214 262h28l-9 26h-24z" fill="#1d489d"/><ellipse cx="200" cy="262" rx="42" ry="9" fill="#8d4a1f"/><circle cx="188" cy="259" r="6" fill="#b86a31"/><circle cx="203" cy="257" r="6" fill="#c97b3c"/><circle cx="216" cy="260" r="5" fill="#b86a31"/></g>
  ${l >= 2 ? `<path d="M168 190q32 22 64 0l3 10q-35 24-70 0z" fill="#d5332b"/><circle cx="200" cy="211" r="8" fill="#ffd34d"/><path d="M200 211v6" stroke="#7a4a00" stroke-width="2.5"/>` : ''}
  ${l >= 4 ? `<path d="M212 206l22 34 12-9-19-33z" fill="#d5332b"/><path d="M166 188q34 24 68 0l4 13q-38 26-76 0z" fill="#e8453c"/>` : ''}
  <g class="head">${ears}<path d="M200 98c38 0 62 22 62 51 0 30-26 47-62 47s-62-17-62-47c0-29 24-51 62-51z" fill="${a}"/><path d="M226 102c23 7 36 25 36 47 0 28-24 45-56 47 30-18 38-60 20-94z" fill="${b}" opacity=".75"/>${mask}${flop}
  <g class="eyes">${ey(172)}${ey(228)}</g><g class="shut" fill="none" stroke="${mouthInk}" stroke-width="3.5" stroke-linecap="round"><path d="M161 151q11 9 22 0M217 151q11 9 22 0"/></g>
  <path d="M192 164q8-5 16 0-2 8-8 9-6-1-8-9z" fill="${k == 'rabbit' ? '#e58f8b' : '#2c1710'}"/><path class="smile" d="M200 172v3q-7 9-14 2M200 175q7 9 14 2" fill="none" stroke="${k == 'cat' ? '#ffe3cf' : mouthInk}" stroke-width="2.6" stroke-linecap="round"/><path class="sad" d="M191 181q9-7 18 0" fill="none" stroke="${k == 'cat' ? '#ffe3cf' : mouthInk}" stroke-width="2.6" stroke-linecap="round"/>
  ${k == 'rabbit' ? `<path d="M196 180h8v7h-8z" fill="#fff" stroke="#c9bcb7"/>` : `<path d="M160 168l-26-4M160 174l-25 4M240 168l26-4M240 174l25 4" stroke="${mouthInk}" stroke-width="1.6" opacity=".6"/>`}<ellipse cx="155" cy="170" rx="8" ry="5" fill="#f2836f" opacity=".45"/><ellipse cx="245" cy="170" rx="8" ry="5" fill="#f2836f" opacity=".45"/>
  ${l >= 6 ? `<path d="M176 100l-3-26 15 12 12-18 12 18 15-12-3 26z" fill="#ffd34d" stroke="#c98c00" stroke-width="2"/>` : ''}</g></g></g>
  <g class="hearts" fill="#d5332b"><path d="M130 122c-8-10-20 0-12 9l12 11 12-11c8-9-4-19-12-9z"/><path d="M270 112c-8-10-20 0-12 9l12 11 12-11c8-9-4-19-12-9z"/><path d="M288 158c-6-8-15 0-9 7l9 8 9-8c6-7-3-15-9-7z"/></g><g class="zzz"><text x="262" y="124">z</text><text x="278" y="108">Z</text></g>`
}

export const ROOM = `<path fill="var(--wall2)" d="M-900 -300h40v560h-40zM-800 -300h40v560h-40zM-700 -300h40v560h-40zM-600 -300h40v560h-40zM-500 -300h40v560h-40zM-400 -300h40v560h-40zM-300 -300h40v560h-40zM-200 -300h40v560h-40zM-100 -300h40v560h-40zM0 -300h40v560h-40zM100 -300h40v560h-40zM200 -300h40v560h-40zM300 -300h40v560h-40zM400 -300h40v560h-40zM500 -300h40v560h-40zM600 -300h40v560h-40zM700 -300h40v560h-40zM800 -300h40v560h-40zM900 -300h40v560h-40zM1000 -300h40v560h-40zM1100 -300h40v560h-40zM1200 -300h40v560h-40zM1300 -300h40v560h-40z"/>
    <rect x="-1000" y="246" width="2400" height="80" fill="var(--floor)"/><rect x="-1000" y="240" width="2400" height="8" fill="var(--rug)"/>
    <g><rect x="284" y="92" width="92" height="104" rx="46" fill="var(--rug)"/><clipPath id="w"><rect x="291" y="99" width="78" height="90" rx="39"/></clipPath><g clip-path="url(#w)"><path d="M285 95h90v100h-90z" fill="var(--sky)"/><circle cx="348" cy="126" r="11" fill="var(--sun)"/><path d="M285 170q22-22 44-6t46-8v45h-90z" fill="var(--sky2)"/></g><path d="M330 98v92M291 146h78" stroke="var(--rug)" stroke-width="5"/><rect x="278" y="192" width="104" height="9" rx="4" fill="var(--rug)"/></g>
    <g><path d="M42 250l5-34h34l5 34z" fill="#2c63cf"/><path d="M69 250l3-34h9l5 34z" fill="#1d489d"/><path d="M63 218C60 180 40 172 30 170c2 26 14 38 33 48M64 218c-4-42 4-58 14-66 10 22 4 48-14 66M66 218c8-28 22-34 34-34-4 20-16 30-34 34" fill="#2f8a57"/><path d="M64 218c0-30 4-50 12-62" stroke="#1f6a40" stroke-width="2" fill="none"/></g>
    <ellipse cx="200" cy="281" rx="136" ry="21" fill="var(--rug)"/><ellipse cx="200" cy="281" rx="112" ry="15" fill="none" stroke="var(--wall)" stroke-width="3"/>`

export const ICONS = `<symbol id="house" viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></symbol><symbol id="swap" viewBox="0 0 24 24"><path d="M4 8h15l-4-4M20 16H5l4 4"/></symbol><symbol id="plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol><symbol id="lines" viewBox="0 0 24 24"><path d="M5 6h14M5 12h14M5 18h9"/></symbol><symbol id="tick" viewBox="0 0 24 24"><path d="M5 13l4.5 4.5L19 7"/></symbol>
<symbol id="food" viewBox="0 0 24 24"><path d="M3 11h18a9 9 0 0 1-18 0zM8 21h8M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4"/></symbol><symbol id="cafe" viewBox="0 0 24 24"><path d="M6 8h12l-1.5 13h-9zM5 8l1-3h12l1 3M12 5l2-3"/></symbol><symbol id="go" viewBox="0 0 24 24"><path d="M4 16v-4l2-6h12l2 6v4zM4 12h16M6 16v3M18 16v3"/></symbol><symbol id="bill" viewBox="0 0 24 24"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></symbol><symbol id="shop" viewBox="0 0 24 24"><path d="M5 8h14l1 13H4zM9 11V7a3 3 0 0 1 6 0v4"/></symbol><symbol id="fun" viewBox="0 0 24 24"><path d="M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4zM14 7v10"/></symbol><symbol id="med" viewBox="0 0 24 24"><path d="M12 20S4 15 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/></symbol><symbol id="etc" viewBox="0 0 24 24"><path d="M6 12h.01M12 12h.01M18 12h.01"/></symbol>`

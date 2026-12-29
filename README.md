# Tablo: futbol efiri uchun overlay

Hisob, vaqt, gol, kartochka, almashtirish, tarkib, penaltilar, titr va yuguruvchi satr. O'zbek, rus va ingliz tillarida, ro'yxatdan o'tmasdan ishlaydi.

## Ishga tushirish

Node.js 18 yoki yangiroq kerak, boshqa hech narsa o'rnatilmaydi.

```bash
node server.js
```

Keyin http://localhost:3000 ni oching. Testlar: `npm test`.

## Internetga joylash

Doimiy ishlaydigan Node.js yoki Docker hosting kerak (Render, Railway, VPS). Statik hosting (GitHub Pages) mos kelmaydi. Render uchun `render.yaml`, boshqalar uchun `Dockerfile` tayyor. Bitta nusxada (instance) ishga tushiring, chunki o'yinlar xotirada turadi.

## Qanday ishlaydi

- Har bir foydalanuvchiga maxfiy kalit yaratiladi. Efir havolasi (`/o/...`) faqat ko'rsatadi, boshqaruv havolasi (`/#k=...`) o'zgartirish huquqini beradi.
- O'yin holati server xotirasida va boshqaruvchining brauzerida saqlanadi. Server qayta ishga tushsa, ochiq turgan boshqaruv sahifasi holatni tiklaydi.
- OBS: Sources, +, Browser, efir havolasi, 1920 x 1080.

## Ochiq manbalar

| Nima | Litsenziya |
|---|---|
| [anime.js](https://animejs.com) (harakatlar) | MIT |
| [canvas-confetti](https://github.com/catdad/canvas-confetti) | ISC |
| [Geologica](https://github.com/monokromskriftforlag/geologisk) shrifti | OFL 1.1 |
| [Sofia Sans Extra Condensed](https://github.com/lettersoup/Sofia-Sans) shrifti | OFL 1.1 |
| [MakeHuman](https://github.com/makehumancommunity/makehuman) odam modeli | CC0 |
| [Blender](https://www.blender.org) (stadion, gol va to'p renderlari) | GPL, renderlar erkin |

3D sahna kodi `art/` papkasida. Matnlari `licenses/` da. Fayl yo'llari render qilingan muhitga moslangan.

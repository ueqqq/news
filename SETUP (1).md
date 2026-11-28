# Pinar Press

Cuban newspaper site + front-page editor. No Discord bot.

## Files

```
public/
  index.html     ← open this (site + editor)
  Images.png     ← keep next to index.html
backend/
  server.js      ← optional shared server
  package.json
  data.json
```

## Simple (no server)

1. Put `index.html` and `Images.png` in the same folder
2. Open `index.html` in the browser
3. Newsroom code: **2011**

Posts stay in that browser’s storage.

## Shared (optional backend)

```bash
cd backend
npm start
```

Open http://localhost:8787

Posts save to `backend/data.json` so everyone on that machine shares the same news.

## Clear old demo posts

Browser console:
```js
localStorage.removeItem('pp_posts');
location.reload();
```

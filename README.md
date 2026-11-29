# CampusMart – Campus Marketplace

Students can list used books, calculators, lab equipment and other items for sale, and search listings.

**Features:** attractive homepage, register and login, listings with photos, search and category filter, buy requests, sell items, contact seller, mobile responsive.

**Tech:** HTML, CSS, JavaScript (frontend) and Node.js with built-in modules only (backend). No `npm install` needed. Data is stored in JSON files.

## Run locally
```
node server.js
```
Open http://localhost:3000

## Deploy on Render
- Build Command: leave empty (or `npm install`)
- Start Command: `node server.js`
- Environment variable: `SECRET` = any long random text

Note: on Render's free plan, files reset when the service restarts, so users and new listings can disappear. Use a database for permanent data.

# Library Records System

A library management system: catalogue with call numbers, member cards, circulation desk (check out / check in, with a 500 RWF borrowing fee paid by MoMo) and an overdue report.

## Installation

1. Install PostgreSQL and create a database called `library_db`
2. Change the settings in `config.js` if needed (database and MoMo sandbox keys)
3. Run `npm install`
4. Run `npm start` and go to http://localhost:3000

## Technologies

- Node.js + Express
- PostgreSQL (pg)
- IBM Plex fonts

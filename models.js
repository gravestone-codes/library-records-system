const { Pool } = require("pg");
const crypto = require("crypto");
const config = require("./config");

const pool = new Pool(config.db);

function init() {
  return pool
    .query(
      `CREATE TABLE IF NOT EXISTS books (
        book_id SERIAL PRIMARY KEY,
        call_number VARCHAR(40),
        book_title VARCHAR(200),
        book_author VARCHAR(200),
        pub_year INTEGER,
        is_available BOOLEAN DEFAULT true
      )`,
    )
    .then(() =>
      pool.query(
        `CREATE TABLE IF NOT EXISTS members (
          member_id SERIAL PRIMARY KEY,
          card_number VARCHAR(20),
          member_name VARCHAR(100),
          member_email VARCHAR(100),
          member_phone VARCHAR(20)
        )`,
      ),
    )
    .then(() =>
      pool.query(
        `CREATE TABLE IF NOT EXISTS borrowings (
          borrowing_id SERIAL PRIMARY KEY,
          book_id INTEGER REFERENCES books(book_id),
          member_id INTEGER REFERENCES members(member_id),
          date_borrowed TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          date_due TIMESTAMP DEFAULT CURRENT_TIMESTAMP + INTERVAL '14 days',
          date_returned TIMESTAMP
        )`,
      ),
    )
    .then(() => pool.query("SELECT COUNT(*) AS total FROM books"))
    .then((result) => {
      if (parseInt(result.rows[0].total) > 0) return;
      return pool
        .query(
          `INSERT INTO books (call_number, book_title, book_author, pub_year) VALUES
          ('PR9387.9 .A3 T5', 'Things Fall Apart', 'Achebe, Chinua', 1958),
          ('PR9387.9 .A34 H35', 'Half of a Yellow Sun', 'Adichie, Chimamanda Ngozi', 2006),
          ('PR9379.9 .A35 O9', 'Our Sister Killjoy', 'Aidoo, Ama Ata', 1977),
          ('PR9381.9 .N45 P4', 'Petals of Blood', 'Ngugi wa Thiong''o', 1977),
          ('PQ3989.2 .B23 S6', 'So Long a Letter', 'Ba, Mariama', 1979),
          ('PQ3989.3 .M87 N6', 'Our Lady of the Nile', 'Mukasonga, Scholastique', 2012),
          ('QA76.76 .Q3 M37', 'Clean Code', 'Martin, Robert C.', 2008),
          ('QA76.6 .H857', 'The Pragmatic Programmer', 'Hunt, Andrew', 1999),
          ('QA76.9 .D3 K55', 'Designing Data-Intensive Applications', 'Kleppmann, Martin', 2017),
          ('QA76.6 .I5858', 'Introduction to Algorithms', 'Cormen, Thomas H.', 2009),
          ('QA76.73 .J39 H38', 'Eloquent JavaScript', 'Haverbeke, Marijn', 2018),
          ('QA76.9 .D3 S5637', 'Database System Concepts', 'Silberschatz, Abraham', 2019)`,
        )
        .then(() =>
          pool.query(
            `INSERT INTO members (card_number, member_name, member_email, member_phone) VALUES
            ('LIB-0001', 'Jean Paul Habimana', 'jp.habimana@example.com', '250788412907'),
            ('LIB-0002', 'Claudine Ingabire', 'c.ingabire@example.com', '250788530214'),
            ('LIB-0003', 'Kevin Iradukunda', 'k.iradukunda@example.com', '250789116482'),
            ('LIB-0004', 'Ange Kayitesi', 'a.kayitesi@example.com', '250788774390'),
            ('LIB-0005', 'Samuel Nshimiyimana', 's.nshimiyimana@example.com', '250789203655'),
            ('LIB-0006', 'Joyeuse Umutoni', 'j.umutoni@example.com', '250788961038')`,
          ),
        )
        .then(() =>
          pool.query(
            `INSERT INTO borrowings (book_id, member_id, date_borrowed, date_due) VALUES
            (9, 3, NOW() - INTERVAL '17 days', NOW() - INTERVAL '3 days'),
            (7, 1, NOW() - INTERVAL '30 days', NOW() - INTERVAL '16 days'),
            (2, 2, NOW() - INTERVAL '22 days', NOW() - INTERVAL '8 days'),
            (11, 4, NOW() - INTERVAL '5 days', NOW() + INTERVAL '9 days'),
            (6, 6, NOW() - INTERVAL '2 days', NOW() + INTERVAL '12 days')`,
          ),
        )
        .then(() => pool.query("UPDATE books SET is_available = false WHERE book_id IN (9, 7, 2, 11, 6)"));
    });
}

function getBooks(search) {
  return pool
    .query(
      "SELECT * FROM books WHERE book_title ILIKE $1 OR book_author ILIKE $1 OR call_number ILIKE $1 ORDER BY call_number",
      ["%" + (search || "") + "%"],
    )
    .then((r) => r.rows);
}

function getBook(id) {
  return pool.query("SELECT * FROM books WHERE book_id = $1", [id]).then((r) => r.rows[0]);
}

function addBook(b) {
  return pool.query(
    "INSERT INTO books (call_number, book_title, book_author, pub_year) VALUES ($1, $2, $3, $4)",
    [b.call_number, b.book_title, b.book_author, b.pub_year || null],
  );
}

function getMembers() {
  return pool
    .query(
      `SELECT members.*, COUNT(borrowings.borrowing_id) FILTER (WHERE borrowings.date_returned IS NULL) AS books_out
       FROM members LEFT JOIN borrowings ON borrowings.member_id = members.member_id
       GROUP BY members.member_id ORDER BY card_number`,
    )
    .then((r) => r.rows);
}

function addMember(m) {
  return pool
    .query("SELECT COUNT(*) AS n FROM members")
    .then((r) => "LIB-" + String(parseInt(r.rows[0].n) + 1).padStart(4, "0"))
    .then((card) =>
      pool.query("INSERT INTO members (card_number, member_name, member_email, member_phone) VALUES ($1, $2, $3, $4)", [card, m.member_name, m.member_email, m.member_phone]),
    );
}

// MoMo: get a token, then send the payment request to the member's phone
function momoPay(phone, amount, note) {
  const m = config.momo;
  return fetch(m.baseUrl + "/collection/token/", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(m.apiUser + ":" + m.apiKey).toString("base64"),
      "Ocp-Apim-Subscription-Key": m.subscriptionKey,
    },
  })
    .then((r) => r.json())
    .then((t) =>
      fetch(m.baseUrl + "/collection/v1_0/requesttopay", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + t.access_token,
          "X-Reference-Id": crypto.randomUUID(),
          "X-Target-Environment": m.environment,
          "Ocp-Apim-Subscription-Key": m.subscriptionKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: String(amount),
          currency: "RWF",
          externalId: String(Date.now()),
          payer: { partyIdType: "MSISDN", partyId: phone },
          payerMessage: note,
          payeeNote: note,
        }),
      }),
    );
}

function borrowBook(bookId, memberId) {
  return pool
    .query("SELECT * FROM members WHERE member_id = $1", [memberId])
    .then((r) => momoPay(r.rows[0].member_phone, config.borrowFee, "Library borrowing fee"))
    .then(() => pool.query("INSERT INTO borrowings (book_id, member_id) VALUES ($1, $2)", [bookId, memberId]))
    .then(() => pool.query("UPDATE books SET is_available = false WHERE book_id = $1", [bookId]));
}

function returnBook(borrowingId) {
  return pool
    .query("UPDATE borrowings SET date_returned = NOW() WHERE borrowing_id = $1 RETURNING book_id", [borrowingId])
    .then((r) => pool.query("UPDATE books SET is_available = true WHERE book_id = $1", [r.rows[0].book_id]));
}

function getOut() {
  return pool
    .query(
      `SELECT * FROM borrowings
       JOIN books ON borrowings.book_id = books.book_id
       JOIN members ON borrowings.member_id = members.member_id
       WHERE date_returned IS NULL ORDER BY date_due`,
    )
    .then((r) => r.rows);
}

function getOverdue() {
  return pool
    .query(
      `SELECT * FROM borrowings
       JOIN books ON borrowings.book_id = books.book_id
       JOIN members ON borrowings.member_id = members.member_id
       WHERE date_returned IS NULL AND date_due < NOW()
       ORDER BY date_borrowed DESC`,
    )
    .then((r) => r.rows);
}

module.exports = { init, getBooks, getBook, addBook, getMembers, addMember, borrowBook, returnBook, getOut, getOverdue };

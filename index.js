const express = require("express");
const config = require("./config");
const models = require("./models");

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname + "/public"));

function render(title, tab, content) {
  const tabs = [
    ["/", "catalogue", "Catalogue"],
    ["/members", "members", "Members"],
    ["/desk", "desk", "Circulation desk"],
    ["/overdue", "overdue", "Overdue report"],
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} - Library Management System</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+Condensed:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="masthead">
    <div class="name"><span class="tape">LMS</span> Library Management System</div>
    <nav>${tabs.map((t) => `<a href="${t[0]}" class="${t[1] === tab ? "on" : ""}">${t[2]}</a>`).join("")}</nav>
  </header>
  <main>${content}</main>
  <script>
    // check availability before borrowing
    document.querySelectorAll("form.borrow").forEach(function (f) {
      f.addEventListener("submit", function (e) {
        if (f.dataset.available !== "true") {
          e.preventDefault();
          alert("This book is not available");
        }
      });
    });
  </script>
</body>
</html>`;
}

function shortDate(d) {
  return new Date(d).toISOString().slice(0, 10);
}

function daysOver(d) {
  return Math.ceil((Date.now() - new Date(d).getTime()) / 86400000);
}

app.get("/", (req, res) => {
  models.getBooks(req.query.q).then((books) => {
    let rows = "";
    books.forEach((b) => {
      rows += `<tr>
        <td class="mono">${b.call_number}</td>
        <td><a href="/book/${b.book_id}">${b.book_title}</a></td>
        <td>${b.book_author}</td>
        <td class="mono">${b.pub_year || ""}</td>
        <td>${b.is_available ? '<span class="tag in">IN</span>' : '<span class="tag out">OUT</span>'}</td>
      </tr>`;
    });
    res.send(
      render(
        "Catalogue",
        "catalogue",
        `<form class="bigsearch" action="/">
          <input name="q" value="${req.query.q || ""}" placeholder="Search the catalogue: title, author or call number">
          <button>Search</button>
        </form>
        <div class="head"><h1>Catalogue <span class="count">${books.length} records</span></h1><a class="btn" href="/books/new">New record</a></div>
        <table class="records">
          <thead><tr><th>Call no.</th><th>Title</th><th>Author</th><th>Year</th><th>Status</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`,
      ),
    );
  });
});

app.get("/books/new", (req, res) => {
  res.send(
    render(
      "New record",
      "catalogue",
      `<h1>New record</h1>
      <form class="card form" method="post" action="/books/new">
        <label>Call number <input name="call_number" class="mono" placeholder="QA76.73 .J39"></label>
        <label>Title <input name="book_title" required></label>
        <label>Author (Last, First) <input name="book_author" required></label>
        <label>Year <input name="pub_year"></label>
        <button class="btn">Save record</button>
      </form>`,
    ),
  );
});

app.post("/books/new", (req, res) => {
  models.addBook(req.body).then(() => res.redirect("/"));
});

app.get("/book/:id", (req, res) => {
  Promise.all([models.getBook(req.params.id), models.getMembers()]).then(([b, members]) => {
    res.send(
      render(
        b.book_title,
        "catalogue",
        `<a class="back" href="/">&larr; Catalogue</a>
        <article class="card record">
          <div class="mono callno">${b.call_number}</div>
          <h1>${b.book_title}</h1>
          <dl>
            <dt>Author</dt><dd>${b.book_author}</dd>
            <dt>Published</dt><dd>${b.pub_year || "Unknown"}</dd>
            <dt>Status</dt><dd>${b.is_available ? '<span class="tag in">IN</span>' : '<span class="tag out">OUT</span>'}</dd>
          </dl>
          <form class="borrow" data-available="${b.is_available}" method="post" action="/borrow/${b.book_id}">
            <label>Borrower
              <select name="member_id">${members.map((m) => `<option value="${m.member_id}">${m.card_number} · ${m.member_name}</option>`).join("")}</select>
            </label>
            <button class="btn">Check out (${config.borrowFee} RWF)</button>
          </form>
          <p class="dim small">Borrowing fee paid by MoMo</p>
        </article>`,
      ),
    );
  });
});

app.post("/borrow/:id", (req, res) => {
  models
    .borrowBook(req.params.id, req.body.member_id)
    .then(() => res.redirect("/desk"))
    .catch((err) => res.send("Error: " + err.message));
});

app.get("/members", (req, res) => {
  models.getMembers().then((members) => {
    let rows = "";
    members.forEach((m) => {
      rows += `<tr><td class="mono">${m.card_number}</td><td>${m.member_name}</td><td>${m.member_email}</td><td class="mono">${m.member_phone || ""}</td><td class="mono">${m.books_out}</td></tr>`;
    });
    res.send(
      render(
        "Members",
        "members",
        `<div class="head"><h1>Members <span class="count">${members.length} cards</span></h1></div>
        <div class="columns">
          <table class="records"><thead><tr><th>Card</th><th>Name</th><th>Email</th><th>Phone</th><th>Out</th></tr></thead><tbody>${rows}</tbody></table>
          <form class="card form" method="post" action="/members">
            <h2>Issue a card</h2>
            <label>Name <input name="member_name" required></label>
            <label>Email <input name="member_email" type="email" required></label>
            <label>Phone (MoMo) <input name="member_phone" placeholder="2507xxxxxxxx" required></label>
            <button class="btn">Issue card</button>
          </form>
        </div>`,
      ),
    );
  });
});

app.post("/members", (req, res) => {
  models.addMember(req.body).then(() => res.redirect("/members"));
});

function borrowRows(list) {
  let rows = "";
  list.forEach((l) => {
    const over = new Date(l.date_due) < new Date();
    rows += `<tr class="${over ? "late" : ""}">
      <td class="mono">${l.call_number}</td><td>${l.book_title}</td><td>${l.member_name} <span class="mono dim">${l.card_number}</span></td>
      <td class="mono">${shortDate(l.date_due)}</td><td class="mono">${over ? daysOver(l.date_due) + " d" : ""}</td>
      <td><form method="post" action="/return/${l.borrowing_id}"><button class="btn small">Check in</button></form></td>
    </tr>`;
  });
  return `<table class="records"><thead><tr><th>Call no.</th><th>Title</th><th>Borrower</th><th>Due</th><th>Over</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
}

app.get("/desk", (req, res) => {
  models.getOut().then((list) => {
    res.send(render("Circulation desk", "desk", `<div class="head"><h1>Circulation desk <span class="count">${list.length} out</span></h1></div>${borrowRows(list)}`));
  });
});

app.get("/overdue", (req, res) => {
  models.getOverdue().then((list) => {
    res.send(render("Overdue report", "overdue", `<div class="head"><h1>Overdue report <span class="count">${list.length} items</span></h1></div>${borrowRows(list)}`));
  });
});

app.post("/return/:id", (req, res) => {
  models.returnBook(req.params.id).then(() => res.redirect("/desk"));
});

models.init().then(() => {
  app.listen(config.port, () => console.log("Server started on port " + config.port));
});
